/* 渲染层 · HUD 与侧栏面板：时间/位置/现象/理智、调查员、物品、线索、能力 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;
  var UI = GM.ui;
  var el = UI.el;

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
      '<div class="pc-name">' + UI.esc(pc.name) + '</div>' +
      '<div class="pc-meta">' + UI.esc(pc.background) + '</div>' +
      '<div class="pc-skills">' + skills + '</div>';

    el['inv-count'].textContent = s.inventory.length ? s.inventory.length : '';
    el.inventory.innerHTML = s.inventory.length
      ? s.inventory.map(function (id) {
          var it = D.items[id];
          return '<li title="' + UI.esc(it.desc) + '">' + UI.esc(it.name) + '</li>';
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
          return '<li class="clue' + (uncanny[id] ? ' uncanny' : '') + '" title="' + UI.esc(c.text) + '">' +
            UI.esc(c.name) + '</li>';
        }).join('')
      : '<li class="dim">尚未确认任何线索</li>';

    // 能力：只显示已点亮的，未点亮的不泄露存在
    if (el.abilities) {
      var known = s.abilities_known || [];
      el['ab-count'].textContent = known.length ? String(known.length) : '';
      el.abilities.innerHTML = known.length
        ? known.map(function (id) {
            var ab = D.abilities[id];
            return '<li class="ability" title="' + UI.esc(ab.desc) + '"><b>' + UI.esc(ab.name) + '</b></li>';
          }).join('')
        : '<li class="dim">还没有任何异样的知觉</li>';
    }

    renderNpcsBar(s);
  }

  /* 在场人物横排按钮：点击直接打开该 NPC 的对话窗 */
  function renderNpcsBar(s) {
    var here = GM.core.npcsHere(s);
    el.npcs.innerHTML = '';
    if (!here.length) {
      el.npcs.innerHTML = '<span class="dim">这里只有你</span>';
      return;
    }
    here.forEach(function (id) {
      var b = document.createElement('button');
      b.className = 'npc-btn';
      b.type = 'button';
      b.textContent = D.npcs[id].name;
      b.addEventListener('click', function () { UI.openNpcModal(id); });
      el.npcs.appendChild(b);
    });
  }

  UI.renderHud = renderHud;
  UI.renderPanel = renderPanel;
  UI.renderNpcsBar = renderNpcsBar;
})(typeof window !== 'undefined' ? window : globalThis);
