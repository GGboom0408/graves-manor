/* 渲染层 · NPC 对话窗
 * 弹窗内是「对话选项」列表：问候 / 质询 / 各具体话题。
 * 台词里命中的线索词渲染为可点高亮块（<mark data-clue>），点一下即记下该线索；
 * 对话全程不推进游戏内时间（引擎侧 talkTo / interrogate 都不调用 afterTime）。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;
  var UI = GM.ui;
  var el = UI.el;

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
      return '<button class="dlg-option" data-topic="' + UI.esc(t.id) + '">' + UI.esc(label) + '</button>';
    }).join('');

    UI.openModal(
      '<div class="npc-head">' +
        '<div class="npc-title">' + UI.esc(npc.name) + '</div>' +
        '<div class="npc-action">' + UI.esc(action) + '</div>' +
        '<button class="npc-codex" data-act="codex" data-codex="' + UI.esc(npcId) + '" title="查看该人物词条">百科</button>' +
      '</div>' +
      '<div class="npc-dialog" aria-live="polite"></div>' +
      '<div class="npc-options">' +
        '<button class="dlg-option greet" data-act="ask">问候一句</button>' +
        '<button class="dlg-option probe" data-act="intr">质询 · 施压追问</button>' +
        optionHtml +
      '</div>' +
      '<div class="npc-foot"><button class="dlg-close" data-act="close">结束对话</button></div>'
    );

    var box = el.modal.querySelector('.npc-dialog');

    function appendLines(events) {
      if (!box) return;
      (events || []).forEach(function (e) {
        if (e.type === 'player') return;
        var line = document.createElement('div');
        line.className = 'dlg-line ' + (e.type || 'narr');
        var html = '';
        if (e.type === 'dialogue' && e.who) html += '<span class="who">' + UI.esc(e.who) + '</span>';
        html += '<p>' + (e.type === 'check' ? (e.body || '') : UI.markedHtml(e.body || '', e.marks)) + '</p>';
        line.innerHTML = html;
        box.appendChild(line);
      });
      box.scrollTop = box.scrollHeight;
    }

    // 对话窗内点高亮词：委托给 dispatcher 的 mark: 分支，与叙事流同一入口
    if (box) {
      box.addEventListener('click', function (e) {
        var cid = UI.clueOf(e);
        if (!cid) return;
        // 已记下的词不再处理，避免刷出一串「已记下」提示
        if (UI.markKnown && UI.markKnown(cid)) return;
        appendLines(UI.dispatch('mark:' + cid));
        // 把这次点过的词就地标成「已记录」，不用等整段重绘
        var n = e.target, g = 0;
        while (n && g++ < 8) {
          if (n.getAttribute && n.getAttribute('data-clue') === cid) {
            if (n.classList) n.classList.add('got');
            break;
          }
          n = n.parentNode;
        }
      });
    }

    // 问候：询问会固定产生两条对话；话题：按话题定向询问。
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-act]'), function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-act');
        if (a === 'close') { UI.closeModal(); return; }
        if (a === 'codex') {
          var cid = b.getAttribute('data-codex');
          UI.closeModal();
          if (UI.openCodexEntry) UI.openCodexEntry(cid);
          return;
        }
        if (a === 'ask') appendLines(UI.dispatch('talk:' + npcId));
        else if (a === 'intr') appendLines(UI.dispatch('interrogate:' + npcId));
      });
    });
    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-topic]'), function (b) {
      b.addEventListener('click', function () {
        appendLines(UI.dispatch('talktopic:' + npcId + ':' + b.getAttribute('data-topic')));
      });
    });
  }

  UI.openNpcModal = openNpcModal;
})(typeof window !== 'undefined' ? window : globalThis);
