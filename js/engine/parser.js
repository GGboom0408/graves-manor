/* 引擎 · 动作与输入（动作清单 / 动作派发 / 自由输入解析）
 * 按钮与命令行两条入口在这里合流，都只调用 GM.eng 的能力。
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
  var moveTo = E.moveTo, talkTo = E.talkTo, interrogate = E.interrogate;
  var deduce = E.deduce, useItem = E.useItem, canEnter = E.canEnter;
  /* revealMark 由 dialogue.js 挂到 GM.eng；此处必须显式取别名，
   * 否则 mark: 分支调用的是未定义标识符（点了高亮词会直接抛 ReferenceError）。 */
  var revealMark = E.revealMark;
  var searchRoom = E.searchRoom, breakDoor = E.breakDoor;
  var examineBolt = E.examineBolt, examineShelf = E.examineShelf;
  var examineFireplace = E.examineFireplace, examineDesk = E.examineDesk;
  var takeSlab = E.takeSlab, openPadlock = E.openPadlock;
  var moveBoxes = E.moveBoxes, clearPath = E.clearPath;
  var completeRitual = E.completeRitual, carryOut = E.carryOut;
  var accuse = E.accuse, waitTime = E.waitTime;
  /* ---------- 可用动作 ---------- */
  function actions() {
    var s = G.st, out = [];
    if (!s) return out;
    if (s.ended) return [{ id: 'restart', label: '重新开始', kind: 'danger' }];

    var here = s.location;

    // 移动
    var links = D.rooms[here] ? D.rooms[here].links : {};
    Object.keys(links).forEach(function (rid) {
      var gate = canEnter(rid);
      out.push({
        id: 'move:' + rid, label: '前往' + D.rooms[rid].name,
        kind: 'move', disabled: !gate.ok, hint: gate.ok ? '' : gate.why
      });
    });

    // 场景专项
    if (here === 'hall' && !flag('door_broken')) {
      out.push({ id: 'break_door', label: '撞开书房门', kind: 'k' });
    }
    if (here === 'study') {
      out.push({ id: 'search', label: '搜查书房', kind: 'k' });
      if (!C.hasClue(s, 'C2_bolt_direction')) out.push({ id: 'examine_bolt', label: '检查插销断口', kind: 'k' });
      if (!s.rooms.study.bookshelf_backpanel_moved) out.push({ id: 'examine_shelf', label: '检查书架第三层', kind: 'k' });
      if (!C.hasClue(s, 'C7_ritual_traces')) out.push({ id: 'examine_fireplace', label: '调查壁炉', kind: 'k' });
      if (!s.rooms.study.slab_revealed && !flag('slab_taken_by_sheriff')) out.push({ id: 'examine_desk', label: '撬开书桌左侧第二块地砖', kind: 'k' });
      if (s.rooms.study.slab_revealed && !s.rooms.study.slab_removed && !flag('slab_taken_by_sheriff')) out.push({ id: 'take_slab', label: '取出那块石头', kind: 'k' });
    }
    if (here === 'storage') {
      out.push({ id: 'search', label: '搜查储藏室', kind: 'k' });
      if (!flag('padlock_open')) out.push({ id: 'open_padlock', label: '开锁', kind: 'k' });
      if (!s.rooms.storage.well_revealed) out.push({ id: 'move_boxes', label: '移开最下面那摞箱子', kind: 'k' });
    }
    if (here === 'study' || here === 'storage') {
      if (!s.rooms.dumbwaiter.path_cleared && s.rooms.study.bookshelf_backpanel_moved && s.rooms.storage.well_revealed) {
        out.push({ id: 'clear_path', label: '移开两端遮挡，打通井道', kind: 'k' });
      }
    }
    if (here === 'dumbwaiter' && !C.hasClue(s, 'C5_dumbwaiter')) {
      out.push({ id: 'clear_path', label: '确认井道可通行', kind: 'k' });
    }
    if (here === 'dining' || here === 'parlor' || here === 'hall' || here === 'kitchen' ||
        here === 'upstairs' || here === 'cellar' || here === 'attic' || here === 'chapel') {
      out.push({ id: 'search', label: '搜查' + D.rooms[here].name, kind: 'k' });
    }

    // 对话改由「在场人物」横排按钮进入 NPC 弹窗，动作栏不再列询问/质询。
    // 不在场：给出可前往的位置，避免"找不到人"卡住
    var offered = {};
    out.forEach(function (a) { if (a.id.indexOf('move:') === 0) offered[a.id.slice(5)] = true; });
    D.npcOrder.forEach(function (id) {
      var npc = D.npcs[id];
      var loc = s.npc_states[id].location;
      if (loc === s.location || loc === 'outside' || !D.rooms[loc]) return;
      if (id === 'sheriff' && !s.npc_states[id].arrived) return;
      if (offered[loc]) {
        // 该房间已有移动按钮，补上人物提示
        out.forEach(function (a) {
          if (a.id === 'move:' + loc) a.label = '前往' + D.rooms[loc].name + '（' + npc.short + '在）';
        });
        return;
      }
      out.push({
        id: 'noop', label: npc.short + '在' + D.rooms[loc].name, kind: 'move', disabled: true,
        hint: '不与你相邻，先走到附近'
      });
    });

    // 收束
    if (C.canAccuse(s)) out.push({ id: 'accuse', label: '指认凶手（本格解答）', kind: 'danger' });
    if (here === 'cellar' && !s.rooms.cellar.ritual_completed &&
        (C.hasClue(s, 'C11_ritual_steps') || flag('hobbes_knowledge'))) {
      out.push({ id: 'ritual', label: '在圆环里完成封闭仪式', kind: 'danger' });
    }
    if (here === 'hall' && s.rooms.study.slab_removed && s.time.elapsed_minutes < D.config.stormWeakensAt) {
      out.push({ id: 'carry_out', label: '裹好石板，走出大门', kind: 'danger' });
    }

    out.push({ id: 'wait', label: '等待（15 分钟）', kind: 'move' });
    return out;
  }

  function doAction(id) {
    var s = G.st;
    if (!s) return drain();
    if (s.ended && id !== 'restart') { sys('本局已经结束了。'); return drain(); }

    if (id.indexOf('move:') === 0) moveTo(id.slice(5));
    else if (id.indexOf('talk:') === 0) talkTo(id.slice(5));
    else if (id.indexOf('talktopic:') === 0) {
      var tp = id.split(':');
      talkTo(tp[1], tp[2]);
    }
    else if (id.indexOf('interrogate:') === 0) interrogate(id.slice(12));
    /* 点台词里的高亮词：发放该线索（重复点不重复计数），对话窗与叙事流共用这一入口 */
    else if (id.indexOf('mark:') === 0) revealMark(id.slice(5));
    else if (id.indexOf('deduce:') === 0) deduce(id.slice(7));
    else if (id === 'search') searchRoom();
    else if (id === 'break_door') breakDoor();
    else if (id === 'examine_bolt') examineBolt();
    else if (id === 'examine_shelf') examineShelf();
    else if (id === 'examine_fireplace') examineFireplace();
    else if (id === 'examine_desk') examineDesk();
    else if (id === 'take_slab') takeSlab();
    else if (id === 'open_padlock') openPadlock();
    else if (id === 'move_boxes') moveBoxes();
    else if (id === 'clear_path') clearPath();
    else if (id === 'ritual') completeRitual();
    else if (id === 'carry_out') carryOut();
    else if (id === 'accuse') accuse();
    else if (id === 'wait') waitTime(15);
    else if (id === 'noop') sys('那边不通。');
    else sys('这个行动没有效果。');

    return drain();
  }

  /* ---------- 自由输入解析 ---------- */
  /* 房间口语别名：玩家不会说「二楼走廊」，只会说「二楼」/「楼上」 */
  var ROOM_ALIAS = {
    upstairs: ['二楼', '楼上', '走廊', '二楼走廊'],
    storage: ['储藏室', '储藏间', '储物间'],
    cellar: ['地下室', '地窖', '地库'],
    dumbwaiter: ['井道', '通道', '暗道'],
    study: ['书房', '书房里'],
    hall: ['门厅', '玄关', '大厅'],
    dining: ['餐厅', '饭厅'],
    parlor: ['客厅', '起居室'],
    kitchen: ['厨房'],
    attic: ['阁楼', '顶楼', '三楼'],
    chapel: ['礼拜堂', '小教堂', '祈祷室']
  };

  function findRoom(text) {
    var best = null;
    Object.keys(D.rooms).forEach(function (id) {
      var names = [D.rooms[id].name].concat(ROOM_ALIAS[id] || []);
      names.forEach(function (n) {
        if (text.indexOf(n) >= 0) {
          if (!best || n.length > best.len) best = { id: id, len: n.length };
        }
      });
    });
    return best ? best.id : null;
  }

  function findNpc(text) {
    var best = null;
    // 优先取动词后面紧跟的那个人名：「问伊莲娜 你和维克多是什么关系」应命中伊莲娜
    var addr = text.match(/(?:问|询问|对|向|跟|和|找|告诉)\s*([^\s，,。]{2,6})/);
    if (addr) {
      D.npcOrder.forEach(function (id) {
        var n = D.npcs[id];
        [n.short, n.name].forEach(function (k) {
          if (addr[1].indexOf(k) === 0 && (!best || k.length > best.len)) best = { id: id, len: k.length };
        });
      });
      if (best) return best.id;
    }
    D.npcOrder.forEach(function (id) {
      var n = D.npcs[id];
      [n.short, n.name].forEach(function (k) {
        if (text.indexOf(k) >= 0) {
          if (!best || k.length > best.len) best = { id: id, len: k.length };
        }
      });
    });
    return best ? best.id : null;
  }

  function findItem(text) {
    for (var id in D.items) {
      if (text.indexOf(D.items[id].name) >= 0) return id;
    }
    if (text.indexOf('铜片') >= 0) return 'copper_plate';
    if (text.indexOf('断片') >= 0 || text.indexOf('插销') >= 0) return 'bolt_fragment';
    if (text.indexOf('石板') >= 0 || text.indexOf('石头') >= 0) return 'black_slab';
    if (text.indexOf('钥匙') >= 0) return 'storage_key';
    return null;
  }

  function matchTopic(npcId, text) {
    var npc = D.npcs[npcId];
    if (!npc) return null;
    for (var i = 0; i < npc.topics.length; i++) {
      var t = npc.topics[i];
      for (var j = 0; j < t.keys.length; j++) {
        if (text.indexOf(t.keys[j]) >= 0) return t.id;
      }
    }
    return null;
  }

  function parseCommand(raw) {
    var s = G.st;
    if (!s) return drain();
    var text = String(raw || '').trim();
    if (!text) return drain();
    player(text);

    if (/^(状态|属性|面板|info)$/i.test(text)) {
      sys('时间 ' + s.time.current + ' · 位置 ' + D.rooms[s.location].name +
          ' · 现象 ' + s.phenomenon_level + ' · 理智 ' + s.san + ' · 线索 ' + s.clues_known.length + ' 条');
      return drain();
    }
    if (/^(线索|线索列表|clues)$/i.test(text)) {
      if (!s.clues_known.length) sys('你还没有确认任何线索。');
      s.clues_known.forEach(function (id) { sys('· ' + D.clues[id].name); });
      return drain();
    }
    if (/^(推理|推理列表|deductions)$/i.test(text)) {
      if (!s.deductions_known.length) sys('你还没有形成任何推论。右侧「推理」栏可以组合线索。');
      s.deductions_known.forEach(function (id) { sys('· ' + D.deductions[id].name); });
      return drain();
    }

    // 质询 / 推理（须在普通「询问」分支之前处理）
    var q = /^(?:质询|逼问|审问)\s*(?:维克多|伊莲娜|霍布斯|露丝|警长)?\s*(.*)$/.exec(text);
    if (q) {
      var qnpc = findNpc(text) || (C.npcsHere(s).length === 1 ? C.npcsHere(s)[0] : null);
      var qtopic = null;
      if (qnpc) qtopic = matchTopic(qnpc, q[1] || '');
      if (qnpc) { interrogate(qnpc, qtopic); return drain(); }
      sys('这里没有人可以质询。');
      return drain();
    }
    var dm = /^(?:推理|想到|组合|推论)\s*(.+)$/.exec(text);
    if (dm) {
      var name = dm[1];
      var did = null;
      D.deductionOrder.forEach(function (id) {
        if (D.deductions[id].name.indexOf(name) >= 0 || name.indexOf(D.deductions[id].name) >= 0) did = id;
      });
      if (did) { deduce(did); return drain(); }
      sys('你想到了什么？试试在右侧推理栏点一个组合。');
      return drain();
    }
    if (/^(物品|背包|道具)$/i.test(text)) {
      if (!s.inventory.length) sys('你身上什么都没有。');
      s.inventory.forEach(function (id) { sys('· ' + D.items[id].name + '：' + D.items[id].note); });
      return drain();
    }

    // 出示 / 使用
    var useM = /(出示|拿出|给|展示|使用)/.exec(text);
    if (useM) {
      var it = findItem(text);
      var np = findNpc(text);
      // 房间里只有一个人时，直接对他出示，不必再打名字
      if (it && !np) {
        var here = C.npcsHere(s);
        if (here.length === 1) np = here[0];
      }
      if (it) return (useItem(it, np), drain());
    }

    // 询问
    if (/^(问|询问|对话|和|跟|找)/.test(text) || /说|谈谈/.test(text)) {
      var npc = findNpc(text);
      if (npc) {
        var tid = matchTopic(npc, text);
        talkTo(npc, tid);
        return drain();
      }
    }

    // 移动
    if (/^(去|前往|走到|进入|回|上|下|离开)/.test(text)) {
      var rid = findRoom(text);
      if (rid) { moveTo(rid); return drain(); }
      sys('你要去哪里？可以说：去书房 / 去储藏室 / 去地下室。');
      return drain();
    }

    // 收束动作（必须早于「拿/取」等宽泛前缀）
    if (/^(指认|凶手是|我知道是谁|揭穿)/.test(text)) return (accuse(), drain());
    if (/^(仪式|封闭|闭合|封印)/.test(text)) return (completeRitual(), drain());
    if (/(完成|做|进行|执行|开始|举行)(那个|这个)?(仪式|封闭|封印)/.test(text)) return (completeRitual(), drain());
    if (/^(撞|破门|踹)/.test(text)) return (breakDoor(), drain());
    if (/^(离开|走|出门|出去|带出)/.test(text)) return (carryOut(), drain());
    if (/^(等|等待|过一会|休息)/.test(text)) return (waitTime(15), drain());

    // 具体动作（先于宽泛的「搜查」前缀，否则「移开箱子」会被吞）
    if (/开锁|撬锁|解锁|开挂锁|撬挂锁/.test(text)) return (openPadlock(), drain());
    if (/移开箱子|搬开箱子|挪开箱子|移箱子|搬箱子|移开箱|挪箱/.test(text)) return (moveBoxes(), drain());
    if (/清空井道|清理井道|打通井道|进井道|下井道|钻井道|爬井道/.test(text)) return (clearPath(), drain());

    // 搜查
    if (/^(搜|查|观察|检查|看看|调查|翻|撬|移|搬|清)/.test(text)) {
      if (/插销|断口|门内侧/.test(text)) return (examineBolt(), drain());
      if (/书架|背板|后面/.test(text)) return (examineShelf(), drain());
      if (/壁炉|炉膛|灰/.test(text)) return (examineFireplace(), drain());
      if (/地砖|地板|书桌|暗格/.test(text)) return (examineDesk(), drain());
      if (/箱子|箱/.test(text)) return (moveBoxes(), drain());
      if (/锁|挂锁/.test(text)) return (openPadlock(), drain());
      if (/井道|通道|井/.test(text)) return (clearPath(), drain());
      var rr = findRoom(text);
      if (rr) { moveTo(rr); return drain(); }
      searchRoom();
      return drain();
    }

    if (/^(拿|取|捡|收)/.test(text)) {
      if (/石板|石头/.test(text)) return (takeSlab(), drain());
      sys('这里没有能拿走的东西。');
      return drain();
    }

    sys('这个行动没有效果。可以试试：去书房 / 搜查 / 询问维克多 / 出示铜片 / 状态。');
    tickIdle();
    return drain();
  }
  E.actions = actions;
  E.doAction = doAction;
  E.parseCommand = parseCommand;

})(typeof window !== 'undefined' ? window : globalThis);
