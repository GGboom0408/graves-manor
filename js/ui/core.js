/* 渲染层 · 核心：DOM 引用、弹窗外壳、动作分发、叙事流渲染
 * 拆分说明：GM.ui 由本文件建立，hud / actions / deductions / npc / codex / menu 各自向它挂函数。
 * 加载顺序：本文件必须最先加载。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;

  var el = {};
  function $(id) { return document.getElementById(id); }

  var IDS = [
    'narrative', 'hud-clock', 'hud-loc', 'hud-phen', 'hud-san',
    'pc', 'inventory', 'inv-count', 'clues', 'clue-count',
    'abilities', 'ab-count',
    'deductions', 'ded-count',
    'npcs', 'actions', 'overlay', 'modal',
    'menu-btn', 'codex-btn'
  ];

  function init() {
    IDS.forEach(function (k) { el[k] = $(k); });
    if (el.overlay) {
      el.overlay.addEventListener('click', function (e) {
        if (e.target === el.overlay) closeModal();
      });
    }
    // 叙事流里的高亮线索词：事件委托，避免每次渲染重复绑定
    if (el.narrative) {
      el.narrative.addEventListener('click', function (e) {
        var id = clueOf(e);
        if (!id) return;
        dispatch('mark:' + id);
      });
    }
    if (el['menu-btn']) {
      el['menu-btn'].addEventListener('click', function () {
        if (GM.ui.openMainMenu) GM.ui.openMainMenu('ingame');
      });
    }
    if (el['codex-btn']) {
      el['codex-btn'].addEventListener('click', function () {
        if (GM.ui.openCodex) GM.ui.openCodex();
      });
    }
  }

  /* 从点击目标向上找 data-clue（不依赖 Element.closest，桩环境同样可用） */
  function clueOf(e) {
    var n = e && e.target;
    var guard = 0;
    while (n && guard++ < 8) {
      if (n.getAttribute) {
        var v = n.getAttribute('data-clue');
        if (v) return v;
      }
      n = n.parentNode;
    }
    return null;
  }

  var TYPE_CLASS = {
    narr: 'narr', sys: 'sys', player: 'player', dialogue: 'dialogue',
    check: 'check', danger: 'danger', end: 'end'
  };

  function esc(s) {
    return String(s).replace(/[&<>]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c];
    });
  }

  /* 把台词里命中的线索词包成可点的高亮块。
   * marks: [{ w: '压痕', clue: 'C4_boxes_moved' }]，只对命中词生效，未命中的词不出现。
   * 已经记下的线索加 got 类：视觉上标为"已记录"，再点只会得到一句提示，
   * 让玩家一眼看出哪些词还没点过。 */
  function markKnown(clueId) {
    var st = GM.game && GM.game.state;
    if (!st || !GM.core || !GM.core.hasClue) return false;
    return !!GM.core.hasClue(st, clueId);
  }

  function markedHtml(text, marks) {
    var t = String(text == null ? '' : text);
    if (!marks || !marks.length) return esc(t);
    var list = marks.filter(function (m) { return m && m.w && m.clue; })
      .sort(function (a, b) { return b.w.length - a.w.length; });
    if (!list.length) return esc(t);
    var out = '', pos = 0;
    while (pos < t.length) {
      var hit = null;
      for (var i = 0; i < list.length; i++) {
        if (t.substr(pos, list[i].w.length) === list[i].w) { hit = list[i]; break; }
      }
      if (hit) {
        var known = markKnown(hit.clue);
        out += '<mark class="mark-clue' + (known ? ' got' : '') + '" data-clue="' + esc(hit.clue) +
          '" title="' + (known ? '已记下这条线索' : '点一下记下这条线索') + '">' +
          esc(hit.w) + '</mark>';
        pos += hit.w.length;
      } else {
        out += esc(t.charAt(pos));
        pos += 1;
      }
    }
    return out;
  }

  function render(events) {
    if (!events || !events.length) return;
    var frag = document.createDocumentFragment();
    events.forEach(function (e) {
      var div = document.createElement('div');
      div.className = 'entry ' + (TYPE_CLASS[e.type] || 'narr');
      var html = '';
      if (e.who) html += '<span class="who">' + esc(e.who) + '</span>';
      var body = e.body || '';
      if (e.type === 'check') html += '<p class="body">' + body + '</p>';
      else html += '<p class="body">' + markedHtml(body, e.marks) + '</p>';
      div.innerHTML = html;
      frag.appendChild(div);
    });
    el.narrative.appendChild(frag);
    el.narrative.scrollTop = el.narrative.scrollHeight;
  }

  function openModal(html) {
    el.modal.innerHTML = html;
    el.overlay.classList.remove('hidden');
  }
  function closeModal() {
    el.overlay.classList.add('hidden');
    el.modal.innerHTML = '';
  }

  /* 由 main.js 注入的动作分发器：执行动作 → 渲染叙事 → 刷新面板，返回事件数组 */
  var ACT = null;
  function setDispatcher(fn) { ACT = fn; }
  function dispatch(id) { return ACT ? ACT(id) : []; }

  GM.ui = {
    init: init, render: render, esc: esc, markedHtml: markedHtml, clueOf: clueOf,
    markKnown: markKnown,
    openModal: openModal, closeModal: closeModal,
    setDispatcher: setDispatcher, dispatch: dispatch,
    el: el
  };
})(typeof window !== 'undefined' ? window : globalThis);
