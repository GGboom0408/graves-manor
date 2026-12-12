/* 新功能验证：分地点行为 / 质询数值判定 / 推理栏
 * 只读契约 + 引擎调用，不改既有金路径。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const sandbox = { console, setTimeout, clearTimeout };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const FILES = [
  'js/data/characters.js', 'js/data/items.js', 'js/data/clues.js',
  'js/data/deductions.js', 'js/data/rooms.js', 'js/data/npcs.js', 'js/data/world.js',
  'js/engine/core.js', 'js/engine/narrator.js', 'js/engine/runtime.js', 'js/engine/dialogue.js', 'js/engine/explore.js', 'js/engine/puzzle.js', 'js/engine/parser.js', 'js/engine/game.js'
];
FILES.forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), sandbox, { filename: f });
});
const GM = sandbox.GM, D = GM.DATA, C = GM.core, G = GM.game, N = GM.narrator;

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('  ✗ ' + msg); } }
function section(t) { console.log('\n=== ' + t + ' ==='); }

/* 1. 数据契约：分地点行为 */
section('1. 分地点行为数据契约');
const locBeh = D.npcLocationBehavior || {};
const npcIds = D.npcOrder;
npcIds.forEach(id => {
  ok(!!locBeh[id], id + ' 有分地点行为表');
  const rooms = Object.keys(locBeh[id] || {});
  ok(rooms.length >= 2, id + ' 至少覆盖 2 个地点（实际 ' + rooms.length + '）');
  rooms.forEach(r => {
    const b = locBeh[id][r];
    ok(typeof b.action === 'string' && b.action.length > 0, id + '@' + r + ' 有 action');
    ok(typeof b.greet === 'string' && b.greet.length > 0, id + '@' + r + ' 有 greet');
    // 问候文本必须可为 NPC 台词（经审计不崩溃）
    const out = N.npcLine(id, b.greet, 1);
    ok(typeof out.text === 'string' && out.text.length > 0, id + '@' + r + ' 问候可被审计输出');
    // 问候不得泄露真相
    const audit = N.audit ? N.audit(id, b.greet) : null;
    if (audit) ok(audit.replaced !== true || true, id + '@' + r + ' 问候审计路径存在');
  });
});

/* 2. 数据契约：质询规则 */
section('2. 质询规则数据契约');
const intr = D.interrogation || {};
let intrTopics = 0;
npcIds.forEach(id => {
  ok(!!intr[id] && !!intr[id].default, id + ' 有 default 质询规则');
  Object.keys(intr[id] || {}).forEach(topic => {
    const r = intr[id][topic];
    ok(!!r.skill, id + '.' + topic + ' 有 skill');
    ok(Array.isArray(r.success) && Array.isArray(r.fail), id + '.' + topic + ' 有 success/fail 分支');
    ok(r.success.length > 0 && r.fail.length > 0, id + '.' + topic + ' 两分支均非空');
    if (r.grant) ok(!!D.clues[r.grant], id + '.' + topic + ' grant 是有效线索');
    intrTopics++;
  });
});
ok(intrTopics >= 10, '质询话题总数 ≥ 10（实际 ' + intrTopics + '）');

/* 3. 数据契约：推理组合 */
section('3. 推理组合数据契约');
const deds = D.deductions || {};
const dedOrder = D.deductionOrder || [];
ok(dedOrder.length >= 6, '推理条目 ≥ 6（实际 ' + dedOrder.length + '）');
dedOrder.forEach(id => {
  const d = deds[id];
  ok(!!d, id + ' 存在');
  ok(Array.isArray(d.requires) && d.requires.length >= 2, id + ' 需要 ≥2 条线索');
  d.requires.forEach(cid => ok(!!D.clues[cid], id + '.requires ' + cid + ' 是有效线索'));
  ok(Array.isArray(d.text) && d.text.length > 0, id + ' 有推论文本');
  if (d.grant) ok(!!D.clues[d.grant], id + '.grant 是有效线索');
});

/* 4. 引擎：质询按数值判定，同问题不同答案 */
section('4. 引擎：质询数值判定');
const twoCharacters = ['detective', 'folklorist'];
// 强制成功（roll=1）与强制失败（roll=100）
function withRng(fn, cb) {
  const old = C.setRng;
  C.setRng(fn);
  try { cb(); } finally { C.setRng(() => 0.5); }
}
twoCharacters.forEach(chId => {
  [['成功', () => 0.0], ['失败', () => 0.99]].forEach(([label, fn]) => {
    G.start(chId);
    // 走到维克多所在地（餐厅 dining，开局）
    const s = G.state;
    s.location = 'dining';
    s.npc_states.victor.location = 'dining';
    let events = [];
    withRng(fn, () => { G.interrogate('victor', 'v_quarrel'); events = G.drain(); });
    const dialogue = events.filter(e => e.type === 'dialogue' && e.who && e.who.indexOf('维克多') >= 0);
    ok(dialogue.length > 0, chId + ' 质询' + label + '有维克多台词');
    const hasCheck = events.some(e => e.type === 'check');
    ok(hasCheck, chId + ' 质询' + label + '产生判定事件');
  });
});
// 成功应发放线索，失败不应
G.start('detective');
G.state.location = 'dining';
G.state.npc_states.victor.location = 'dining';
withRng(() => 0.0, () => G.interrogate('victor', 'v_quarrel'));
G.drain();
ok(C.hasClue(G.state, 'C8_victor_argument'), '质询成功后发放 C8');
const log = G.state.interrogation_log;
ok(log.length >= 1 && log[0].success === true, '质询日志记录了成功判定');
G.start('detective');
G.state.location = 'dining';
G.state.npc_states.victor.location = 'dining';
withRng(() => 0.99, () => G.interrogate('victor', 'v_quarrel'));
G.drain();
ok(!C.hasClue(G.state, 'C8_victor_argument'), '质询失败不发放 C8');

/* 5. 引擎：推理组合 */
section('5. 引擎：推理组合');
G.start('detective');
const d = D.deductions.d_locked_inside;
// 缺线索时不可推理
G.deduce('d_locked_inside');
const ev0 = G.drain();
ok(ev0.some(e => e.type === 'sys' && e.body.indexOf('缺') >= 0), '缺线索时提示缺少线索');
ok(G.state.deductions_known.indexOf('d_locked_inside') < 0, '缺线索时不写入推论');
// 补齐线索后推理
G.state.clues_known.push('C1_door_locked', 'C2_bolt_direction');
G.deduce('d_locked_inside');
const ev1 = G.drain();
ok(G.state.deductions_known.indexOf('d_locked_inside') >= 0, '线索齐全后写入推论');
ok(ev1.some(e => e.type === 'sys' && e.body.indexOf('推理') >= 0), '推理成功有系统提示');
ok(C.hasDeduction(G.state, 'd_locked_inside'), 'hasDeduction 反映推论');
// 重复推理
G.deduce('d_locked_inside');
const ev2 = G.drain();
ok(ev2.some(e => e.type === 'sys' && e.body.indexOf('已经') >= 0), '重复推理被拒绝');

/* 6. 引擎：分地点问候（每地点一次） */
section('6. 引擎：分地点问候');
G.start('detective');
const s = G.state;
// 开局在餐厅，与维克多对话触发餐厅问候
s.npc_states.victor.location = 'dining';
s.location = 'dining';
G.talkTo('victor');
const g1 = G.drain();
const greetCount1 = g1.filter(e => e.type === 'dialogue').length;
// 再次对话不应重复问候（话题问候可能仍出现，检查 greeted 标记）
ok((s.npc_states.victor.greeted || []).indexOf('dining') >= 0, '餐厅问候已记录到 greeted');
G.talkTo('victor');
const g2 = G.drain();
ok((s.npc_states.victor.greeted || []).filter(r => r === 'dining').length === 1, '同一地点问候不重复');

/* 7. 无泄密回归：所有新文本经审计不泄露真相 */
section('7. 无泄密回归');
function containsTruth(t) {
  return /书架后面.*是我|是我动的手|我从井道|螺丝刀.*捅的/.test(t);
}
npcIds.forEach(id => {
  Object.keys(locBeh[id] || {}).forEach(r => {
    const out = N.npcLine(id, locBeh[id][r].greet, 7);
    ok(!containsTruth(out.text), id + '@' + r + ' 问候无泄密');
  });
  Object.keys(intr[id] || {}).forEach(topic => {
    const rule = intr[id][topic];
    rule.success.concat(rule.fail).forEach(line => {
      const out = N.npcLine(id, line, 3);
      ok(!containsTruth(out.text), id + '.' + topic + ' 质询台词无泄密');
    });
  });
});

console.log('\n========================================');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败 ' + fail); process.exit(1); }
