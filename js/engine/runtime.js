/* 引擎 · 运行时（共享状态、事件队列、时间与现象推进、结局收束）
 * 其它引擎模块通过 GM.rt 读写同一份状态，避免各自持有副本。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA, C = GM.core, N = GM.narrator;

  var G = {
    st: null,
    events: [],
    seed: 1,
    _flags: {}
  };

  /* ---------- 事件推送 ----------
   * marks：本条文本里可点的线索词 [{ w: '压痕不对', clue: 'C4_boxes_moved' }]
   * 或以 flag 计的内部标记 [{ w: '他们吵过', flag: 'C8_half' }]。
   * 只带数据，不在这里决定能不能点——UI 侧按是否已知过滤。 */
  function push(type, body, who, marks) {
    G.events.push({ type: type, body: body, who: who || null, marks: marks || null });
  }
  function narr(text) { if (text) push('narr', text); }
  function sys(text) { if (text) push('sys', text); }
  function danger(text) { if (text) push('danger', text); }
  function player(text) { push('player', text); }

  function pushCheck(res, label) {
    var lv = {
      critical: '大成功', extreme: '极难成功', hard: '困难成功',
      regular: '成功', fail: '失败', fumble: '大失败'
    }[res.level] || res.level;
    var mark = res.success ? 'ok' : 'bad';
    push('check', '【' + label + ' · ' + res.skill + ' ' +
      ({ regular: '常规', hard: '困难', extreme: '极难' }[res.diff] || '常规') +
      '】1D100 = ' + res.roll + ' / 目标 ' + res.target + ' → <span class="' + mark + '">' + lv + '</span>');
    return res;
  }

  function drain() {
    var e = G.events;
    G.events = [];
    return e;
  }

  /* ---------- 启动 ---------- */
  function start(characterId) {
    G.st = C.newState(characterId);
    G.events = [];
    G._flags = {};
    G.seed = 1;
    C.syncNpcs(G.st);

    push('sys', '—— 第一幕 · 密室 ——');
    D.intro.forEach(function (l) { if (l) narr(l); else push('narr', ''); });
    narr(D.characters[characterId].intro);
    push('sys', '你可以用下方按钮行动，也可以直接输入：去书房 / 搜查壁炉 / 问维克多 你离席过吗 / 状态。');
    narr('餐厅里，四个人都没有说话。壁炉里的火不大，屋里却比该有的温度冷。');
    return drain();
  }

  /* ---------- 通用 ---------- */
  function st() { return G.st; }
  function flag(k, v) {
    if (v === undefined) return !!G._flags[k];
    G._flags[k] = v;
  }

  function progress() {
    G.st._counters.idle_turns = 0;
    // 线索发生变化后复查能力：能力和线索同源，不需要玩家额外操作
    refreshAbilities();
  }

  function tickIdle() {
    G.st._counters.idle_turns += 1;
    if (G.st._counters.idle_turns >= 3) {
      G.st._counters.idle_turns = 0;
      G.seed += 1;
      danger(N.nudge(G.seed));
    }
  }

  /* ---------- 理智损失统一出口 ----------
   * core.loseSan 接收的是数值；这里负责掷骰、把事件推给玩家、并在归零时收局。
   * 探索层的所有 SAN 代价都走这里，避免各分支各写一套漏掉"归零"判定。 */
  function sanLoss(dice, reason) {
    var s = G.st;
    // 潮息：整局一次，挡下一次理智损失（一次性消耗）
    if (s.abilities_known && s.abilities_known.indexOf('tide_breath') >= 0 && !s.tide_breath_used) {
      s.tide_breath_used = true;
      narr('那口气来的时候你没有呼吸。它从你身边过去，什么也没带走。');
      push('check', '潮息 · 挡下理智损失（已用）');
      return [];
    }
    var events = C.loseSan(s, C.parseDice(dice), reason);
    events.forEach(function (e) {
      if (e.type === 'san') push('check', '理智 ' + e.before + ' → ' + e.after + '（-' + e.amount + '）');
      if (e.type === 'insanity') {
        danger('【临时疯狂】' + e.insanity.name + '：' + e.insanity.text);
        push('sys', '（持续到本幕结束）');
      }
      if (e.type === 'denial') sys('你拒绝理解刚才发生的事。');
      if (e.type === 'san_zero') endGame('san_zero');
    });
    return events;
  }

  /* ---------- 探索层能力解锁 ----------
   * 能力不占行动位：每次线索变化后静默复查，凑齐 requires 就点亮并播一次揭示。
   * 已点亮的能力记在 st.abilities_known，供 UI 与检定加成读取。 */
  function refreshAbilities() {
    var s = G.st;
    if (!D.abilityOrder) return;
    D.abilityOrder.forEach(function (id) {
      var ab = D.abilities[id];
      if (!ab) return;
      if (s.abilities_known.indexOf(id) >= 0) return;
      if (!C.hasAll(s, ab.requires)) return;
      s.abilities_known.push(id);
      G.seed += 1;
      push('sys', '【能力】' + ab.name + '：' + ab.desc);
      narr(N.pick(ab.reveal, G.seed));
      // 直接清空闲计数，不能再调 progress()（progress → refreshAbilities 会递归）
      s._counters.idle_turns = 0;
    });
  }

  function reqMet(req) {
    if (!req) return true;
    if (req.indexOf('flag:') === 0) return flag(req.slice(5));
    if (D.clues[req]) return C.hasClue(G.st, req);
    // 非线索键：视为引擎内部标记（如 C8_half）
    return flag(req);
  }

  /* 话题是否“已解锁”：线索门槛(req)与道具门槛(requireItem)都满足才对玩家可见。
   * 与 talkTo 内的校验同源，供 UI 过滤对话选项，避免把需要线索的话题提前剧透出来。 */
  function topicUnlocked(t) {
    if (!t) return false;
    if (!reqMet(t.req)) return false;
    if (t.requireItem && !C.hasItem(G.st, t.requireItem)) return false;
    return true;
  }

  function afterTime(minutes) {
    var before = G.st.time.elapsed_minutes;
    var ev = C.advanceTime(G.st, minutes);
    C.syncNpcs(G.st);
    if (ev === 'sheriff_arrived') {
      narr('门厅外传来马蹄和铁器碰撞的声音。有人敲了三下门，很重，很有耐心。');
      narr('警长到了。他进门时带进一股雪味，帽檐上还挂着冰。');
      C.fireTrigger(G.st, 'T4');
      onPhenomenonRise('警长抵达');
    }
    checkSheriffIncident();
    checkPhenomenonAll();
    return ev;
  }

  /* ---------- 现象 ---------- */
  function checkPhenomenonAll() {
    var before = G.st.phenomenon_level;
    var lvl = C.checkPhenomenon(G.st);
    if (lvl > before) onPhenomenonRise('现象升级');
    return lvl;
  }

  function onPhenomenonRise(reason) {
    var lvl = G.st.phenomenon_level;
    if (lvl <= 0) return;
    G.seed += 1;
    var p = D.phenomena[lvl];
    push('sys', '—— 现象等级 ' + lvl + ' · ' + p.name + ' ——');
    danger(N.phenomenonLine(lvl, G.seed));
    if (lvl >= 2) {
      // 矛盾并存：挂锁完好 + 箱子被移动
      if (G.st.rooms.storage.padlock_state === 'locked') {
        G.st.rooms.storage.boxes_moved = true;
      }
    }
    if (p.sanCheck) {
      var res = pushCheck(C.check(G.st, p.sanCheck.skill, p.sanCheck.diff), '抵抗现象');
      if (!res.success) {
        var loss = C.parseDice(p.sanCheck.loss);
        var evs = C.loseSan(G.st, loss, '现象等级 ' + lvl);
        evs.forEach(function (e) {
          if (e.type === 'san') push('check', '理智 ' + e.before + ' → ' + e.after + '（-' + e.amount + '）');
          if (e.type === 'insanity') {
            danger('【临时疯狂】' + e.insanity.name + '：' + e.insanity.text);
            push('sys', '（持续到本幕结束）');
          }
          if (e.type === 'denial') sys('你拒绝理解刚才发生的事。');
          if (e.type === 'san_zero') endGame('san_zero');
        });
      }
    }
  }

  /* ---------- 警长"意外"（§10.3） ---------- */
  function checkSheriffIncident() {
    if (G.st.ended) return;
    if (G.st.time.elapsed_minutes < 200) return;
    if (flag('sheriff_incident')) return;
    if (G.st.rooms.study.slab_removed || G.st.rooms.cellar.ritual_completed) return;
    flag('sheriff_incident', true);
    flag('slab_taken_by_sheriff', true);
    G.st.rooms.study.slab_revealed = false;
    danger('书房方向传来地砖被挪动的声音，一下，两下。然后是靴子走远的声音。');
    narr('你赶到书房时，地砖是掀开的，油布在一边，里面空了。警长站在窗边，背对着你。');
    narr('“这里没什么了。”他说，“回去休息吧。”');
    push('sys', '【石板已被取走 · 闭合路径剩余：仪式】');
    G.st.san = Math.max(0, G.st.san - 1);
    if (G.st.san <= 0) endGame('san_zero');
  }

  /* ---------- 结局 ---------- */
  function endGame(reason) {
    var s = G.st;
    if (s.ended) return;
    s.ended = true;

    var key;
    if (reason === 'san_zero') key = 'worst';
    else if (reason === 'carry') key = (s.accused ? 'closed_carry' : 'closed_carry');
    else if (reason === 'ritual') key = (s.accused ? 'closed_ritual' : 'closed_ritual');
    else if (reason === 'accuse') key = C.decideEnding(s, reason);
    else key = C.decideEnding(s, reason);

    // 只闭合未指认 → 部分闭合
    if ((reason === 'carry' || reason === 'ritual') && !s.accused) key = 'partial';
    s.ending = key;
    var e = D.endings[key] || D.endings.partial;
    push('end', '—— ' + e.name + ' ——');
    e.text.forEach(function (l) { if (l) push('end', l); else push('narr', ''); });
    push('sys', '用时 ' + s.time.elapsed_minutes + ' 分钟 · 现象等级 ' + s.phenomenon_level +
      ' · 线索 ' + s.clues_known.length + '/' + D.clueOrder.length + ' · 理智 ' + s.san);
    push('sys', '（本局结束。刷新页面可重新开始。）');
  }
  GM.rt = {
    G: G,
    push: push, narr: narr, sys: sys, danger: danger, player: player,
    pushCheck: pushCheck, drain: drain, flag: flag,
    start: start,
    progress: progress, tickIdle: tickIdle,
    sanLoss: sanLoss, refreshAbilities: refreshAbilities,
    reqMet: reqMet, topicUnlocked: topicUnlocked,
    afterTime: afterTime,
    checkPhenomenonAll: checkPhenomenonAll,
    onPhenomenonRise: onPhenomenonRise,
    checkSheriffIncident: checkSheriffIncident,
    endGame: endGame
  };

})(typeof window !== 'undefined' ? window : globalThis);
