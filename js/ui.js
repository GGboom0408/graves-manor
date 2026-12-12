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
     'abilities', 'ab-count',
     'deductions', 'ded-count',
     'npcs', 'actions', 'cmd', 'cmd-form', 'overlay', 'modal'].forEach(function (k) {
      el[k] = $(k);
    });
    if (el.overlay) {
      el.overlay.addEventListener('click', function (e) {
        if (e.target === el.overlay) closeModal();
      });
    }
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

    // 线索计数按层显示：核心可解性线索 / 异常层感官线索分开，避免玩家误判推进度
    var tier = D.clueTier || null;
    var uncanny = {};
    if (tier) tier.uncanny.forEach(function (id) { uncanny[id] = true; });
    var coreTotal = tier ? tier.core.length : D.clueOrder.length;
    var coreGot = s.clues_known.filter(function (id) { return !uncanny[id]; }).length;
    var unGot = s.clues_known.filter(function (id) { return uncanny[id]; }).length;
    el['clue-count'].textContent = unGot
      ? coreGot + '/' + coreTotal + ' · 异常 ' + unGot
      : coreGot + '/' + coreTotal;
    el.clues.innerHTML = s.clues_known.length
      ? s.clues_known.map(function (id) {
          var c = D.clues[id];
          return '<li class="clue' + (uncanny[id] ? ' uncanny' : '') + '" title="' + esc(c.text) + '">' +
            esc(c.name) + '</li>';
        }).join('')
      : '<li class="dim">尚未确认任何线索</li>';

    // 能力：只显示已点亮的，未点亮的不泄露存在
    if (el.abilities) {
      var known = s.abilities_known || [];
      el['ab-count'].textContent = known.length ? String(known.length) : '';
      el.abilities.innerHTML = known.length
        ? known.map(function (id) {
            var ab = D.abilities[id];
            return '<li class="ability" title="' + esc(ab.desc) + '"><b>' + esc(ab.name) + '</b></li>';
          }).join('')
        : '<li class="dim">还没有任何异样的知觉</li>';
    }

    var here = GM.core.npcsHere(s);
    el.npcs.innerHTML = '';
    if (!here.length) {
      el.npcs.innerHTML = '<span class="dim">这里只有你</span>';
    } else {
      here.forEach(function (id) {
        var b = document.createElement('button');
        b.className = 'npc-btn';
        b.type = 'button';
        b.textContent = D.npcs[id].name;
        b.addEventListener('click', function () { openNpcModal(id); });
        el.npcs.appendChild(b);
      });
    }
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
      li.innerHTML = '<span class="ded-name">✓ ' + esc(d.name) + '</span>' +
        '<span class="ded-note">' + d.text.map(esc).join(' ') + '</span>';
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

  /* 由 main.js 注入的动作分发器：执行动作 → 渲染叙事 → 刷新面板，返回事件数组 */
  var ACT = null;
  function setDispatcher(fn) { ACT = fn; }
  function dispatch(id) { return ACT ? ACT(id) : []; }

  /* ---------- NPC 对话弹窗 ---------- */
  /* 弹窗内是「对话选项」列表：开场询问 + 各具体话题。点任一选项，把引擎产生的
   * 对话（询问固定两条）追加到上方对话窗；不会剧透未知线索。 */
  function openNpcModal(npcId) {
    var s = GM.game.state;
    if (!s || !D.npcs[npcId]) return;
    var npc = D.npcs[npcId];
    var behavior = (D.npcLocationBehavior && D.npcLocationBehavior[npcId] || {})[s.location];
    var action = behavior ? behavior.action : '站在那里。';

    // 每个话题做成一个对话选项；标签用首个口语关键词，既自然又不剧透答案。
    // 需要线索/道具才能解锁的话题，在解锁前完全隐藏——既不显示也不剧透其存在。
    // 解锁判定复用引擎的 topicUnlocked（与 talkTo 内的校验同源），避免 UI 另起口径。
    var optionHtml = (npc.topics || []).filter(function (t) {
      return GM.game.topicUnlocked ? GM.game.topicUnlocked(t) : true;
    }).map(function (t, i) {
      var label = t.name || (t.keys && t.keys[0]) || ('聊聊 ' + (i + 1));
      return '<button class="dlg-option" data-topic="' + esc(t.id) + '">' + esc(label) + '</button>';
    }).join('');

    openModal(
      '<div class="npc-head">' +
        '<div class="npc-title">' + esc(npc.name) + '</div>' +
        '<div class="npc-action">' + esc(action) + '</div>' +
      '</div>' +
      '<div class="npc-dialog" aria-live="polite"></div>' +
      '<div class="npc-options">' +
        '<button class="dlg-option greet" data-act="ask">问候一句</button>' +
        '<button class="dlg-option probe" data-act="intr">质询 · 施压追问</button>' +
        optionHtml +
      '</div>' +
      '<div class="npc-foot"><button class="dlg-close" data-act="close">结束对话</button></div>'
    );

    function appendLines(events) {
      var box = el.modal.querySelector('.npc-dialog');
      if (!box) return;
      (events || []).forEach(function (e) {
        if (e.type === 'player') return;
        var line = document.createElement('div');
        line.className = 'dlg-line ' + (e.type || 'narr');
        var html = '';
        if (e.type === 'dialogue' && e.who) html += '<span class="who">' + esc(e.who) + '</span>';
        html += '<p>' + (e.type === 'check' ? (e.body || '') : esc(e.body || '')) + '</p>';
        line.innerHTML = html;
        box.appendChild(line);
      });
      box.scrollTop = box.scrollHeight;
    }

    // 问候：询问会固定产生两条对话；话题：按话题定向询问。
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-act]'), function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-act');
        if (a === 'close') { closeModal(); return; }
        if (a === 'ask') appendLines(dispatch('talk:' + npcId));
        else if (a === 'intr') appendLines(dispatch('interrogate:' + npcId));
      });
    });
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-topic]'), function (b) {
      b.addEventListener('click', function () {
        appendLines(dispatch('talktopic:' + npcId + ':' + b.getAttribute('data-topic')));
      });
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
          return '<div class="ded-clue" draggable="true" data-cid="' + esc(c.id) + '" title="' + esc(c.text) + '">' +
            esc(c.name) + '</div>';
        }).join('')
      : '<div class="dim">还没有已知线索</div>';

    openModal(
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
        chip.innerHTML = esc(D.clues[cid].name) + '<span class="x" title="移除">×</span>';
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
        dispatch('deduce:' + did);
        result.innerHTML = '<div class="ded-ok"><b>推理成立 · ' + esc(d.name) + '</b>' +
          d.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>';
      } else {
        dispatch('deduce:');
        result.innerHTML = '<div class="ded-fail">推理失败。这些线索之间看不出合理的联系，再换一种组合试试。</div>';
      }
      selected = [];
      refreshBox();
    });
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-act="close"]'), function (b) {
      b.addEventListener('click', function () { closeModal(); });
    });
  }

  GM.ui = {
    init: init, render: render, renderHud: renderHud,
    renderPanel: renderPanel, renderDeductions: renderDeductions, renderActions: renderActions,
    openModal: openModal, closeModal: closeModal,
    openNpcModal: openNpcModal, openDeductionModal: openDeductionModal,
    setDispatcher: setDispatcher, dispatch: dispatch,
    el: el, esc: esc
  };
})(typeof window !== 'undefined' ? window : globalThis);
