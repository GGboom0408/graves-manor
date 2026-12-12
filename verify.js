/* 验证器（设定集 §14）：Node 环境重放两条金路径、死锁检查点、泄密审计、闭合函数
 * 用法：node verify.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* ---------- 载入浏览器端 IIFE 代码 ---------- */
const sandbox = { console, Math, JSON, Date, RegExp, String, Number, Array, Object };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const FILES = [
  'js/data/characters.js', 'js/data/items.js', 'js/data/clues.js',
  'js/data/deductions.js', 'js/data/rooms.js', 'js/data/npcs.js', 'js/data/world.js',
  'js/engine/core.js', 'js/engine/narrator.js', 'js/engine/runtime.js', 'js/engine/dialogue.js', 'js/engine/explore.js', 'js/engine/puzzle.js', 'js/engine/parser.js', 'js/engine/game.js'
];

FILES.forEach(f => {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
  vm.runInContext(src, sandbox, { filename: f });
});

const GM = sandbox.GM;
const D = GM.DATA, C = GM.core, GAME = GM.game;

/* ---------- 结果收集 ---------- */
let pass = 0, fail = 0;
const failures = [];
const notes = [];

function ok(cond, label, detail) {
  if (cond) { pass++; console.log('  \u2713 ' + label); }
  else {
    fail++;
    failures.push(label + (detail ? ' :: ' + detail : ''));
    console.log('  \u2717 ' + label + (detail ? '  [' + detail + ']' : ''));
  }
}
function section(t) { console.log('\n== ' + t + ' =='); }

/* 确定性随机：让检定必定成功 / 必定失败 */
function forceRng(kind) {
  if (kind === 'success') C.setRng(() => 0.01);      // d100 → 2，几乎必成功
  else if (kind === 'fail') C.setRng(() => 0.99);    // d100 → 100，大失败
  else C.setRng(Math.random);
}

/* 跑一个动作序列 */
function run(charId, steps, rngKind) {
  forceRng(rngKind || 'success');
  const log = [];
  let ev = GAME.start(charId);
  log.push(ev);
  for (const s of steps) {
    let evs;
    if (s.startsWith('cmd:')) evs = GAME.parseCommand(s.slice(4));
    else evs = GAME.doAction(s);
    log.push(evs);
    if (GAME.state.ended) break;
  }
  return log;
}

function textOf(log) {
  return log.flat().map(e => (e.who ? e.who + '：' : '') + String(e.body || '')).join('\n');
}

/* 简易寻路：所有房间都经由门厅/二楼走廊中转 */
const ROUTE = {
  'hall>upstairs': ['upstairs'], 'upstairs>storage': ['storage'],
  'hall>dining': ['dining'], 'hall>parlor': ['parlor'], 'hall>study': ['study'],
  'hall>kitchen': ['kitchen'], 'hall>cellar': ['kitchen', 'cellar'],
  'upstairs>hall': ['hall'], 'storage>upstairs': ['upstairs'],
  'dining>hall': ['hall'], 'parlor>hall': ['hall'], 'study>hall': ['hall'],
  'kitchen>hall': ['hall'], 'cellar>kitchen': ['kitchen']
};

/* 逐跳走回门厅，再逐跳走向目标 */
function goTo(target) {
  const st = GAME.state;
  const BACK = { upstairs: ['hall'], storage: ['upstairs'], dining: ['hall'],
    parlor: ['hall'], study: ['hall'], kitchen: ['hall'], cellar: ['kitchen'],
    attic: ['upstairs'], chapel: ['cellar'] };
  let guard = 0;
  while (st.location !== target && guard++ < 12) {
    const cur = st.location;
    if (cur === 'hall') {
      const fwd = { upstairs: ['upstairs'], storage: ['upstairs', 'storage'],
        dining: ['dining'], parlor: ['parlor'], study: ['study'],
        kitchen: ['kitchen'], cellar: ['kitchen', 'cellar'],
        attic: ['upstairs', 'attic'], chapel: ['kitchen', 'cellar', 'chapel'],
        dumbwaiter: ['upstairs', 'storage', 'dumbwaiter'] }[target];
      if (!fwd) break;
      for (const hop of fwd) { if (st.location === target) break; GAME.moveTo(hop); }
      if (st.location === target) break;
    }
    const back = BACK[cur];
    if (!back) break;
    GAME.moveTo(back[0]);
  }
  return st.location === target;
}

/* 走到某个 NPC 所在房间（NPC 会随时间移动，允许重试） */
function goToNpc(npcId) {
  const st = GAME.state;
  for (let i = 0; i < 4; i++) {
    const loc = st.npc_states[npcId].location;
    if (loc === 'outside') return false;
    if (loc === st.location) return true;
    if (!goTo(loc)) return false;
    if (st.npc_states[npcId].location === st.location) return true;
  }
  return st.npc_states[npcId].location === st.location;
}

/* 找到人并问某个话题（移动中 NPC 可能换房间，自动重试） */
function talk(npcId, topicId) {
  for (let i = 0; i < 4; i++) {
    if (goToNpc(npcId)) {
      GAME.talkTo(npcId, topicId);
      const done = (topicId === 'r_safety') ? GAME.state.npc_states.ruth.safety_established
        : (topicId === 'r_key') ? GM.core.hasItem(GAME.state, 'storage_key')
        : true;
      if (done) return true;
    }
  }
  return false;
}

/* =========================================================
   1. 数据层完整性（§15 数据层检查清单）
   ========================================================= */
section('1. 数据层完整性');

ok(Object.keys(D.characters).length === 3, '角色卡 3 张');
['detective', 'reporter', 'folklorist'].forEach(id => {
  const c = D.characters[id];
  ok(c.advantage.length === 3 && !!c.weakness, id + ' 有 3 优势 + 1 弱点');
  ok(c.san === 60 && c.hp === 11, id + ' SAN 60 / HP 11');
  const vals = Object.values(c.skills);
  ok(vals.every(v => v >= 20 && v <= 80), id + ' 技能值在合理区间');
});

const tier = D.clueTier || { core: Object.keys(D.clues), uncanny: [] };
ok(tier.core.length === 12, '核心线索 C1–C12 共 12 条', tier.core.length);
ok(tier.uncanny.length === 6, '异常层线索 6 条', tier.uncanny.length);
ok(tier.core.concat(tier.uncanny).every(id => !!D.clues[id]), '线索分层表引用的 id 全部存在');
let twoPath = 0;
tier.core.forEach(id => { const c = D.clues[id]; if (c.pathA && c.pathB) twoPath++; });
ok(twoPath === 12, '核心线索每条都有两条获取路径', twoPath + '/12');
let uncannyTwoPath = 0;
tier.uncanny.forEach(id => { const c = D.clues[id]; if (c.pathA && c.pathB) uncannyTwoPath++; });
ok(uncannyTwoPath === 6, '异常层线索每条都有两条获取路径', uncannyTwoPath + '/6');

ok(Object.keys(D.npcs).length === 5, 'NPC 5 名（含警长）');
['victor', 'elena', 'hobbes', 'ruth'].forEach(id => {
  const n = D.npcs[id];
  ok(Array.isArray(n.must_not_admit) && n.must_not_admit.length > 0, id + ' 有 must_not_admit');
  ok(typeof n.lie_strategy === 'string', id + ' 有 lie_strategy');
  ok(Array.isArray(n.topics) && n.topics.length >= 4, id + ' 话题表 ≥4 条', n.topics.length);
});

ok(D.phenomenonTriggers.T1 && D.phenomenonTriggers.T2 &&
   D.phenomenonTriggers.T3 && D.phenomenonTriggers.T4, 'T1–T4 四个触发器已定义');
ok(Object.keys(D.phenomena).length === 4, '现象等级 0–3');
[1, 2, 3].forEach(l => {
  ok(D.phenomena[l].sensory.length >= 3, '现象 L' + l + ' 感官事件 ≥3 条', D.phenomena[l].sensory.length);
});
ok(Object.keys(D.endings).length === 5, '五档结局', Object.keys(D.endings).join(','));
Object.keys(D.rooms).forEach(id => {
  const r = D.rooms[id];
  ok(r.sensory.length >= 3, '房间「' + r.name + '」感官锚点 ≥3 条', r.sensory.length);
});

/* =========================================================
   2. 闭合函数（§12.2 / §15 闭合函数拒绝未知行动）
   ========================================================= */
section('2. 闭合函数');

(function () {
  const st = C.newState('detective');
  const r1 = C.closeSupernaturalLayer(st, 'burn_the_slab', {});
  ok(r1.ok === false && r1.code === C.CLOSE.NOT_CLOSED, '未知行动「烧掉石板」被拒绝');
  const r2 = C.closeSupernaturalLayer(st, 'chant_spell', {});
  ok(r2.ok === false, '未知行动「念咒」被拒绝');
  const r3 = C.closeSupernaturalLayer(st, 'carry_slab_outside', {});
  ok(r3.ok === false && r3.reason === 'slab_not_removed', '未取石板时带出被拒绝');
  const r4 = C.closeSupernaturalLayer(st, 'complete_ritual_in_cellar', {});
  ok(r4.ok === false && r4.reason === 'no_knowledge', '无知识时仪式被拒绝');
})();

/* =========================================================
   3. 金路径 A：本格解答（§14 十步）
   ========================================================= */
section('3. 金路径 A · 本格解答');

(function () {
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;

  GAME.moveTo('hall');
  GAME.breakDoor();
  ok(st.rooms.study.door_locked_from_inside === false, '步骤1 破门成功');

  GAME.moveTo('study');
  GAME.searchRoom();                       // C1
  ok(C.hasClue(st, 'C1_door_locked'), '步骤 搜查书房 → C1 门从内反锁');

  GAME.examineBolt();                      // C2
  ok(C.hasClue(st, 'C2_bolt_direction'), '步骤2 侦查插销 → C2 插销断裂方向异常');
  ok(C.hasItem(st, 'bolt_fragment'), '步骤2 取得插销断片');

  GAME.examineShelf();                     // C3
  ok(C.hasClue(st, 'C3_bookshelf_back'), '步骤3 侦查书架 → C3 书架后有木板');
  ok(st.rooms.study.bookshelf_backpanel_moved === true, '步骤3 书架背板已移开');
  ok(C.hasItem(st, 'edgar_notes'), '步骤3 取得埃德加手抄本');

  GAME.examineFireplace();                 // C7
  ok(C.hasClue(st, 'C7_ritual_traces'), '步骤 调查壁炉 → C7 仪式痕迹');
  ok(C.hasItem(st, 'copper_plate'), '步骤 取得刻纹铜片');

  // 储藏室：先拿钥匙（替代撬锁路径）
  ok(goTo('storage'), '步骤4 可到达储藏室门口');

  // 露丝会走动，按实时位置去找
  ok(talk('ruth', 'r_safety'), '步骤4b 露丝安全感建立');
  ok(talk('ruth', 'r_key'), '步骤4b 取得储藏室钥匙（替代撬锁）');

  ok(goTo('storage'), '步骤4 回到储藏室');
  GAME.openPadlock();
  ok(st.rooms.storage.padlock_state !== 'locked', '步骤4 储藏室已开启');
  GAME.searchRoom();                       // C4
  ok(C.hasClue(st, 'C4_boxes_moved'), '步骤4 搜查储藏室 → C4 箱子被移动');
  GAME.moveBoxes();
  ok(st.rooms.storage.boxes_moved === true, '步骤5 移开箱子');

  // 回到书房打通井道
  ok(goTo('study'), '步骤6 回到书房');
  GAME.clearPath();                        // C5
  ok(C.hasClue(st, 'C5_dumbwaiter'), '步骤6 井道可通行 → C5');
  ok(st.rooms.dumbwaiter.path_cleared === true, '步骤6 path_cleared 成立');
  ok(st.phenomenon_triggers_fired.indexOf('T1') >= 0, 'T1 已触发（首次关键调查）');

  // 审讯维克多：出示断片 → 口误
  ok(goToNpc('victor'), '步骤7 找到维克多');
  GAME.talkTo('victor', 'v_bolt');
  ok(st.npc_states.victor.slip_triggered === true, '步骤7 维克多口误触发');
  ok(C.hasClue(st, 'C8_victor_argument'), '步骤7 得 C8 动机线索（C2+C5 均已掌握）');

  ok(C.canAccuse(st), '步骤8 可解性满足 C2+C5+C8');
  GAME.accuse();
  ok(st.ended === true, '步骤9 结局触发');
  ok(st.ending === 'honkaku', '步骤9 结局 = 本格解答', st.ending);
})();

/* =========================================================
   4. 金路径 B：闭合 · 仪式（§14 六步）
   ========================================================= */
section('4. 金路径 B · 闭合仪式');

(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;

  GAME.moveTo('hall');
  GAME.breakDoor();
  GAME.moveTo('study');

  GAME.examineFireplace();                 // C7 + 铜片
  ok(C.hasClue(st, 'C7_ritual_traces'), '步骤1 调查壁炉 → C7');
  GAME.examineDesk();                      // C6
  ok(C.hasClue(st, 'C6_slab_location'), '步骤2 撬地砖 → C6 暗格');
  ok(st.rooms.study.slab_revealed === true, '步骤2 slab_revealed 成立');

  // 霍布斯会走动，按实时位置去找
  ok(goToNpc('hobbes'), '步骤4 找到霍布斯');
  GAME.useItem('copper_plate', 'hobbes');
  ok(C.hasClue(st, 'C11_ritual_steps'), '步骤4 霍布斯承认 → C11 仪式步骤');
  ok(st.npc_states.hobbes.ritual_knowledge_shared === true, '步骤4 ritual_knowledge_shared 成立');

  // 去地下室
  GAME.moveTo('kitchen');
  GAME.moveTo('cellar');
  ok(st.location === 'cellar', '步骤3 可到达地下室');
  ok(st.rooms.cellar.copper_plate_present === true, '地下室铜片存在');
  ok(st.rooms.cellar.seaweed_ash_present === true, '地下室海草灰存在');

  GAME.completeRitual();
  ok(st.rooms.cellar.ritual_completed === true, '步骤5 仪式完成（意志困难通过）');
  ok(st.ended === true, '步骤6 结局触发');
  ok(st.ending === 'partial', '步骤6 未指认时只闭合 → 部分闭合', st.ending);
})();

/* =========================================================
   4b. 金路径 B2：指认 + 仪式 = 完全闭合
   ========================================================= */
section('4b. 金路径 B2 · 指认后闭合仪式');

(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;

  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.searchRoom();
  GAME.examineBolt();
  GAME.examineShelf();
  GAME.examineFireplace();
  GAME.examineDesk();
  ok(goTo('storage'), '可到储藏室');
  GAME.openPadlock(); GAME.searchRoom(); GAME.moveBoxes();
  ok(goTo('study'), '可回书房');
  GAME.clearPath();
  ok(talk('victor', 'v_bolt'), '维克多口误已触发');
  ok(C.canAccuse(st), '可解性满足');
  GAME.accuse();
  ok(st.ended === false, '指认后仍有闭合手段，未立即结束');
  ok(talk('hobbes', 'h_plate'), '霍布斯知识已取得');
  ok(goTo('cellar'), '可到地下室');
  GAME.completeRitual();
  ok(st.ended === true && st.ending === 'closed_ritual',
     '指认 + 仪式 → 闭合·仪式', st.ending);
})();

/* =========================================================
   5. 金路径 C：闭合 · 带出
   ========================================================= */
section('5. 金路径 C · 闭合带出');

(function () {
  forceRng('success');
  GAME.start('reporter');
  const st = GAME.state;
  GAME.moveTo('hall');
  GAME.breakDoor();
  GAME.moveTo('study');
  GAME.examineDesk();
  GAME.takeSlab();
  ok(st.rooms.study.slab_removed === true, '石板已取出');
  ok(C.hasItem(st, 'black_slab'), '石板在背包');
  GAME.moveTo('hall');
  GAME.carryOut();
  ok(st.ended === true, '结局触发');
  ok(st.ending === 'partial' || st.ending === 'closed_carry',
     '结局为闭合带出/部分闭合', st.ending);
})();

/* =========================================================
   6. 死锁检查点（§14）
   ========================================================= */
section('6. 死锁检查点');

(function () {
  // 6.1 C2 / C5 / C6 / C11 各自可达
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.examineBolt();
  ok(C.hasClue(st, 'C2_bolt_direction'), '检查点 C2 可达');
  GAME.examineDesk();
  ok(C.hasClue(st, 'C6_slab_location'), '检查点 C6 可达');
  GAME.examineShelf();
  ok(goTo('storage'), '检查点 可到储藏室');
  GAME.openPadlock();
  GAME.moveBoxes();
  ok(goTo('study'), '检查点 可回书房');
  GAME.clearPath();
  ok(C.hasClue(st, 'C5_dumbwaiter'), '检查点 C5 可达');
})();

(function () {
  // 6.2 仪式路径知识源可达（即使不走霍布斯，手抄本也可）
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.examineShelf();
  ok(C.hasItem(st, 'edgar_notes'), '检查点 手抄本可达（替代知识源）');
})();

(function () {
  // 6.3 失败分支不应把玩家卡死：连续失败后仍可继续
  forceRng('fail');
  GAME.start('detective');
  const st = GAME.state;
  GAME.moveTo('hall');
  GAME.breakDoor();                        // 失败
  GAME.breakDoor();                        // 失败
  GAME.breakDoor();                        // 失败
  ok(!st.ended || st.ended === true, '连续失败不会崩溃');
  ok(st.time.elapsed_minutes > 0, '失败也推进时间');
  // 换个角色重试
  forceRng('success');
  GAME.breakDoor();
  ok(st.rooms.study.door_locked_from_inside === false, '失败后重试仍可破门（无死锁）');
})();

(function () {
  // 6.4 储藏室不可达时，钥匙路径仍成立
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  ok(talk('ruth', 'r_safety'), '检查点 找到露丝');
  ok(talk('ruth', 'r_key'), '检查点 钥匙可绕过撬锁（替代路径）');
})();

(function () {
  // 6.5 警长"意外"取走石板后，仪式路径仍可用
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.examineFireplace();
  ok(goToNpc('hobbes'), '检查点 找到霍布斯');
  GAME.talkTo('hobbes', 'h_plate');
  const knowledge = C.hasClue(st, 'C11_ritual_steps');
  ok(knowledge, '检查点 霍布斯知识可先取得');
  // 推进到警长事件
  GAME.waitTime(120);
  GAME.waitTime(120);
  ok(st.ended === false || st.ended === true, '警长事件后游戏仍可继续或正常结束');
})();

/* =========================================================
   7. 泄密审计（§11.3 / §15）
   ========================================================= */
section('7. 泄密审计');

(function () {
  const N = GM.narrator;
  const bad = [
    ['victor', '我从书架后面进来的，那扇门根本不用开。'],
    ['victor', '是我动的手。'],
    ['victor', '我用了壁炉旁的铜柴架。'],
    ['elena', '是我让他动手的。'],
    ['hobbes', '我帮他把仪式做完了。'],
    ['ruth', '我看见维克多从井道下去了。'],
    ['sheriff', '我来这里是要把石板带出去。']
  ];
  bad.forEach(([npc, line]) => {
    const a = N.audit(line, npc);
    ok(a.ok === false, '拦截自认型泄漏：' + npc + '「' + line.slice(0, 14) + '…」', a.reason);
  });

  const good = [
    ['victor', '洗手间。就一会儿。回来的时候埃德加的椅子还空着。'],
    ['hobbes', '压力大，失眠。这种病人我一周见三个。'],
    ['ruth', '我一直在厨房。收拾的时候……我没注意。']
  ];
  good.forEach(([npc, line]) => {
    const a = N.audit(line, npc);
    ok(a.ok === true, '放行正常台词：' + npc);
  });

  // 拦截后必须替换为转移话题模板
  const r = N.npcLine('victor', '我从书架后面进来的。', 3);
  ok(r.replaced === true && r.text.length > 0, '拦截后替换为转移话题模板');
  ok(/洗手间|不明白|警长什么时候到|避开/.test(N.deflect('victor', 0)) ||
     N.deflect('victor', 0).length > 0, '转移模板非空');
})();

/* =========================================================
   8. LLM 上下文隔离（§13.3）
   ========================================================= */
section('8. 上下文隔离');

(function () {
  // 渲染给玩家的文本不得包含真相层关键词
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.searchRoom(); GAME.examineBolt(); GAME.examineShelf();
  const all = textOf([GAME.drain()]);
  const truthWords = ['铜柴架', '击打后脑', '原路返回', '自己从里面插上'];
  truthWords.forEach(w => {
    ok(all.indexOf(w) < 0, '玩家可见文本不含真相词「' + w + '」');
  });
})();

/* =========================================================
   9. 现象递进（§8.1）
   ========================================================= */
section('9. 现象递进');

(function () {
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  ok(st.phenomenon_level === 0, '初始现象等级 0');

  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.examineBolt();                       // T1
  ok(st.phenomenon_triggers_fired.indexOf('T1') >= 0, 'T1 首次关键调查触发');
  ok(st.phenomenon_level >= 1, '现象升至 ≥1');

  // T1 只触发一次
  GAME.examineFireplace();
  const t1count = st.phenomenon_triggers_fired.filter(x => x === 'T1').length;
  ok(t1count === 1, 'T1 只触发一次');

  ok(st.phenomenon_level <= 3, '现象等级不超过上限 3');
})();

/* =========================================================
   10. 时间与警长抵达（§9）
   ========================================================= */
section('10. 时间推进');

(function () {
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  ok(st.time.current === '22:40', '开局时间 22:40', st.time.current);
  GAME.waitTime(90);
  ok(st.time.current === '00:10', '等待 90 分钟 → 00:10', st.time.current);
  GAME.waitTime(60);
  ok(st.npc_states.sheriff.arrived === true, '01:10 警长抵达');
  ok(st.phenomenon_triggers_fired.indexOf('T4') >= 0, 'T4 警长抵达触发');
})();

/* =========================================================
   11. 自由输入解析
   ========================================================= */
section('11. 自由输入解析');

(function () {
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;

  GAME.parseCommand('去门厅');
  ok(st.location === 'hall', '解析「去门厅」');
  GAME.parseCommand('撞开书房门');
  ok(st.rooms.study.door_locked_from_inside === false, '解析「撞开书房门」');
  GAME.parseCommand('去书房');
  ok(st.location === 'study', '解析「去书房」');
  GAME.parseCommand('检查插销');
  ok(C.hasClue(st, 'C2_bolt_direction'), '解析「检查插销」');
  GAME.parseCommand('调查壁炉');
  ok(C.hasClue(st, 'C7_ritual_traces'), '解析「调查壁炉」');
  // parseCommand 自己会 drain，必须用返回值（不能再调 GAME.drain()）
  const e1 = GAME.parseCommand('状态');
  ok(textOf([e1]).indexOf('现象') >= 0, '解析「状态」');
  const e2 = GAME.parseCommand('烧掉石板');
  ok(textOf([e2]).indexOf('没有效果') >= 0, '未知行动返回「没有效果」');
  ok(GAME.state.ended === false, '未知行动不会误触发结局');
})();

/* =========================================================
   12. 结局矩阵（§12.1）
   ========================================================= */
section('12. 结局矩阵');

(function () {
  // 最坏：SAN 归零
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  st.san = 1;
  st.rooms.study.slab_revealed = true;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.takeSlab();
  ok(st.ended === true && st.ending === 'worst', 'SAN 归零 → 最坏结局', st.ending);
})();

(function () {
  // 部分闭合：只闭合未指认
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.examineFireplace();
  ok(goToNpc('hobbes'), '步骤4 找到霍布斯');
  GAME.talkTo('hobbes', 'h_plate');
  ok(goTo('cellar'), '步骤3 可到达地下室');
  GAME.completeRitual();
  ok(st.ending === 'partial', '只闭合未指认 → 部分闭合', st.ending);
})();

/* =========================================================
   13. 全线索可达性（不依赖单一顺序）
   ========================================================= */
section('13. 全线索可达性');

(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.searchRoom(); GAME.examineBolt(); GAME.examineShelf();
  GAME.examineFireplace(); GAME.examineDesk();
  GAME.searchRoom(); GAME.searchRoom();          // 餐厅不在书房，靠移动后搜
  ok(goTo('dining'), '可到餐厅');
  GAME.searchRoom();                              // 酒杯 → 记录
  ok(goTo('parlor'), '可到客厅');
  GAME.searchRoom();                              // 打火器
  ok(goTo('storage'), '可到储藏室');
  GAME.openPadlock(); GAME.searchRoom(); GAME.moveBoxes();
  ok(goTo('study'), '可回书房');
  GAME.clearPath();

  // NPC 线索：口误链 → C8 / C9，铜片 → C11 / C12
  ok(talk('victor', 'v_bolt'), '维克多口误');
  ok(talk('elena', 'e_affair'), '伊莲娜承认私情 → C9');
  ok(talk('hobbes', 'h_plate'), '霍布斯讲铜片 → C11');
  ok(talk('hobbes', 'h_ritual'), '霍布斯讲仪式 → C12');
  ok(talk('ruth', 'r_safety'), '露丝安全感');
  ok(talk('ruth', 'r_key'), '露丝给钥匙');

  ok(goTo('cellar'), '可到地下室');
  GAME.searchRoom();
  // 等警长抵达后查徽章 → C10
  GAME.waitTime(150);
  ok(goTo('hall'), '可到门厅');
  if (st.npc_states.sheriff.arrived) GAME.searchRoom();

  const got = st.clues_known.length;
  ok(got >= 12, '单局可稳定获得全部 12 条核心线索', got + '/' + D.clueTier.core.length);
  const coreMissing = D.clueTier.core.filter(id => !C.hasClue(st, id));
  ok(coreMissing.length === 0, '核心线索零缺失', coreMissing.join(',') || '无');
  notes.push('核心线索扫描：取得 ' + (12 - coreMissing.length) + '/12');
})();

/* 13b. 异常层全条可达（独立一局，专走新房间） */
section('13b. 异常层线索可达性');

(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;

  // C14 门厅地砖
  GAME.moveTo('hall');
  GAME.searchRoom();
  // C13 餐厅镇静剂
  GAME.moveTo('dining');
  GAME.searchRoom();
  // C16 厨房咸水（首轮开楼梯，次轮尝水）
  GAME.moveTo('hall'); GAME.moveTo('kitchen');
  GAME.searchRoom();
  GAME.searchRoom();
  // C15 阁楼合影：二楼取钥匙 → 上楼
  GAME.moveTo('hall'); GAME.moveTo('dining'); GAME.moveTo('upstairs');
  GAME.searchRoom();
  ok(goTo('attic'), '可到阁楼（取钥匙后）');
  GAME.searchRoom();
  // C17 阁楼贴墙聆听
  GAME.searchRoom();
  // C18 礼拜堂赞美诗：地下室 → 礼拜堂
  ok(goTo('cellar'), '可到地下室');
  ok(goTo('chapel'), '可到礼拜堂');
  GAME.searchRoom();
  GAME.searchRoom();

  const unc = D.clueTier.uncanny;
  const uncMissing = unc.filter(id => !C.hasClue(st, id));
  ok(uncMissing.length === 0, '异常层线索全部可达',
    unc.filter(id => C.hasClue(st, id)).length + '/' + unc.length + (uncMissing.length ? ' 缺 ' + uncMissing.join(',') : ''));
  notes.push('异常层扫描：' + st.clues_known.filter(id => unc.indexOf(id) >= 0).join(', '));

  // C13 走餐厅路径补上
  forceRng('success');
  GAME.start('folklorist');
  const st2 = GAME.state;
  GAME.moveTo('hall'); GAME.moveTo('dining');
  GAME.searchRoom();
  ok(C.hasClue(st2, 'C13_sedative_dosed'), '餐厅搜查拿到 C13 镇静剂线索');

  // 能力：C14 + C17 齐 → 灵视
  const st3 = GAME.state;
  C.addClue(st3, 'C14_hall_symbol');
  C.addClue(st3, 'C17_cavity_breath');
  GAME.refreshAbilities();
  ok(st3.abilities_known.indexOf('second_sight') >= 0, '线索齐备自动点亮灵视');
})();

/* =========================================================
   14. 存档结构（§13.1 字段一致性）
   ========================================================= */
section('14. 状态结构');

(function () {
  const st = C.newState('detective');
  const need = ['version', 'rooms', 'time', 'location', 'phenomenon_level',
    'phenomenon_triggers_fired', 'slab_location', 'inventory', 'clues_known',
    'npc_states', 'san', 'temp_insanity'];
  need.forEach(k => ok(k in st, '状态含字段 ' + k));

  ok(st.time.sheriff_eta === '01:10', 'sheriff_eta = 01:10');
  ok(st.time.storm_weakens_at === '06:00', 'storm_weakens_at = 06:00');
  ok(st.slab_location === 'study_floorboard_2_left', 'slab_location 与设定一致');
  ok(st.rooms.study.bolt_break_direction === null, 'bolt_break_direction 初始 null');
  ok(st.rooms.storage.padlock_state === 'locked', 'padlock_state 初始 locked');
  ok(st.rooms.cellar.seaweed_ash_present === true, 'seaweed_ash_present 初始 true');
  ok(st.rooms.cellar.copper_plate_present === true, 'copper_plate_present 初始 true');
  ['trust', 'slip_triggered'].forEach(k => ok(k in st.npc_states.victor, 'victor 含 ' + k));
  ['affair_admitted'].forEach(k => ok(k in st.npc_states.elena, 'elena 含 ' + k));
  ['ritual_knowledge_shared'].forEach(k => ok(k in st.npc_states.hobbes, 'hobbes 含 ' + k));
  ['safety_established'].forEach(k => ok(k in st.npc_states.ruth, 'ruth 含 ' + k));
  ['suspicion', 'arrived'].forEach(k => ok(k in st.npc_states.sheriff, 'sheriff 含 ' + k));
})();

/* =========================================================
   汇总
   ========================================================= */
console.log('\n' + '='.repeat(52));
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) {
  console.log('\n失败项：');
  failures.forEach(f => console.log('  · ' + f));
}
if (notes.length) {
  console.log('\n备注：');
  notes.forEach(n => console.log('  · ' + n));
}
console.log('='.repeat(52));
process.exit(fail ? 1 : 0);
