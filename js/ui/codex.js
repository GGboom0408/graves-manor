/* 渲染层 · 百科
 * 目录分组 → 词条详情 → 相关词条跳转。词条正文只解释世界观与机制，不剧透凶手与结局。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;
  var UI = GM.ui;
  var el = UI.el;

  function groups() { return D.codexGroups || []; }
  function entry(id) { return (D.codex || {})[id] || null; }

  /* 目录：按 codexGroups 分组列出名称与一句话标签 */
  function listHtml(activeGroup) {
    var gs = groups().filter(function (g) { return !activeGroup || g.id === activeGroup; });
    return gs.map(function (g) {
      var items = g.ids.map(function (id) {
        var e = entry(id);
        if (!e) return '';
        return '<button class="codex-item" data-codex="' + UI.esc(id) + '">' +
          '<span class="ci-name">' + UI.esc(e.name) + '</span>' +
          '<span class="ci-tag">' + UI.esc(e.tag || '') + '</span>' +
          '</button>';
      }).join('');
      return '<div class="codex-group"><h4>' + UI.esc(g.label) + '</h4>' + items + '</div>';
    }).join('');
  }

  function openCodex(activeGroup, entryId) {
    UI.openModal(
      '<div class="codex-head">' +
        '<h1>百科</h1>' +
        '<div class="tag">人物 · 地点 · 物件 · 术语 · 事件 · 能力</div>' +
      '</div>' +
      '<div class="codex-work">' +
        '<div class="codex-list">' +
          '<div class="codex-tabs">' +
            '<button class="codex-tab' + (!activeGroup ? ' on' : '') + '" data-group="">全部</button>' +
            groups().map(function (g) {
              return '<button class="codex-tab' + (activeGroup === g.id ? ' on' : '') + '" data-group="' + UI.esc(g.id) + '">' +
                UI.esc(g.label) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="codex-items">' + listHtml(activeGroup) + '</div>' +
        '</div>' +
        '<div class="codex-body" id="codex-body">' + (entryId ? bodyHtml(entryId) : emptyHtml()) + '</div>' +
      '</div>' +
      '<div class="npc-foot"><button class="dlg-close" data-act="close">关闭</button></div>'
    );

    Array.prototype.forEach.call(el.modal.querySelectorAll('.codex-tab'), function (b) {
      b.addEventListener('click', function () {
        openCodex(b.getAttribute('data-group') || '', null);
      });
    });
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-codex]'), function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-codex');
        var body = el.modal.querySelector('#codex-body');
        if (body) body.innerHTML = bodyHtml(id);
        Array.prototype.forEach.call(el.modal.querySelectorAll('.codex-items [data-codex]'), function (x) {
          x.className = x.getAttribute('data-codex') === id ? 'codex-item on' : 'codex-item';
        });
        bindSee();
      });
    });
    bindSee();
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-act="close"]'), function (b) {
      b.addEventListener('click', function () { UI.closeModal(); });
    });
    if (entryId) {
      Array.prototype.forEach.call(el.modal.querySelectorAll('.codex-items [data-codex]'), function (x) {
        if (x.getAttribute('data-codex') === entryId) x.className = 'codex-item on';
      });
    }
  }

  /* 详情内的「相关词条」按钮：就地换内容，不重开弹窗 */
  function bindSee() {
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-see]'), function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-see');
        var body = el.modal.querySelector('#codex-body');
        if (body) body.innerHTML = bodyHtml(id);
        bindSee();
      });
    });
  }

  function emptyHtml() {
    return '<div class="codex-empty">从左侧选一个词条。<br><span class="dim">这里只解释你听过的说法，不告诉你谁是凶手。</span></div>';
  }

  function bodyHtml(id) {
    var e = entry(id);
    if (!e) return emptyHtml();
    var see = (e.see || []).filter(function (x) { return entry(x); }).map(function (x) {
      return '<button class="codex-see" data-see="' + UI.esc(x) + '">' + UI.esc(entry(x).name) + '</button>';
    }).join('');
    return '<div class="codex-entry">' +
      '<div class="ce-tag">' + UI.esc(e.tag || '') + '</div>' +
      '<h2>' + UI.esc(e.name) + '</h2>' +
      (e.text || []).map(function (t) { return '<p>' + UI.esc(t) + '</p>'; }).join('') +
      (see ? '<div class="ce-see"><span>相关</span>' + see + '</div>' : '') +
      '</div>';
  }

  /* 从其它界面（NPC 对话窗、主菜单）直接打开某条词条 */
  function openCodexEntry(id) {
    var g = null;
    groups().forEach(function (grp) { if (grp.ids.indexOf(id) >= 0) g = grp.id; });
    openCodex(g, id);
  }

  UI.openCodex = openCodex;
  UI.openCodexEntry = openCodexEntry;
})(typeof window !== 'undefined' ? window : globalThis);
