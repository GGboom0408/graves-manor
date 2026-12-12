/* 引擎 · 对话（询问 / 质询 / 对话中可点取的线索）
 * 对话不消耗游戏内时间；台词里高亮的线索词由 revealMark 发放。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA, C = GM.core, N = GM.narrator;
  var E = GM.eng = GM.eng || {};
  var R = GM.rt, G = R.G;
  var push = R.push, narr = R.narr, sys = R.sys, danger = R.danger, player = R.player;
  var pushCheck = R.pushCheck, drain = R.drain, flag = R.flag;
  var progress = R.progress, tickIdle = R.tickIdle, afterTime = R.afterTime;
  var checkPhenomenonAll = R.checkPhenomenonAll, sanLoss = R.sanLoss;
  var endGame = R.endGame;
  var reqMet = R.reqMet, topicUnlocked = R.topicUnlocked;
  /* ---------- 对话 ---------- */
  /* 每次询问至少形成两条对话：地点问候（每地点首次）或情境开场 + 本次回答。
   * 开场白同样经泄密审计，不能越权说出真相。 */
  var NPC_OPENERS = {
    victor: ['（他抬眼看了你一下，又低回去。）', '（他把杯子往桌心推了推。）'],
    elena: ['（她停下手里的动作，看着你。）', '（她侧过身，像是在等一句简短的话。）'],
    hobbes: ['（他扶了扶眼镜。）', '（他把手里的药箱放稳。）'],
    ruth: ['（她停下脚步，攥着围裙。）', '（她低声应了一声，等你说下去。）'],
    sheriff: ['（他抬眼，笔尖悬在本子上。）', '（他把手按在帽檐上，等你开口。）']
  };

  function talkTo(npcId, topicId) {
    var s = G.st;
    if (s.ended) return;
    var npc = D.npcs[npcId];
    if (!npc) { sys('这里没有这个人。'); return; }

    var state = s.npc_states[npcId];
    if (npcId === 'sheriff' && !state.arrived) { sys('警长还没到。'); return; }
    if (state.location !== s.location) {
      sys(npc.short + '不在这里。' + (state.location === 'outside' ? '（他还在路上）' : '（' + (D.rooms[state.location] ? D.rooms[state.location].name : '别处') + '）'));
      return;
    }

    // 分地点问候：同一 NPC 在不同房间说的第一句话不同，每地点只出现一次
    var behavior = (D.npcLocationBehavior && D.npcLocationBehavior[npcId] || {})[s.location];
    var opened = false;
    if (behavior && behavior.greet) {
      state.greeted = state.greeted || [];
      if (state.greeted.indexOf(s.location) < 0) {
        state.greeted.push(s.location);
        G.seed += 1;
        var g = N.npcLine(npcId, behavior.greet, G.seed);
        push('dialogue', g.text, npc.name);
        opened = true;
      }
    }
    // 非首次问候时补一条情境开场，确保每次询问至少形成两条对话（开场 + 回答）
    if (!opened) {
      var pool = NPC_OPENERS[npcId] || ['（他看了你一眼。）'];
      G.seed += 1;
      var op = N.npcLine(npcId, N.pick(pool, G.seed), G.seed);
      push('dialogue', op.text, npc.name);
    }

    var topic = null;
    if (topicId) {
      topic = npc.topics.filter(function (t) { return t.id === topicId; })[0];
    } else {
      topic = npc.topics.filter(function (t) { return reqMet(t.req); })[0];
    }
    if (!topic) {
      G.seed += 1;
      var line = N.npcLine(npcId, '（他想了想，没有回答。）', G.seed);
      push('dialogue', line.text, npc.name);
      tickIdle();
      return;
    }

    if (!reqMet(topic.req)) {
      G.seed += 1;
      push('dialogue', N.deflect(npcId, G.seed), npc.name);
      push('sys', '（你需要先掌握某些东西，才能问到这个层面。）');
      tickIdle();
      return;
    }
    if (topic.requireItem && !C.hasItem(s, topic.requireItem)) {
      push('sys', '（你得先把东西拿出来给他看。）');
      tickIdle();
      return;
    }

    G.seed += 1;
    /* 有 marks 的话题优先选「含高亮词」的那一句。
     * pick 是随机取一条，若高亮词只出现在其中一句，另一半概率玩家就点不到东西——
     * 那不是随机性，是丢功能。这里先按 marks 收窄候选池，再在池内随机。 */
    var pool = topic.lines;
    if (topic.marks && topic.marks.length) {
      var withMark = topic.lines.filter(function (ln) {
        return topic.marks.some(function (m) { return m && m.w && ln.indexOf(m.w) >= 0; });
      });
      if (withMark.length) pool = withMark;
    }
    var picked = N.pick(pool, G.seed);
    var out = N.npcLine(npcId, picked, G.seed);
    /* 台词里的可点线索：只在审计通过时挂 marks。
     * 被审计替换成转移话题的台词里不会有那些词，挂了也不会命中，
     * 但显式跳过更干净——避免日后误以为发生过“命中”。 */
    var marks = out.replaced ? null : (topic.marks || null);
    if (marks) {
      marks = marks.filter(function (m) {
        return m && m.w && m.clue && D.clues[m.clue] && out.text.indexOf(m.w) >= 0;
      });
      if (!marks.length) marks = null;
    }
    push('dialogue', out.text, npc.name, marks);
    if (out.replaced) sys('（他的回答绕开了你的问题。）');

    if (topic.grants) {
      var cl = C.addClue(s, topic.grants);
      if (cl) {
        sys('【线索】' + cl.name + '：' + cl.text);
      }
    }
    if (topic.slip) {
      state.slip_triggered = true;
      flag('C8_half', true);
      narr('（他说到一半停住了，像是意识到自己说漏了什么。）');
      if (C.hasClue(s, 'C5_dumbwaiter')) {
        var c8 = C.addClue(s, 'C8_victor_argument');
        if (c8) sys('【线索】' + c8.name + '：' + c8.text);
      } else {
        push('sys', '（他改口改得太快了。如果你能证明那条路存在，这句话就是破口。）');
      }
    }
    if (topic.safety) {
      state.safety_established = true;
      state.trust += 2;
      flag('safety', true);
      push('sys', '（露丝的肩膀松下来了一点。）');
    }
    if (npcId === 'elena' && topic.id === 'e_affair') {
      state.affair_admitted = true;
    }
    if (npcId === 'ruth' && topic.id === 'r_key') {
      if (C.addItem(s, 'storage_key')) {
        sys('【获得】' + D.items.storage_key.name);
        push('sys', '【状态】可直接开储藏室的门，不必撬锁。');
      }
    }
    if (npcId === 'hobbes' && (topic.id === 'h_plate' || topic.id === 'h_ritual')) {
      state.ritual_knowledge_shared = true;
      flag('hobbes_knowledge', true);
    }
    progress();
    checkPhenomenonAll();
  }

  /* ---------- 质询：按数值判定，同一问题的不同答案 ---------- */
  function interrogate(npcId, topicId) {
    var s = G.st;
    if (s.ended) return;
    var npc = D.npcs[npcId];
    var cfg = D.interrogation && D.interrogation[npcId];
    if (!npc || !cfg) { sys('这里没有值得质询的人。'); return; }
    var state = s.npc_states[npcId];
    if (npcId === 'sheriff' && !state.arrived) { sys('警长还没到。'); return; }
    if (state.location !== s.location) {
      sys(npc.short + '不在这里。');
      return;
    }
    var rule = cfg[topicId] || cfg.default;
    var res = C.check(s, rule.skill, rule.diff || 'hard');
    pushCheck(res, '质询·' + rule.skill);
    if (typeof rule.trust === 'number') state.trust = (state.trust || 0) + rule.trust;
    G.seed += 1;
    var pool = res.success ? rule.success : rule.fail;
    var picked = N.pick(pool, G.seed);
    var out = N.npcLine(npcId, picked, G.seed);
    push('dialogue', out.text, npc.name);
    if (out.replaced) sys('（他的回答绕开了你的问题。）');

    s.interrogation_log.push({
      npc: npcId, topic: topicId || 'default', skill: rule.skill,
      diff: rule.diff || 'hard', roll: res.roll, target: res.target, success: res.success
    });

    if (res.success && rule.grant) {
      var cl = C.addClue(s, rule.grant);
      if (cl) sys('【线索】' + cl.name + '：' + cl.text);
      if (npcId === 'hobbes' && rule.grant.indexOf('C11') === 0) {
        state.ritual_knowledge_shared = true;
        flag('hobbes_knowledge', true);
      }
      if (npcId === 'hobbes' && rule.grant === 'C12_teaching') {
        state.ritual_knowledge_shared = true;
        flag('hobbes_knowledge', true);
      }
    }
    if (rule.flag) flag(rule.flag, res.success);
    if (res.success) progress(); else tickIdle();
    checkPhenomenonAll();
  }
  /* ---------- 对话中勾出的线索 ----------
   * 台词里被标成可点的词/短句，玩家点一下即视为“当场问到了”。
   * 与搜查路径同源：只发放、不收回，重复点不重复计数。 */
  /* 点台词里的高亮词 → 记下该线索。
   * 注意：本函数只把事件推入队列，不自行 drain。drain 归唯一的出口 doAction 负责，
   * 否则队列先被这里取空，doAction 再 drain 拿到空数组，UI 就渲染不出线索提示。 */
  function revealMark(clueId) {
    var s = G.st;
    if (!s || s.ended) return;
    if (!D.clues[clueId]) return;
    if (C.hasClue(s, clueId)) {
      sys('（这条你已经记下来了。）');
      return;
    }
    var cl = C.addClue(s, clueId);
    if (cl) {
      sys('【线索】' + cl.name + '：' + cl.text);
      progress();
      checkPhenomenonAll();
    }
  }

  E.talkTo = talkTo;
  E.interrogate = interrogate;
  E.topicUnlocked = topicUnlocked;
  E.reqMet = reqMet;
  E.revealMark = revealMark;

})(typeof window !== 'undefined' ? window : globalThis);
