/* 模拟浏览器：按 index.html 的 <script> 顺序加载，验证无抛错且关键入口可用 */
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync('index.html', 'utf8');
const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

// 极简 DOM 桩
function makeEl(id) {
  const el = {
    id, value: '', innerHTML: '', textContent: '', scrollTop: 0, scrollHeight: 0,
    className: '', style: {},
    children: [], dataset: {},
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    setAttribute() {}, getAttribute() { return null; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    focus() {}, remove() {}
  };
  return el;
}
const store = {};
const doc = {
  readyState: 'complete',
  getElementById(id) { return store[id] || (store[id] = makeEl(id)); },
  createElement(tag) { return makeEl('_' + tag); },
  createDocumentFragment() { return makeEl('_frag'); },
  createTextNode(t) { return { textContent: t }; },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  addEventListener(ev, fn) { (doc._l = doc._l || {})[ev] = fn; },
  body: makeEl('body'),
  documentElement: makeEl('html')
};

const ctx = {
  console, Math, Date, JSON, setTimeout, clearTimeout, parseInt, parseFloat, isNaN,
  document: doc,
  location: { href: 'file:///index.html' },
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
ctx.window.document = doc;
vm.createContext(ctx);

let failed = 0;
srcs.forEach(src => {
  const code = fs.readFileSync(src, 'utf8');
  try {
    vm.runInContext(code, ctx, { filename: src });
  } catch (e) {
    failed++;
    console.log('✗ 加载失败 ' + src + ' :: ' + e.message);
  }
});
console.log('脚本数 ' + srcs.length + '，加载失败 ' + failed);

const GM = ctx.GM;
console.log('GM 命名空间键: ' + Object.keys(GM || {}).join(', '));
if (!GM || !GM.game || !GM.ui || !GM.main) { console.log('✗ 入口缺失'); process.exit(1); }

// 触发 DOMContentLoaded，走真实启动路径
try {
  if (doc._l && doc._l.DOMContentLoaded) doc._l.DOMContentLoaded();
  console.log('✓ DOMContentLoaded 执行无异常');
} catch (e) {
  console.log('✗ DOMContentLoaded 抛错: ' + e.message);
  failed++;
}

// 用真实入口开局
try {
  GM.main.begin('detective');
  const s = GM.game.state;
  console.log('✓ begin() 开局：位置 ' + s.location + '，时间 ' + s.time.current + '，理智 ' + s.san);
} catch (e) {
  console.log('✗ begin() 抛错: ' + e.message);
  failed++;
}

// 走一条真实交互：输入命令
try {
  GM.main.submit('去门厅');
  console.log('✓ submit("去门厅") 后位置 ' + GM.game.state.location);
} catch (e) {
  console.log('✗ submit 抛错: ' + e.message);
  failed++;
}

process.exit(failed ? 1 : 0);
