/* 引擎 · 推理与收束（组合线索 / 使用道具 / 仪式 / 指认）
 * 所有“把线索变成结论”的判定集中在这里。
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
  var talkTo = E.talkTo;

  /* ---------- 推理：组合已知线索 ---------- */
  function deduce(id) {
    var s = G.st;
    if (s.ended) return;
    var d = typeof id === 'string' ? D.deductions[id] : null;
    if (!d && typeof id === 'object' && id && id.id) d = D.deductions[id.id];
    if (!d) { sys('这些线索凑不出一条合理的推论。再想想它们之间有没有关系。'); tickIdle(); return; }
    if (C.hasDeduction(s, id)) { sys('这个推论你已经想到了。'); return; }
    var missing = d.requires.filter(function (cid) { return !C.hasClue(s, cid); });
    if (missing.length) {
      sys('还不够。你还缺：' + missing.map(function (cid) { return '「' + D.clues[cid].name + '」'; }).join('、') + '。');
      tickIdle();
      return;
    }
    s.deductions_known.push(id);
    if (d.mark) flag(d.mark, true);
    push('sys', '【推理】' + d.name);
    d.text.forEach(function (line) { narr(line); });
    if (d.grant) {
      var cl = C.addClue(s, d.grant);
      if (cl) sys('【线索】' + cl.name + '：' + cl.text);
    }
    progress();
    sys('（新的推论已在推理栏点亮。用按钮或输入「质询某人」推进调查。）');
  }

  /* ---------- 推理框：按所选线索集合匹配推理（顺序无关） ---------- */
  /* 供推理对话框调用：玩家拖入两条以上线索后，判断能否构成一条合理推论。
   * 优先精确集合；否则取「所需线索全被选中」且所需条数最多的一条（越深越具体）。
   * 只做确定性匹配，不改变既有 deduce(id) 的解锁语义。 */
  function matchDeduction(ids) {
    if (!ids || ids.length < 2) return null;
    var exact = null, best = null;
    D.deductionOrder.forEach(function (id) {
      var d = D.deductions[id];
      if (!d || !d.requires) return;
      var all = d.requires.every(function (c) { return ids.indexOf(c) >= 0; });
      if (!all) return;
      if (d.requires.length === ids.length && !exact) exact = id;
      if (!best || d.requires.length > D.deductions[best].requires.length) best = id;
    });
    return exact || best;
  }

  /* ---------- 使用道具 ---------- */
  function useItem(itemId, targetNpcId) {
    var s = G.st;
    if (!C.hasItem(s, itemId)) { sys('你身上没有这个。'); return; }
    var item = D.items[itemId];

    if (!targetNpcId) {
      sys('（' + item.name + '：' + item.desc + '）');
      return;
    }
    var npc = D.npcs[targetNpcId];
    if (!npc) { sys('这里没有这个人。'); return; }
    var state = s.npc_states[targetNpcId];
    if (targetNpcId === 'sheriff' && !state.arrived) { sys('警长还没到。'); return; }
    if (state.location !== s.location) { sys(npc.short + '不在这里。'); return; }

    if (itemId === 'copper_plate' && targetNpcId === 'hobbes') {
      return talkTo('hobbes', 'h_plate');
    }
    if (itemId === 'bolt_fragment' && targetNpcId === 'hobbes') {
      return talkTo('hobbes', 'h_bolt');
    }
    if (itemId === 'bolt_fragment' && targetNpcId === 'victor') {
      return talkTo('victor', 'v_bolt');
    }
    if (itemId === 'black_slab' && targetNpcId === 'sheriff') {
      narr('警长看着你手里的东西。他的表情没有变，但他的手先动了。');
      push('dialogue', '“把它放下。”', npc.name);
      state.suspicion += 2;
      flag('showed_slab_to_sheriff', true);
      return;
    }
    // 赞美诗残页：教团出身的人认得它
    if (itemId === 'hymn_fragment' && targetNpcId === 'hobbes') {
      if (flag('hobbes_hymn_shown')) {
        push('dialogue', '“你已经问过了。”他说，“那半页纸不会再多出字来。”', npc.name);
        return;
      }
      flag('hobbes_hymn_shown', true);
      narr('霍布斯接过那半页纸，指腹在边缘的烧痕上停了一下。');
      push('dialogue', '“这是第七段。我们唱到最后一句就停了，因为后面那半句没人敢写下来。”', npc.name);
      push('dialogue', '“写在下面的人，名字都会被划掉。你手上那张合影就是。”', npc.name);
      C.addClue(s, 'C18_chapel_hymn');
      sys('【线索】' + D.clues.C18_chapel_hymn.name + '：' + D.clues.C18_chapel_hymn.text);
      state.suspicion = (state.suspicion || 0) + 1;
      return;
    }
    if (itemId === 'storage_key' && s.location === 'storage') {
      return openPadlock();
    }
    if (itemId === 'seaweed_ash' && s.location === 'cellar') {
      sys('（灰要沿环撒一圈。你得先知道完整的步骤。）');
      return;
    }
    G.seed += 1;
    push('dialogue', N.deflect(targetNpcId, G.seed), npc.name);
  }

  /* ---------- 闭合 ---------- */
  function completeRitual() {
    var s = G.st;
    if (s.location !== 'cellar') { sys('仪式要在那个圆环里做。'); return; }
    if (s.rooms.cellar.ritual_completed) { sys('圆环已经闭合了。'); return; }

    var ctx = { hobbes_knowledge_obtained: flag('hobbes_knowledge') };
    // 有那瓶海水就倒进灰圈，省掉意志检定（道具一次性）
    var useTide = C.hasItem(s, 'tide_vial');
    if (useTide) ctx.has_tide_vial = true;
    var res = C.closeSupernaturalLayer(s, 'complete_ritual_in_cellar', ctx);
    if (!res.ok) {
      if (res.reason === 'no_knowledge') {
        sys('你不知道该怎么做。铜片、灰、顺序——少一样都不行。');
      } else if (res.reason === 'will_failed') {
        pushCheck(res.check, '守住念头');
        narr('火点起来了。灰开始发热。');
        danger('你脑子里有东西在说话，很有耐心，一直在说“再等一下就好”。');
        narr('你退了一步。火灭了。');
        C.loseSan(s, C.parseDice('1D3'), '仪式失败');
        push('check', '理智 -1D3');
        if (s.san <= 0) endGame('san_zero');
        afterTime(10);
        return;
      } else {
        sys('条件不满足：' + res.reason);
      }
      tickIdle();
      return;
    }
    if (useTide) {
      C.removeItem(s, 'tide_vial');
      narr('你把那瓶海水倒进灰圈。灰吸了水，忽然沉下去，把缺口咬住了——你不需要再按住什么。');
    } else {
      pushCheck(res.check, '守住念头');
    }
    narr('铜片压住缺口。灰沿环撒下。你点火。');
    narr('火很小，但灰开始发热，一圈一圈，像有人在地上画了一条亮线。');
    narr('圆环闭合的那一刻，整栋房子安静下来——不是没有声音，是所有的声音同时停了。');
    afterTime(10);
    endGame('ritual');
  }

  function carryOut() {
    var s = G.st;
    if (!s.rooms.study.slab_removed) { sys('你身上没有可以带出去的东西。'); return; }
    if (s.location !== 'hall') { sys('大门在门厅。'); return; }
    var res = C.closeSupernaturalLayer(s, 'carry_slab_outside', {});
    if (!res.ok) {
      if (res.reason === 'too_late') sys('天已经亮了。雪停了。这个时候走出去，什么都不算闭合。');
      else sys('条件不满足。');
      return;
    }
    s.endingCode = res.code;
    narr('你穿上大衣，把那个东西裹在里面，拉开门。');
    endGame('carry');
  }

  function accuse() {
    var s = G.st;
    if (!C.canAccuse(s)) {
      var missing = D.sufficiency.accuse.filter(function (id) { return !C.hasClue(s, id); });
      sys('你的推理还缺东西。' + missing.map(function (id) { return '「' + D.clues[id].name + '」'; }).join('、') + '。');
      tickIdle();
      return;
    }
    s.accused = true;
    narr('你把这个晚上重新讲了一遍。从插销的断口讲起，讲到那口井，讲到谁在什么时候不在这张桌子旁边。');
    narr('讲完的时候，房间里没有人说话。');
    if (s.npc_states.victor.location === s.location) {
      push('dialogue', '（他把杯子放下，放得很轻）……你错了。', '维克多·格雷夫斯');
      narr('他没有站起来。他只是看着桌面，看了很久。');
    }
    // 若仍有闭合手段，允许继续收束；否则就此结案
    if (C.canCarry(s) || C.canRitual(s)) {
      push('sys', '【指认成立】真相已经摆出来了。但你手里还有那个东西——你可以选择怎么处置它。');
      progress();
      return;
    }
    endGame('accuse');
  }
  function waitTime(minutes) {
    var s = G.st;
    if (s.ended) return;
    minutes = minutes || 15;
    narr('你等了一会儿。');
    afterTime(minutes);
    if (s.ended) return;
    if (s.time.elapsed_minutes >= D.config.stormWeakensAt) {
      narr('窗外的雪小了。天边有一点灰。');
      endGame('timeout');
    }
  }
  E.deduce = deduce;
  E.matchDeduction = matchDeduction;
  E.useItem = useItem;
  E.completeRitual = completeRitual;
  E.carryOut = carryOut;
  E.accuse = accuse;
  E.waitTime = waitTime;

})(typeof window !== 'undefined' ? window : globalThis);
