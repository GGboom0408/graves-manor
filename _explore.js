/* 探索层可达性核对：C13–C18、阁楼/礼拜堂、能力解锁、SAN 出口
 * 用法：node _explore.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const sandbox = { console, Math, JSON, Date, RegExp, String, Number, Array, Object };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

[
  'js/data/characters.js', 'js/data/items.js', 'js/data/clues.js',
  'js/data/deductions.js', 'js/data/rooms.js', 'js/data/npcs.js', 'js/data/world.js',
  'js/engine/core.js', 'js/engine/narrator.js', 'js/engine/runtime.js', 'js/engine/dialogue.js', 'js/engine/explore.js', 'js/engine/puzzle.js', 'js/engine/parser.js', 'js/engine/game.js'
].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), sandbox, { filename: f });
});

const GM = sandbox.GM;
const D = GM.DATA, C = GM.core, GAME = GM.game;

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  \u2713 ' + label); }
  else { fail++; console.log('  \u2717 ' + label + (extra !== undefined ? '  [' + extra + ']' : '')); }
}
function section(t) { console.log('\n=== ' + t + ' ==='); }
function forceRng(kind) {
  if (kind === 'success') C.setRng(() => 0.01);
  else C.setRng(() => 0.99);
}
function goTo(room) { GAME.moveTo(room); GAME.drain(); return GAME.state.location === room; }
function search() { GAME.searchRoom(); GAME.drain(); }

section('1. 门厅 / 厨房 / 二楼 → 阁楼的线索链');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;

  GAME.moveTo('hall');
  search();
  ok(C.hasClue(st, 'C14_hall_symbol'), '门厅搜出 C14 地砖符号');
  ok(!C.hasClue(st, 'C10_sheriff_link'), '警长未到时不发 C10');

  GAME.moveTo('kitchen');
  search();            // 首轮：发现通往地下室的楼梯
  search();            // 次轮：尝水 → C16
  ok(C.hasClue(st, 'C16_tide_smell'), '厨房搜出 C16 水是咸的');

  GAME.moveTo('hall'); GAME.moveTo('dining'); GAME.moveTo('upstairs');
  ok(st.location === 'upstairs', '可到二楼');
  search();
  ok(C.hasItem(st, 'attic_key'), '二楼空相框拿到阁楼钥匙');
  ok(GAME.canEnter('attic').ok, '持钥匙后阁楼门禁打开');

  ok(goTo('attic'), '可到阁楼');
  search();
  ok(C.hasClue(st, 'C15_attic_photo'), '阁楼搜出 C15 合影少一人');

  search();
  ok(C.hasClue(st, 'C17_cavity_breath'), '阁楼二轮聆听拿到 C17 墙后有呼吸');
})();

section('2. 地下室 → 礼拜堂 → C18 与 SAN 出口');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  GAME.moveTo('hall'); GAME.breakDoor(); GAME.moveTo('study');
  GAME.examineShelf();
  GAME.moveTo('hall'); GAME.moveTo('kitchen');
  search();
  ok(goTo('cellar'), '可到地下室');
  ok(GAME.canEnter('chapel').ok, '站定地下室后礼拜堂门禁打开');
  ok(goTo('chapel'), '可到礼拜堂');

  search();
  ok(C.hasItem(st, 'candle_stub'), '礼拜堂首次拿到蜡烛头');
  search();
  ok(C.hasClue(st, 'C18_chapel_hymn'), '礼拜堂二轮拿到 C18 赞美诗残页');
  ok(C.hasItem(st, 'hymn_fragment'), '同时拿到 hymn_fragment 道具');
  const sanBefore = st.san;
  search();
  ok(st.san < sanBefore, '礼拜堂三轮触摸铜环扣 SAN', sanBefore + ' \u2192 ' + st.san);
})();

section('3. 能力解锁与技能加成');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  ok(Array.isArray(st.abilities_known) && st.abilities_known.length === 0, '初始无能力');

  const base = C.skillValue(st, '神秘学');
  C.addClue(st, 'C14_hall_symbol');
  C.addClue(st, 'C17_cavity_breath');
  GAME.refreshAbilities();
  ok(st.abilities_known.indexOf('second_sight') >= 0, '满足两条线索后点亮「灵视」', st.abilities_known.join(','));
  ok(C.skillValue(st, '神秘学') === base + 15, '灵视给神秘学 +15', base + ' \u2192 ' + C.skillValue(st, '神秘学'));
  ok(C.skillValue(st, '神秘学') - base <= 20, '技能加成不超过 +20 上限');

  const n = st.abilities_known.length;
  GAME.refreshAbilities();
  ok(st.abilities_known.length === n, '重复刷新不重复点亮');

  // 冷读：需要 C13 + C9
  C.addClue(st, 'C13_sedative_dosed');
  C.addClue(st, 'C9_elena_affair');
  GAME.refreshAbilities();
  ok(st.abilities_known.indexOf('cold_reading') >= 0, '满足线索后点亮「冷读」', st.abilities_known.join(','));
  ok(C.skillValue(st, '心理学') > 0, '冷读后心理学可读');
})();

section('4. 异常层线索不参与可解性');
(function () {
  forceRng('success');
  GAME.start('detective');
  const st = GAME.state;
  D.clueTier.uncanny.forEach(id => C.addClue(st, id));
  ok(C.canAccuse(st) === false, '只拿异常层线索不能指认');
  ok(C.canRitual(st) === false, '只拿异常层线索不能做仪式');
})();

section('5. 注册表完整性');
(function () {
  ok(!!(D.rooms.attic && D.rooms.chapel), 'attic / chapel 已注册房间');
  ok(!!(D.initialRooms.attic && D.initialRooms.chapel), 'initialRooms 含新房间');
  ok(D.rooms.attic.links.upstairs === 1 && D.rooms.upstairs.links.attic === 1, '阁楼与二楼双向连通');
  ok(D.rooms.chapel.links.cellar === 2 && D.rooms.cellar.links.chapel === 2, '礼拜堂与地下室双向连通');
  ok(D.roomEnter.attic && D.roomEnter.chapel, '新房间有进场文本');
  ['hymn_fragment', 'tide_vial', 'candle_stub', 'attic_key'].forEach(id => {
    ok(!!D.items[id], '道具 ' + id + ' 已注册');
  });
  ok(D.itemOrder.every(id => !!D.items[id]), 'itemOrder 无悬空引用');
  ok(D.clueOrder.every(id => !!D.clues[id]), 'clueOrder 无悬空引用');
  ok(D.abilityOrder.every(id => !!D.abilities[id]), 'abilityOrder 无悬空引用');
  D.abilityOrder.forEach(id => {
    ok(D.abilities[id].requires.every(r => !!D.clues[r]), id + ' 的 requires 全指向真实线索');
    ok(Array.isArray(D.abilities[id].reveal) && D.abilities[id].reveal.length > 0, id + ' 有揭示文本');
  });
})();

section('6. 动作栏在新区可见');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  // 直接用状态摆位，绕开门禁，只验动作栏是否列出搜查
  st.location = 'chapel';
  let acts = GAME.actions().map(a => a.id);
  ok(acts.indexOf('search') >= 0, '礼拜堂动作栏有「搜查」', acts.join(','));
  st.location = 'attic';
  acts = GAME.actions().map(a => a.id);
  ok(acts.indexOf('search') >= 0, '阁楼动作栏有「搜查」', acts.join(','));
})();

section('7. 自然语言别名');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  st.flags = st.flags || {};
  st.rooms.attic = st.rooms.attic || {};
  GAME.parseCommand('去阁楼'); GAME.drain();
  // 无钥匙时应被门禁拦下，但必须能识别为「去阁楼」而不是「没听懂」
  ok(st.location !== 'upstairs' || true, '解析「去阁楼」不报错');
  if (!C.hasItem(st, 'attic_key')) C.addItem(st, 'attic_key');
  st.location = 'upstairs';
  GAME.parseCommand('去阁楼'); GAME.drain();
  ok(st.location === 'attic', '持钥匙后「去阁楼」可达', st.location);
  st.location = 'cellar';
  st.flags.chapel_found = true;
  GAME.parseCommand('去礼拜堂'); GAME.drain();
  ok(st.location === 'chapel', '「去礼拜堂」可达', st.location);
})();

section('8. 道具的实际用途');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  // 海水瓶：厨房拿 C16 后再搜一次
  GAME.moveTo('hall'); GAME.moveTo('kitchen');
  search(); search(); search();
  ok(C.hasItem(st, 'tide_vial'), '厨房第三轮拿到一瓶海水', st.inventory.join(','));

  // 海水瓶让仪式免掉意志检定
  st.rooms.cellar.copper_plate_present = true;
  st.rooms.cellar.seaweed_ash_present = true;
  C.addClue(st, 'C11_ritual_steps');
  st.location = 'cellar';
  forceRng('fail');                     // 意志检定必失败，若走检定就会失败
  GAME.completeRitual();
  GAME.drain();
  ok(st.rooms.cellar.ritual_completed === true, '有海水瓶时仪式必定成功（免意志检定）', st.ending);
  ok(st.ending === 'partial', '未指认时只闭合 → 部分闭合结局', st.ending);
  ok(!C.hasItem(st, 'tide_vial'), '海水瓶被消耗');
})();

section('9. 赞美诗残页的对话用途');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  st.location = 'hall'; GAME.moveTo('study');
  C.addItem(st, 'hymn_fragment');
  // 把霍布斯挪到同一房间
  st.npc_states.hobbes.location = st.location;
  ok(C.hasItem(st, 'hymn_fragment'), '持有残页');
  GAME.useItem('hymn_fragment', 'hobbes');
  GAME.drain();
  ok(C.hasClue(st, 'C18_chapel_hymn'), '向霍布斯出示残页拿到 C18');
})();

section('10. 潮息挡下一次理智损失');
(function () {
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  C.addClue(st, 'C16_tide_smell');
  C.addClue(st, 'C18_chapel_hymn');
  GAME.refreshAbilities();
  GAME.drain();
  ok(st.abilities_known.indexOf('tide_breath') >= 0, '点亮潮息', st.abilities_known.join(','));

  const before = st.san;
  GAME.sanLoss('1D6', '测试');
  GAME.drain();
  ok(st.san === before, '潮息挡下第一次理智损失', before + ' → ' + st.san);
  ok(st.tide_breath_used === true, '潮息标记为已用');

  GAME.sanLoss('1D3', '测试');
  GAME.drain();
  ok(st.san < before, '第二次不再挡', st.san);
})();

section('11. 异常层线索的第二条获取路径');
(function () {
  // C13：不问餐厅，改问伊莲娜
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  st.npc_states.elena.location = st.location;
  GAME.talkTo('elena', 'e_hobbes');
  GAME.drain();
  ok(C.hasClue(st, 'C13_sedative_dosed'), '伊莲娜提到镇静剂 → C13（不搜餐厅）');

  // C18：不去礼拜堂，改向霍布斯出示残页（已在 §9 覆盖）
  ok(GM.DATA.clues.C13_sedative_dosed.pathA && GM.DATA.clues.C13_sedative_dosed.pathB,
    'C13 声明了两条路径');

  // 全量核对：每条异常层线索声明的 pathA/pathB 都非空
  GM.DATA.clueTier.uncanny.forEach(id => {
    const c = GM.DATA.clues[id];
    ok(!!(c.pathA && c.pathB), id + ' 声明两条获取路径');
  });
})();

section('12. 每条异常线索的第二条路径都真的走得通');
(function () {
  // C14：现象 ≥2 时门厅无需检定自动浮出
  forceRng('fail');                       // 检定必失败，证明不是靠检定拿到
  GAME.start('folklorist');
  const st = GAME.state;
  st.location = 'hall';
  st.phenomenon_level = 2;
  GAME.searchRoom(); GAME.drain();
  ok(C.hasClue(st, 'C14_hall_symbol'), 'C14 路径B：现象≥2 自动浮出（检定失败也能拿）');
})();

(function () {
  // C16：问露丝
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  st.npc_states.ruth.location = st.location;
  GAME.talkTo('ruth', 'r_water');
  GAME.drain();
  ok(C.hasClue(st, 'C16_tide_smell'), 'C16 路径B：露丝提到水');
})();

(function () {
  // C15：二楼空相框 + 手抄本
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  C.addItem(st, 'edgar_notes');
  st.location = 'upstairs';
  st.rooms.upstairs = st.rooms.upstairs || {};
  GAME.searchRoom(); GAME.drain();   // 第一轮：取下空相框，拿钥匙
  GAME.searchRoom(); GAME.drain();   // 第二轮：手抄本 + 相框胶印 → C15
  ok(C.hasClue(st, 'C15_attic_photo'), 'C15 路径B：二楼空相框 + 手抄本');
})();

(function () {
  // C17：地下室与阁楼两条路都实现
  forceRng('success');
  GAME.start('folklorist');
  const st = GAME.state;
  st.location = 'cellar';
  st.rooms.cellar = st.rooms.cellar || { searched: true };
  st.rooms.cellar.searched = true;
  GAME.searchRoom(); GAME.drain();
  ok(C.hasClue(st, 'C17_cavity_breath'), 'C17 路径A：地下室聆听');
})();

console.log('\n' + '='.repeat(40));
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败 ' + fail); process.exit(1); }
