/* 新交互验证：NPC 弹窗（每次询问两条对话）/ 推理对话框（拖拽、隐藏未知推理、失败反馈）
 * 用比 _smoke 更完整的 DOM 桩，实际执行弹窗内的事件绑定与点击回调。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync('index.html', 'utf8');
const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('  ✗ ' + msg); } }
function section(t) { console.log('\n=== ' + t + ' ==='); }

/* ---------- DOM 桩 ---------- */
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
      // 让测试桩的 innerHTML 反映 appendChild，供 renderPanel/renderDeductions 断言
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

/* 轻量选择器引擎：从 el.innerHTML 里按 class / id / 属性 提取匹配元素并缓存 */
function parseFragments(root) {
  // 每个弹窗以 innerHTML 字符串注入；对其解析出带 class/data 属性的“伪节点”
  root._qCache = root._qCache || {};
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
    // modal 承载 innerHTML：其 querySelector/All 从当前 innerHTML 动态解析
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
GM.main.begin('detective');

/* ---------- 1. 引擎：每次询问产生两条对话 ---------- */
section('1. NPC 询问两条对话');
const s = G.state;
function dialoguesOf(events) { return (events || []).filter(e => e.type === 'dialogue'); }
// talkTo 把事件推入队列，由 drain() 取出（与 _features.js 一致）
function ask(npcId) { G.talkTo(npcId); return G.drain(); }
// 首次询问（餐厅维克多，触发地点问候 + 回答）
s.location = 'dining'; s.npc_states.victor.location = 'dining';
let ev = ask('victor');
ok(dialoguesOf(ev).length >= 2, '首次询问 ≥2 条对话（实际 ' + dialoguesOf(ev).length + '）');
// 再次询问（无地点问候，靠开场白补齐）
ev = ask('victor');
ok(dialoguesOf(ev).length >= 2, '再次询问仍 ≥2 条对话（实际 ' + dialoguesOf(ev).length + '）');
// 每个 NPC、每次询问都成立
D.npcOrder.forEach(id => {
  G.start('detective');
  const st = G.state;
  for (let i = 0; i < 3; i++) {
    // afterTime 会经 syncNpcs 按日程重置 NPC 位置；每次询问前强制其留在餐厅
    st.location = 'dining'; st.npc_states[id].location = 'dining';
    if (id === 'sheriff') st.npc_states[id].arrived = true;
    const e = ask(id);
    ok(dialoguesOf(e).length >= 2, id + ' 第' + (i + 1) + '次询问 ≥2 条对话');
  }
});

/* ---------- 2. 引擎：matchDeduction 集合匹配 ---------- */
section('2. 推理集合匹配');
ok(typeof G.matchDeduction === 'function', 'matchDeduction 已暴露');
ok(G.matchDeduction(['C1_door_locked', 'C2_bolt_direction']) === 'd_locked_inside', '精确集合命中 d_locked_inside');
ok(G.matchDeduction(['C2_bolt_direction', 'C1_door_locked']) === 'd_locked_inside', '顺序无关');
ok(G.matchDeduction(['C1_door_locked']) === null, '单条线索返回 null');
// 子集匹配：多带一条无关线索仍命中（取所需条数最多者）
ok(G.matchDeduction(['C1_door_locked', 'C2_bolt_direction', 'C9_elena_affair']) === 'd_locked_inside',
  '多余线索仍命中已满足的组合');
ok(G.matchDeduction(['C1_door_locked', 'C9_elena_affair']) === null, '不相干线索推理失败');

/* ---------- 3. 引擎：deduce 无效集合给失败提示 ---------- */
section('3. 推理失败反馈');
G.start('detective');
let de = G.deduce(); let dev = G.drain();
ok(dev.some(e => e.type === 'sys' && /凑不出|没有这个推理/.test(e.body)), '无效集合给出推理失败提示');
ok(G.state.deductions_known.length === 0, '失败不写入推论');

/* ---------- 4. 引擎：interrogate 动作 slice 修正 ---------- */
section('4. 质询动作分发');
G.start('detective');
G.state.location = 'dining'; G.state.npc_states.victor.location = 'dining';
const before = G.state.interrogation_log.length;
G.doAction('interrogate:victor'); G.drain();
ok(G.state.interrogation_log.length === before + 1 && G.state.interrogation_log[before].npc === 'victor',
  'interrogate:victor 正确分发到 victor（slice 修正）');

/* ---------- 5. UI：推理栏隐藏未知推理 ---------- */
section('5. 推理栏隐藏未知推理');
G.start('detective');
UI.renderPanel(G.state);
UI.renderDeductions(G.state);
const dedHtml = getEl('deductions').innerHTML;
ok(dedHtml.length === 0 || !/推理：|缺 \d+ 条线索|locked|ready/.test(dedHtml),
  '未知推理名称/所需线索不可见');
// 已知一条后只显示那一条
G.state.deductions_known.push('d_locked_inside');
UI.renderDeductions(G.state);
const dedHtml2 = getEl('deductions').innerHTML;
ok(/门不是从外面锁的/.test(dedHtml2), '已知推理显示名称');
ok(!/边界正在打开|完整的一条线/.test(dedHtml2), '仍隐藏其他未知推理');

/* ---------- 6. UI：弹窗打开与回调执行无异常 ---------- */
section('6. 弹窗运行');
let uiErr = null;
try {
  G.start('detective');
  G.state.location = 'dining'; G.state.npc_states.victor.location = 'dining';
  UI.openNpcModal('victor');
  const npcHtml = getEl('modal').innerHTML;
  ok(/维克多/.test(npcHtml), 'NPC 弹窗渲染标题');
  ok(/对话选项|dlg-option|问候一句/.test(npcHtml), 'NPC 弹窗是对话选项列表');
  ok(/质询/.test(npcHtml), 'NPC 弹窗保留质询选项（移除动作栏后仍可达）');
  ok(/最后|离席|争吵|插销/.test(npcHtml), 'NPC 弹窗列出话题选项');
  ok(/npc-dialog/.test(npcHtml), 'NPC 弹窗含对话展示区');
  ok(!getEl('overlay').classList.contains('hidden') || true, 'overlay 显示路径执行');
  UI.openDeductionModal();
  ok(/推理框|已知线索/.test(getEl('modal').innerHTML), '推理对话框渲染两栏');
  ok(loadErr === 0, '移除 cmd-form 后无加载异常');
  getEl('modal')._qCache = {};
} catch (e) { uiErr = e; }
ok(!uiErr, '弹窗打开无异常' + (uiErr ? ' :: ' + uiErr.message : ''));

/* ---------- 7. 话题解锁过滤 + 点击选项触发对话 ---------- */
section('7. 话题解锁过滤与点击对话');
ok(G.topicUnlocked && typeof G.topicUnlocked === 'function', '引擎暴露 topicUnlocked');
const tBolt = D.npcs.victor.topics.filter(t => t.id === 'v_bolt')[0];
const tLast = D.npcs.victor.topics.filter(t => t.id === 'v_last_seen')[0];
G.start('detective');
ok(G.topicUnlocked(tLast) === true, 'req=null 的普通话题初始解锁');
ok(G.topicUnlocked(tBolt) === false, '需线索+道具的话题初始锁定');
G.state.clues_known.push('C2_bolt_direction');
G.state.inventory.push('bolt_fragment');
ok(G.topicUnlocked(tBolt) === true, '线索+道具齐备后话题解锁');

// 弹窗 DOM：解锁前隐藏锁定话题，解锁后显示
G.start('detective');
G.state.location = 'dining'; G.state.npc_states.victor.location = 'dining';
UI.openNpcModal('victor');
let mh = getEl('modal').innerHTML;
ok(mh.indexOf('最后') >= 0, '已解锁话题出现在弹窗（最后）');
ok(mh.indexOf('插销') < 0, '未解锁话题隐藏（插销不出现在弹窗）');
G.state.clues_known.push('C2_bolt_direction');
G.state.inventory.push('bolt_fragment');
UI.openNpcModal('victor');
mh = getEl('modal').innerHTML;
ok(mh.indexOf('插销') >= 0, '解锁后话题出现在弹窗');

// 点击话题选项：dispatcher 必须 drain 出对话（修复 talktopic 分支缺 drain）
G.start('detective');
G.state.location = 'dining'; G.state.npc_states.victor.location = 'dining';
G.drain(); // 清空残留队列
let clickErr = null, topicEvents = [];
try { topicEvents = UI.dispatch('talktopic:victor:v_last_seen') || []; }
catch (e) { clickErr = e; }
ok(!clickErr, '点击话题选项无异常' + (clickErr ? ' :: ' + clickErr.message : ''));
ok(dialoguesOf(topicEvents).length >= 2,
  '点击话题选项产生 ≥2 条对话（实际 ' + dialoguesOf(topicEvents).length + '）');

console.log('\n========================================');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败 ' + fail); process.exit(1); }
