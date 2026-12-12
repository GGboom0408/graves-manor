/* 渲染层 · 动作区与推理栏 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;
  var UI = GM.ui;
  var el = UI.el;

  function renderActions(list, handler) {
    el.actions.innerHTML = '';
    (list || []).forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'btn ' + (a.kind || '');
      b.textContent = a.label;
      if (a.disabled) {
        b.disabled = true;
        if (a.hint) b.title = a.hint;
      }
      b.addEventListener('click', function () { handler(a.id); });
      el.actions.appendChild(b);
    });
  }

  /* 推理栏：只展示已知推理；未知推理（名称、所需线索、数量）一律不可见 */
  function renderDeductions(s) {
    if (!el.deductions) return;
    var known = s.deductions_known || [];
    el['ded-count'].textContent = known.length + '/' + D.deductionOrder.length;
    el.deductions.innerHTML = '';
    if (!known.length) {
      el.deductions.innerHTML = '<li class="dim">还没有形成任何推论</li>';
      return;
    }
    known.forEach(function (id) {
      var d = D.deductions[id];
      if (!d) return;
      var li = document.createElement('li');
      li.className = 'deduction known';
      li.innerHTML = '<span class="ded-name">✓ ' + UI.esc(d.name) + '</span>' +
        '<span class="ded-note">' + d.text.map(UI.esc).join(' ') + '</span>';
      el.deductions.appendChild(li);
    });
  }

  /* ---------- 推理对话框 ---------- */
  /* 左：已知线索（可拖入/点击加入）；右：推理框。拖入≥2条线索后点「推理」，
   * 引擎按线索集合匹配一条合理推论；不相干则显示推理失败。 */
  function openDeductionModal() {
    var s = GM.game.state;
    if (!s) return;
    var clues = (s.clues_known || []).map(function (id) { return D.clues[id]; }).filter(Boolean);
    var leftHtml = clues.length
      ? clues.map(function (c) {
          return '<div class="ded-clue" draggable="true" data-cid="' + UI.esc(c.id) + '" title="' + UI.esc(c.text) + '">' +
            UI.esc(c.name) + '</div>';
        }).join('')
      : '<div class="dim">还没有已知线索</div>';

    UI.openModal(
      '<h1>推理</h1>' +
      '<div class="tag">把两条或以上的线索拖进右侧推理框</div>' +
      '<div class="ded-work">' +
        '<div class="ded-col"><h4>已知线索</h4><div class="ded-clues">' + leftHtml + '</div></div>' +
        '<div class="ded-col"><h4>推理框</h4><div class="ded-box" id="ded-box"><span class="ded-placeholder">把线索拖到这里</span></div></div>' +
      '</div>' +
      '<div class="ded-result" id="ded-result"></div>' +
      '<div class="npc-foot">' +
        '<button class="dlg-act" id="ded-run" disabled>推理</button>' +
        '<button class="dlg-close" data-act="close">关闭</button>' +
      '</div>'
    );

    var box = el.modal.querySelector('#ded-box');
    var result = el.modal.querySelector('#ded-result');
    var runBtn = el.modal.querySelector('#ded-run');
    var selected = [];

    function refreshBox() {
      box.innerHTML = '';
      if (!selected.length) {
        box.innerHTML = '<span class="ded-placeholder">把线索拖到这里</span>';
        runBtn.disabled = true;
        return;
      }
      selected.forEach(function (cid) {
        var chip = document.createElement('div');
        chip.className = 'ded-chip';
        chip.innerHTML = UI.esc(D.clues[cid].name) + '<span class="x" title="移除">×</span>';
        chip.setAttribute('data-cid', cid);
        chip.addEventListener('click', function () {
          selected = selected.filter(function (x) { return x !== cid; });
          refreshBox();
        });
        box.appendChild(chip);
      });
      runBtn.disabled = selected.length < 2;
    }

    function addClue(cid) {
      if (!cid || !D.clues[cid] || selected.indexOf(cid) >= 0) return;
      selected.push(cid);
      result.innerHTML = '';
      refreshBox();
    }

    Array.prototype.forEach.call(el.modal.querySelectorAll('.ded-clue'), function (c) {
      var cid = c.getAttribute('data-cid');
      c.addEventListener('click', function () { addClue(cid); });
      c.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', cid);
        e.dataTransfer.effectAllowed = 'copy';
      });
    });
    box.addEventListener('dragover', function (e) {
      e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
      if (box.classList) box.classList.add('over');
    });
    box.addEventListener('dragleave', function () {
      if (box.classList) box.classList.remove('over');
    });
    box.addEventListener('drop', function (e) {
      e.preventDefault();
      if (box.classList) box.classList.remove('over');
      addClue(e.dataTransfer.getData('text/plain'));
    });

    runBtn.addEventListener('click', function () {
      if (selected.length < 2) return;
      var did = GM.game.matchDeduction(selected);
      if (did) {
        var d = D.deductions[did];
        UI.dispatch('deduce:' + did);
        result.innerHTML = '<div class="ded-ok"><b>推理成立 · ' + UI.esc(d.name) + '</b>' +
          d.text.map(function (t) { return '<p>' + UI.esc(t) + '</p>'; }).join('') + '</div>';
      } else {
        UI.dispatch('deduce:');
        result.innerHTML = '<div class="ded-fail">推理失败。这些线索之间看不出合理的联系，再换一种组合试试。</div>';
      }
      selected = [];
      refreshBox();
    });
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-act="close"]'), function (b) {
      b.addEventListener('click', function () { UI.closeModal(); });
    });
  }

  UI.renderActions = renderActions;
  UI.renderDeductions = renderDeductions;
  UI.openDeductionModal = openDeductionModal;
})(typeof window !== 'undefined' ? window : globalThis);
