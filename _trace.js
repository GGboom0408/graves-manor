/* 逐步打印自然语言通关，定位卡点 */
const vm = require('vm');
const fs = require('fs');

const ctx = { console, Math, Date, JSON };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
['js/data/world.js', 'js/data/characters.js', 'js/data/items.js', 'js/data/clues.js',
 'js/data/rooms.js', 'js/data/npcs.js', 'js/engine/core.js', 'js/engine/narrator.js',
 'js/engine/runtime.js', 'js/engine/dialogue.js', 'js/engine/explore.js', 'js/engine/puzzle.js', 'js/engine/parser.js', 'js/engine/game.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
});
const GM = ctx.GM, C = GM.core, GAME = GM.game;
C.setRng(() => 0.01);
GAME.start('folklorist');

function say(cmd) {
  const evs = GAME.parseCommand(cmd) || [];
  const text = evs.map(e => (e.who ? e.who + '：' : '') + e.body).join(' / ');
  const s = GAME.state;
  console.log('>> ' + cmd);
  console.log('   ' + text.slice(0, 200));
  console.log('   [线索 ' + s.clues_known.length + ' | 位置 ' + s.location + ' | ' + s.time.current + ' | 现象 ' + s.phenomenon_level + ']');
  return text;
}

const script = [
  '去门厅', '撞门', '去书房', '搜查', '检查插销', '搜查书架', '检查壁炉', '检查书桌',
  '去餐厅', '搜查',
  '问维克多 你最后一次见埃德加是什么时候',
  '去客厅', '搜查', '去厨房', '搜查',
  '问露丝 储藏室最近有人动过吗',
  '问露丝 我会保护你',
  '去门厅', '去二楼', '去储藏室', '开锁', '搜查', '移开箱子',
  '去二楼', '去门厅', '去书房', '清空井道',
  '问维克多 书房门反锁但井道能通过',
  '出示插销断片'
];
script.forEach(say);
