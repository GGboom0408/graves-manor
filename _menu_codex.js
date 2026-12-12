/* 主菜单 / 百科 / 台词高亮线索 验证
 * 用与 _ui_features.js 同构的 DOM 桩，实际执行弹窗内的事件绑定与点击回调。
 * 覆盖：菜单三视图切换、身份选择开局、菜单内打开百科、百科分组/词条/相关跳转、
 *       高亮词点击记线索且不推进时间、重复点击只计一次。
 */
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('index.html', 'utf8');
const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('  ✗ ' + msg); } }
function section(t) { console.log('\n=== ' + t + ' ==='); }

/* ---------- DOM 桩（与 _ui_features.js 一致） ---------- */
function makeEl(tag) {
  const listeners = {};
  const el = {
    tagName: (tag || 'div').toUpperCase(), id: '', innerHTML: '', textContent: '',
    value: '', scrollTop: 0, scrollHeight: 100, className: '', style: {},
    disabled: false, title: '', type: '', draggable: false,
    children: [], dataset: {}, attrs: {},
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); },
      contains(c) { return this._s.has(c); }
    },
    appendChild(c) {
      this.children.push(c);
      this.innerHTML += (c.innerHTML || '') + (c.textContent || '');
      return c;
    },
    removeChild(c) { this.children = this.children.filter(x => x !== c); return c; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    removeEventListener() {},
    fire(ev, arg) { (listeners[ev] || []).forEach(fn => fn(arg || { preventDefault() {}, target: el })); },
    _listeners: listeners,
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k] !== undefined ? this.attrs[k] : null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    focus() {}, remove() {}
  };
  return el;
}

function queryFromHtml(html, sel) {
  const out = [];
  let re = null;
  if (sel[0] === '#') re = new RegExp('<[^>]*id="' + sel.slice(1) + '"[^>]*>', 'g');
  else if (sel[0] === '.') re = new RegExp('<[^>]*class="[^"]*\\b' + sel.slice(1) + '\\b[^"]*"[^>]*>', 'g');
  else if (sel[0] === '[') {
    const m = sel.match(/^\[([\w-]+)(?:=("?)([^\]"\s]+)\2)?\]$/);
    if (m) re = new RegExp('<[^>]*\\b' + m[1] + '(?:="' + m[3] + '")?[^>]*>', 'g');
  }
  if (!re) return out;
  let match;
  while ((match = re.exec(html)) !== null) {
    const tag = (match[0].match(/^<(\w+)/) || [])[1] || 'div';
    const e = makeEl(tag);
    const idm = match[0].match(/id="([^"]+)"/); if (idm) e.id = idm[1];
    const clm = match[0].match(/class="([^"]+)"/); if (clm) e.className = clm[1];
    const dm = match[0].match(/data-[\w-]+="[^"]*"/g) || [];
    dm.forEach(a => { const kv = a.match(/(data-[\w-]+)="([^"]*)"/); if (kv) e.setAttribute(kv[1], kv[2]); });
    out.push(e);
  }
  return out;
}

const store = {};
function getEl(id) {
  if (!store[id]) {
    const e = makeEl('div');
    e.id = id;
    if (id === 'modal') {
      e.querySelector = (sel) => queryFromHtml(e.innerHTML, sel)[0] || null;
      e.querySelectorAll = (sel) => queryFromHtml(e.innerHTML, sel);
    }
    store[id] = e;
  }
  return store[id];
}

const doc = {
  readyState: 'complete',
  getElementById: getEl,
  createElement: makeEl,
  createDocumentFragment: () => makeEl('frag'),
  createTextNode: (t) => ({ textContent: t }),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener(ev, fn) { (doc._l = doc._l || {})[ev] = fn; },
  body: makeEl('body'), documentElement: makeEl('html')
};

const ctx = {
  console, Math, Date, JSON, RegExp, String, Number, Array, Object, isNaN, parseInt, parseFloat,
  document: doc, setTimeout, clearTimeout,
  location: { href: 'file:///index.html' },
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
vm.createContext(ctx);

let loadErr = 0;
srcs.forEach(src => {
  try { vm.runInContext(fs.readFileSync(src, 'utf8'), ctx, { filename: src }); }
  catch (e) { loadErr++; console.log('✗ 加载失败 ' + src + ' :: ' + e.message); }
});
const GM = ctx.GM, D = GM.DATA, C = GM.core, G = GM.game, UI = GM.ui;
ok(loadErr === 0, '全部脚本加载无异常');
if (doc._l && doc._l.DOMContentLoaded) doc._l.DOMContentLoaded();

const modal = () => getEl('modal');
const mhtml = () => modal().innerHTML;

/* ---------- 0. 启动即主菜单 ---------- */
section('0. 启动进主菜单');
ok(/menu-wrap/.test(mhtml()), 'DOMContentLoaded 后直接渲染主菜单（不自动开局）');
ok(GM.game.state === null || typeof GM.game.state === 'undefined', '进菜单时尚未开局');
ok(/开始新调查/.test(mhtml()), '主菜单有「开始新调查」');
ok(/百科/.test(mhtml()), '主菜单有「百科」入口');
ok(/玩法说明/.test(mhtml()), '主菜单有「玩法说明」');
ok(GM.ui.openMainMenu && GM.ui.openCodex, 'UI 暴露 openMainMenu / openCodex');

/* ---------- 1. 菜单三视图 ---------- */
section('1. 菜单视图切换');
UI.openMainMenu('home', 'help');
ok(/help-list/.test(mhtml()), 'help 视图渲染玩法说明');
ok(/高亮线索/.test(mhtml()) && /质询/.test(mhtml()) && /推理/.test(mhtml()), '玩法说明覆盖高亮/质询/推理');
const helpRows = queryFromHtml(mhtml(), '.help-row');
ok(helpRows.length >= 6, '玩法说明条目 ≥6（实际 ' + helpRows.length + '）');

UI.openMainMenu('home', 'chars');
ok(/选择身份/.test(mhtml()), 'chars 视图渲染身份选择');
const picks = queryFromHtml(mhtml(), '.pick');
ok(picks.length === (D.charOrder || []).length, '身份卡数量与 charOrder 一致（' + picks.length + '）');
(D.charOrder || []).forEach(id => {
  ok(mhtml().indexOf(D.characters[id].name) >= 0, '身份卡列出 ' + D.characters[id].name);
});

// 开局前：即使传 ingame 也不该出现「继续调查」
UI.openMainMenu('ingame');
ok(!/继续调查/.test(mhtml()), '未开局时「继续调查」不出现');
ok(/开始新调查/.test(mhtml()), '未开局时仍有「开始新调查」');
ok(!/返回游戏/.test(mhtml()), '未开局时无「返回游戏」');
UI.closeModal();

// 点身份卡 → 清空弹窗 → begin 开局
UI.openMainMenu('home', 'chars');
const firstPick = queryFromHtml(mhtml(), '.pick').filter(e => e.getAttribute('data-id'))[0];
ok(!!firstPick, '身份卡带 data-id');
UI.closeModal();
GM.main.begin(firstPick.getAttribute('data-id'));
ok(GM.game.state && GM.game.state.pc.id === firstPick.getAttribute('data-id'), '选身份后开局成功');
ok(getEl('overlay').classList.contains('hidden'), '开局后弹窗关闭');
ok(getEl('narrative').innerHTML.length > 0, '开局后叙事流有内容');

/* ---------- 2. 游戏内菜单 ---------- */
section('2. 游戏内菜单');
UI.openMainMenu('ingame');
ok(/继续调查/.test(mhtml()), '游戏内有「继续调查」');
ok(/返回游戏/.test(mhtml()), '游戏内有「返回游戏」');
const loc = D.rooms[GM.game.state.location].name;
ok(mhtml().indexOf(loc) >= 0, '「继续调查」显示当前地点（' + loc + '）');
ok(mhtml().indexOf(String(GM.game.state.san)) >= 0, '「继续调查」显示理智值');
UI.closeModal();
ok(getEl('overlay').classList.contains('hidden'), 'close 关闭弹窗');

/* ---------- 3. 百科 ---------- */
section('3. 百科');
UI.openCodex();
ok(/codex-work/.test(mhtml()), '百科渲染左右两栏');
ok(/百科/.test(mhtml()), '百科标题');
ok(/人物/.test(mhtml()) && /术语/.test(mhtml()), '百科有分组标签');

// 分组标签数与 codexGroups 一致
const tabs = queryFromHtml(mhtml(), '.codex-tab');
ok(tabs.length === D.codexGroups.length + 1, '标签数 = 分组数+1（全部）（' + tabs.length + '）');

// 词条完整列出
const items = queryFromHtml(mhtml(), '.codex-item');
ok(items.length === D.codexOrder.length, '词条数 = codexOrder（' + items.length + '）');
let badEntry = [];
D.codexOrder.forEach(id => {
  const e = D.codex[id];
  if (!e || !e.name || !Array.isArray(e.text) || !e.text.length) badEntry.push(id);
});
ok(badEntry.length === 0, '每条词条都有 name 与非空 text' + (badEntry.length ? ' :: ' + badEntry.join(',') : ''));

// 初始是空态
ok(/codex-empty/.test(mhtml()), '未选中时显示空态提示');
ok(/不告诉你谁是凶手/.test(mhtml()), '空态明示不剧透凶手');

// 选一条 → 正文替换
UI.openCodex('person', 'victor');
ok(/codex-entry/.test(mhtml()), '指定词条后渲染正文');
ok(/维克多·格雷夫斯/.test(mhtml()), '正文标题正确');
ok(!/codex-empty/.test(mhtml()), '选中后空态消失');
const seeBtns = queryFromHtml(mhtml(), '.codex-see');
ok(seeBtns.length > 0, '正文带「相关词条」跳转（' + seeBtns.length + '）');

// 相关词条必须都真实存在，否则按钮渲染出来点了是空的
let danglingSee = [];
Object.keys(D.codex).forEach(id => {
  (D.codex[id].see || []).forEach(x => { if (!D.codex[x]) danglingSee.push(id + '→' + x); });
});
ok(danglingSee.length === 0, 'see 引用无悬空' + (danglingSee.length ? ' :: ' + danglingSee.join(',') : ''));

// 分组 ids 也必须是真词条
let danglingGroup = [];
D.codexGroups.forEach(g => g.ids.forEach(id => { if (!D.codex[id]) danglingGroup.push(g.id + '→' + id); }));
ok(danglingGroup.length === 0, '分组 ids 无悬空' + (danglingGroup.length ? ' :: ' + danglingGroup.join(',') : ''));

// 每个词条都要能进某个分组，否则百科里翻不到
let orphan = D.codexOrder.filter(id => !D.codexGroups.some(g => g.ids.indexOf(id) >= 0));
ok(orphan.length === 0, '无孤儿词条' + (orphan.length ? ' :: ' + orphan.join(',') : ''));

// codexOrder 不重复
ok(new Set(D.codexOrder).size === D.codexOrder.length, 'codexOrder 无重复');

// 人物组必须覆盖全部 NPC
D.npcOrder.forEach(id => {
  ok(D.codex[id] && D.codex[id].kind === 'person', 'NPC ' + id + ' 有百科词条');
});

/* ---------- 4. 对话窗跳百科 ---------- */
section('4. 对话窗 → 百科');
G.start('detective');
G.state.location = 'dining';
G.state.npc_states.victor.location = 'dining';
UI.openNpcModal('victor');
ok(/npc-codex/.test(mhtml()), '对话窗有「百科」按钮');
ok(/data-codex="victor"/.test(mhtml()), '百科按钮指向当前 NPC 词条');
UI.closeModal();
UI.openCodexEntry('victor');
ok(/维克多·格雷夫斯/.test(mhtml()), 'openCodexEntry 直接打开该人物词条');

/* ---------- 5. 高亮线索：点击入账、不推进时间 ---------- */
section('5. 高亮线索点击');
G.start('detective');
G.state.location = 'dining';
G.state.npc_states.victor.location = 'dining';
G.drain();
// 固定 seed 让 v_last_seen 命中带标记的那句
G.seed = 2;
let evs = G.doAction('talktopic:victor:v_last_seen');
ok(!C.hasClue(G.state, 'C7_ritual_traces'), '对话本身不白送线索（需玩家点击）');
const marked = evs.filter(e => e.type === 'dialogue' && e.marks && e.marks.length);
ok(marked.length > 0, '台词带出可点高亮标记');
const mk = marked[0].marks[0];
ok(mk.w && mk.clue, '标记含词与被指向的线索');
ok(marked[0].body.indexOf(mk.w) >= 0, '标记词确实出现在台词里');

// 渲染层把标记词包成 <mark class="mark-clue" data-clue>
const rendered = UI.markedHtml(marked[0].body, marked[0].marks);
ok(rendered.indexOf('<mark class="mark-clue"') >= 0, '渲染层输出 <mark class="mark-clue">');
ok(rendered.indexOf('data-clue="' + mk.clue + '"') >= 0, 'mark 带 data-clue');

// 点击 → 记线索
const t0 = G.state.time.elapsed_minutes;
const clicked = UI.dispatch('mark:' + mk.clue) || [];
ok(C.hasClue(G.state, mk.clue), '点击高亮词后记下线索 ' + mk.clue);
ok(clicked.some(e => /【线索】/.test(e.body || '')), '点击后有线索提示');
ok(G.state.time.elapsed_minutes === t0, '点击取线索不推进游戏内时间');

// 再点一次：不重复计数
const before = G.state.clues_known.length;
const again = UI.dispatch('mark:' + mk.clue) || [];
ok(G.state.clues_known.length === before, '重复点击不重复计数');
ok(again.some(e => /已经记下来/.test(e.body || '')), '重复点击给出「已记下」提示');

// 全表扫描：每个 marks 指向的线索都必须真实存在，且词能在该话题某句里找到
let badMark = [];
D.npcOrder.forEach(id => {
  D.npcs[id].topics.forEach(t => {
    (t.marks || []).forEach(m => {
      if (!D.clues[m.clue]) { badMark.push(id + '/' + t.id + ' 线索不存在 ' + m.clue); return; }
      if (!(t.lines || []).some(l => l.indexOf(m.w) >= 0)) badMark.push(id + '/' + t.id + ' 词不在台词里 ' + m.w);
    });
  });
});
ok(badMark.length === 0, 'marks 全表自洽' + (badMark.length ? ' :: ' + badMark.join('; ') : ''));

// 同一话题的标记不应互抢：更长的词优先命中
const longFirst = UI.markedHtml('压痕不对，墙里有路', [
  { w: '压痕不对', clue: 'C4_boxes_moved' },
  { w: '墙里有路', clue: 'C3_bookshelf_back' }
]);
ok(longFirst.indexOf('data-clue="C4_boxes_moved"') >= 0 && longFirst.indexOf('data-clue="C3_bookshelf_back"') >= 0,
  '同句多个标记都能命中');

// 无 marks 时按纯文本转义，不产生 mark
ok(UI.markedHtml('<b>x</b>', null).indexOf('&lt;b&gt;') >= 0, '无标记时转义尖括号');
ok(UI.markedHtml('普通台词', null).indexOf('<mark') < 0, '无标记时不产出 mark');

// 审计替换的台词不挂 marks（防御：被 deflect 后不该留下点不动的词）
let leak = 0;
D.npcOrder.forEach(id => {
  D.npcs[id].topics.forEach(t => {
    if (!t.marks) return;
    t.lines.forEach(l => {
      const out = GM.narrator.npcLine(id, l, 1);
      if (out.replaced && typeof UI.markedHtml === 'function') {
        // 替换后的文本不该含任何标记词
        (t.marks || []).forEach(m => { if (out.text.indexOf(m.w) >= 0) leak++; });
      }
    });
  });
});
ok(leak === 0, '被审计替换的台词不含标记词' + (leak ? ' :: ' + leak + ' 处' : ''));

/* ---------- 5b. 已记下状态 ---------- */
section('5b. 已记下状态');
G.start('detective');
ok(UI.markKnown && UI.markKnown('C7_ritual_traces') === false, 'markKnown 未记录时为 false');
const fresh = UI.markedHtml('他点着了炉子', [{ w: '点着了', clue: 'C7_ritual_traces' }]);
ok(fresh.indexOf('mark-clue got') < 0, '未记录时不带 got 类');
ok(/点一下记下/.test(fresh), '未记录时提示「点一下记下」');
G.doAction('mark:C7_ritual_traces');
ok(UI.markKnown('C7_ritual_traces') === true, '记录后 markKnown 为 true');
const done = UI.markedHtml('他点着了炉子', [{ w: '点着了', clue: 'C7_ritual_traces' }]);
ok(done.indexOf('mark-clue got') >= 0, '已记录时带 got 类');
ok(/已记下这条线索/.test(done), '已记录时提示「已记下」');
ok(C.hasClue(G.state, 'C7_ritual_traces'), '记录确实落到状态里');

/* ---------- 6. 对话不推进时间的回归 ---------- */section('6. 对话不耗时间');
G.start('detective');
G.state.location = 'dining';
G.drain();
['victor', 'elena', 'ruth'].forEach(id => {
  G.state.npc_states[id].location = 'dining';
});
const tBefore = G.state.time.elapsed_minutes;
['victor', 'elena', 'ruth'].forEach(id => { G.doAction('talk:' + id); });
G.doAction('interrogate:victor');
G.doAction('talktopic:victor:v_leave');
ok(G.state.time.elapsed_minutes === tBefore,
  '连续对话/质询/话题后时间不变（' + tBefore + ' → ' + G.state.time.elapsed_minutes + '）');

console.log('\n========================================');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败 ' + fail); process.exit(1); }
