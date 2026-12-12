/* UI 渲染层 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;

  var el = {};
  function $(id) { return document.getElementById(id); }

  function init() {
    ['narrative', 'hud-clock', 'hud-loc', 'hud-phen', 'hud-san',
     'pc', 'inventory', 'inv-count', 'clues', 'clue-count',
     'deductions', 'ded-count',
     'npcs', 'actions', 'cmd', 'cmd-form', 'overlay', 'modal'].forEach(function (k) {
      el[k] = $(k);
    });
  }

  var TYPE_CLASS = {
    narr: 'narr', sys: 'sys', player: 'player', dialogue: 'dialogue',
    check: 'check', danger: 'danger', end: 'end'
  };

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
      else html += '<p class="body">' + esc(body) + '</p>';
      div.innerHTML = html;
      frag.appendChild(div);
    });
    el.narrative.appendChild(frag);
    el.narrative.scrollTop = el.narrative.scrollHeight;
  }

  function esc(s) {
    return String(s).replace(/[&<>]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c];
    });
  }

  function renderHud(s) {
    el['hud-clock'].textContent = s.time.current;
    el['hud-loc'].textContent = D.rooms[s.location].name;
    el['hud-phen'].textContent = s.phenomenon_level;
    el['hud-san'].textContent = s.san;
  }

  function renderPanel(s) {
    var pc = s.pc;
    var skills = D.skillOrder.map(function (k) {
      var v = pc.skills[k];
      var cls = pc.advantage.indexOf(k) >= 0 ? 'hi' : (pc.weakness === k ? 'lo' : '');
      return '<span class="' + cls + '">' + k + ' ' + v + '</span>';
    }).join(' · ');
    el.pc.innerHTML =
      '<div class="pc-name">' + esc(pc.name) + '</div>' +
      '<div class="pc-meta">' + esc(pc.background) + '</div>' +
      '<div class="pc-skills">' + skills + '</div>';

    el['inv-count'].textContent = s.inventory.length ? s.inventory.length : '';
    el.inventory.innerHTML = s.inventory.length
      ? s.inventory.map(function (id) {
          return '<li title="' + esc(D.items[id].desc) + '">' + esc(D.items[id].name) + '</li>';
        }).join('')
      : '<li class="dim">空</li>';

    el['clue-count'].textContent = s.clues_known.length + '/' + D.clueOrder.length;
    el.clues.innerHTML = s.clues_known.length
      ? s.clues_known.map(function (id) {
          return '<li class="clue" title="' + esc(D.clues[id].text) + '">' + esc(D.clues[id].name) + '</li>';
        }).join('')
      : '<li class="dim">尚未确认任何线索</li>';

    var here = GM.core.npcsHere(s);
    el.npcs.innerHTML = here.length
      ? here.map(function (id) {
          return '<li class="npc">' + esc(D.npcs[id].name) + '</li>';
        }).join('')
      : '<li class="dim">这里只有你</li>';
  }

  function renderDeductions(s, handler) {
    if (!el.deductions) return;
    el['ded-count'].textContent = (s.deductions_known || []).length + '/' + D.deductionOrder.length;
    el.deductions.innerHTML = '';
    D.deductionOrder.forEach(function (id) {
      var d = D.deductions[id];
      var known = (s.deductions_known || []).indexOf(id) >= 0;
      var missing = d.requires.filter(function (cid) { return s.clues_known.indexOf(cid) < 0; });
      var li = document.createElement('li');
      li.className = 'deduction' + (known ? ' known' : (missing.length ? ' locked' : ' ready'));
      if (known) {
        li.innerHTML = '<span class="ded-name">✓ ' + esc(d.name) + '</span>' +
          '<span class="ded-note">' + d.text.map(esc).join(' ') + '</span>';
      } else {
        var btn = document.createElement('button');
        btn.className = 'ded-btn';
        btn.textContent = missing.length
          ? d.name + '（缺 ' + missing.length + ' 条线索）'
          : '推理：' + d.name;
        btn.disabled = missing.length > 0;
        if (missing.length) {
          btn.title = '还缺：' + missing.map(function (cid) { return D.clues[cid].name; }).join('、');
        } else {
          btn.addEventListener('click', function () { handler('deduce:' + id); });
        }
        li.appendChild(btn);
      }
      el.deductions.appendChild(li);
    });
  }

  function renderActions(list, handler) {
    el.actions.innerHTML = '';
    list.forEach(function (a) {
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

  function openModal(html) {
    el.modal.innerHTML = html;
    el.overlay.classList.remove('hidden');
  }
  function closeModal() {
    el.overlay.classList.add('hidden');
    el.modal.innerHTML = '';
  }

  GM.ui = {
    init: init, render: render, renderHud: renderHud,
    renderPanel: renderPanel, renderDeductions: renderDeductions, renderActions: renderActions,
    openModal: openModal, closeModal: closeModal,
    el: el, esc: esc
  };
})(typeof window !== 'undefined' ? window : globalThis);
