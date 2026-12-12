/* 纯自然语言通关：只用玩家会输入的句子，验证整局可玩、能走到结局 */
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
const GM = ctx.GM, C = GM.core, GAME = GM.game, D = GM.DATA;
C.setRng(() => 0.01);

const transcript = [];
function say(cmd) {
  const evs = GAME.parseCommand(cmd);
  const text = evs.map(e => (e.who ? e.who + '：' : '') + e.body).join('\n');
  transcript.push({ cmd, text });
  return text;
}

/* 玩家视角的寻路：只知道房间名，用「去X」一句句走 */
function pathTo(from, to) {
  const prev = { [from]: null }, q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur === to) break;
    const links = (D.rooms[cur] && D.rooms[cur].links) || {};
    for (const n in links) {
      if (!(n in prev)) { prev[n] = cur; q.push(n); }
    }
  }
  const out = [];
  for (let c = to; c && c !== from; c = prev[c]) out.unshift(c);
  return out;
}
function goRoom(id) {
  const s = GAME.state;
  if (s.location === id) return;
  const p = pathTo(s.location, id);
  for (const step of p) {
    say('去' + D.rooms[step].name);
    if (GAME.state.ended) return;
  }
}
function askNpc(npcId, line) {
  const s = GAME.state;
  const loc = s.npc_states[npcId].location;
  if (loc === 'outside') { say('等待 60'); }
  else goRoom(loc);
  if (GAME.state.ended) return;
  say('问' + D.npcs[npcId].short + ' ' + line);
}

GAME.start('folklorist');

const plan = [
  ['go', 'hall'], ['say', '搜查'], ['say', '撞门'],
  ['go', 'study'], ['say', '搜查'], ['say', '检查插销'], ['say', '检查书架'],
  ['say', '检查壁炉'], ['say', '检查书桌'],
  ['go', 'dining'], ['say', '搜查'],
  ['ask', 'victor', '你最后一次见埃德加是什么时候'],
  ['ask', 'victor', '你离席过吗'],
  ['go', 'parlor'], ['say', '搜查'],
  ['go', 'kitchen'], ['say', '搜查'],
  ['ask', 'ruth', '储藏室最近有人动过吗'],
  ['ask', 'ruth', '我会保护你，告诉我吧'],
  ['ask', 'ruth', '给我储藏室的钥匙'],
  ['go', 'upstairs'], ['go', 'storage'],
  ['say', '开锁'], ['say', '搜查'], ['say', '移开箱子'],
  ['go', 'study'], ['say', '清空井道'],
  ['go', 'study'], ['say', '搜查'],
  ['show', 'victor', '出示插销断片'],
  ['ask', 'victor', '书房门反锁但井道能通过'],
  ['ask', 'elena', '你和维克多是什么关系'],
  ['ask', 'hobbes', '壁炉里的铜片是什么'],
  ['ask', 'hobbes', '仪式怎么做'],
  ['go', 'cellar'], ['say', '搜查'],
  ['say', '等待 150'],
  ['go', 'hall'], ['say', '搜查'],
  ['ask', 'sheriff', '你怎么看这个案子'],
  ['go', 'cellar'],
  ['say', '指认维克多'],
  ['say', '完成仪式']
];

for (const [kind, a, b] of plan) {
  if (GAME.state.ended) break;
  if (kind === 'go') goRoom(a);
  else if (kind === 'ask') askNpc(a, b);
  else if (kind === 'show') {
    const loc = GAME.state.npc_states[a].location;
    if (loc !== 'outside') goRoom(loc);
    if (!GAME.state.ended) say(b);
  }
  else say(a);
}

const s = GAME.state;
console.log('=== 最终状态 ===');
console.log('时间', s.time.current, '| 位置', s.location, '| 现象', s.phenomenon_level,
            '| SAN', s.san, '| 线索', s.clues_known.length + '/' + D.clueOrder.length,
            '| 结局', s.ending, '| ended', s.ended);
console.log('道具', s.inventory.join(',') || '(空)');
console.log('未取得线索', D.clueOrder.filter(id => !C.hasClue(s, id)).join(',') || '无');

const last = transcript[transcript.length - 1];
console.log('\n=== 最后一条输入 ===\n' + last.cmd + '\n' + last.text.slice(0, 600));

let bad = 0;
function chk(cond, msg) { if (!cond) { bad++; console.log('✗ ' + msg); } else console.log('✓ ' + msg); }
chk(s.ended === true, '走到结局');
chk(!!s.ending, '结局档已设置：' + s.ending);
chk(s.clues_known.length >= 10, '自然语言流程拿到 ≥10 条线索（实际 ' + s.clues_known.length + '）');
chk(transcript.every(t => t.text.length > 0), '每条输入都有输出');
chk(!transcript.some(t => /undefined|NaN|\[object/.test(t.text)), '输出无 undefined/NaN/[object]');
chk(!transcript.some(t => /这个行动没有效果/.test(t.text)), '没有出现「这个行动没有效果」');
console.log('\n失败 ' + bad);

console.log('\n=== 无效行动 ===');
transcript.filter(t => /这个行动没有效果/.test(t.text)).forEach(t => console.log('  · ' + t.cmd));
