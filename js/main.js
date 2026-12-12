/* 启动与角色选择 */
(function (root) {
  'use strict';
  var GM = root.GM;
  var D = GM.DATA, UI = GM.ui, GAME = GM.game;

  function skillLine(ch) {
    return D.skillOrder.map(function (k) {
      var v = ch.skills[k];
      var cls = ch.advantage.indexOf(k) >= 0 ? 'hi' : (ch.weakness === k ? 'lo' : '');
      return '<span class="' + cls + '">' + k + ' ' + v + '</span>';
    }).join(' · ');
  }

  function chooseCharacter() {
    var picks = ['detective', 'reporter', 'folklorist'].map(function (id, i) {
      var c = D.characters[id];
      return '<button class="pick" data-id="' + id + '">' +
        '<div class="n">' + (i + 1) + ' · ' + UI.esc(c.name) + '</div>' +
        '<div class="d">' + UI.esc(c.background) + '</div>' +
        '<div class="s">' + skillLine(c) + '</div>' +
        '<div class="s">优势 ' + c.advantage.join('、') + '　弱点 ' + c.weakness + '</div>' +
        '</button>';
    }).join('');

    UI.openModal(
      '<h1>格雷夫斯公馆的密室</h1>' +
      '<div class="tag">THE SEALED ROOM OF GRAVES MANOR · 1926</div>' +
      '<p>1926 年冬，北部湖区。暴风雪把断头公路封了。格雷夫斯公馆里，晚宴进行到一半，主人离席回书房，四十分钟后，你们撞开了那扇从里面插上的门。</p>' +
      '<p style="color:#8d8272;font-size:13px">这是一个本格密室 × 克苏鲁的故事。没有胜利，只有四档结局。选择一个身份，开始调查。</p>' +
      '<div class="picks">' + picks + '</div>'
    );

    Array.prototype.forEach.call(UI.el.modal.querySelectorAll('.pick'), function (b) {
      b.addEventListener('click', function () {
        UI.closeModal();
        begin(b.getAttribute('data-id'));
      });
    });
  }

  function begin(id) {
    var events = GAME.start(id);
    UI.el.narrative.innerHTML = '';
    UI.render(events);
    refresh();
  }

  function refresh() {
    var s = GAME.state;
    if (!s) return;
    UI.renderHud(s);
    UI.renderPanel(s);
    UI.renderDeductions(s);
    UI.renderActions(GAME.actions(), act);
  }

  function act(id) {
    if (id === 'restart') { UI.closeModal(); chooseCharacter(); return; }
    if (id === 'open_deduction') { UI.openDeductionModal(); return; }
    // NPC 弹窗内指定话题询问：talktopic:<npcId>:<topicId>
    if (id.indexOf('talktopic:') === 0) {
      var p = id.split(':');
      var eventsT = GAME.talkTo(p[1], p[2]);
      UI.render(eventsT);
      refresh();
      return eventsT;
    }
    var events = GAME.doAction(id);
    UI.render(events);
    refresh();
    if (GAME.state && GAME.state.ended) showEnd();
    return events;
  }

  function showEnd() {
    var s = GAME.state;
    var e = D.endings[s.ending];
    if (!e) return;
    UI.openModal(
      '<h1>' + UI.esc(e.name) + '</h1>' +
      '<div class="tag">ENDING</div>' +
      e.text.filter(Boolean).map(function (l) {
        return '<p>' + UI.esc(l) + '</p>';
      }).join('') +
      '<p style="color:#6b6355;font-size:12px;text-align:center;margin-top:18px">' +
      '用时 ' + s.time.elapsed_minutes + ' 分钟 · 现象 ' + s.phenomenon_level +
      ' · 线索 ' + s.clues_known.length + '/' + D.clueOrder.length +
      ' · 理智 ' + s.san + '</p>' +
      '<div class="row"><button class="pick" style="text-align:center;flex:1" id="again">再来一局</button></div>'
    );
    var again = document.getElementById('again');
    if (again) again.addEventListener('click', function () { UI.closeModal(); chooseCharacter(); });
  }

  function submit(raw) {
    var s = GAME.state;
    if (!s) return;
    if (s.ended) { showEnd(); return; }
    var events = GAME.parseCommand(raw);
    UI.render(events);
    refresh();
    if (GAME.state.ended) showEnd();
  }

  document.addEventListener('DOMContentLoaded', function () {
    UI.init();
    UI.setDispatcher(act);
    var dedOpen = document.getElementById('ded-open');
    if (dedOpen) dedOpen.addEventListener('click', function () { UI.openDeductionModal(); });
    UI.el['cmd-form'].addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = UI.el.cmd.value;
      UI.el.cmd.value = '';
      submit(v);
    });
    chooseCharacter();
  });

  GM.main = { submit: submit, refresh: refresh, begin: begin, chooseCharacter: chooseCharacter };
})(typeof window !== 'undefined' ? window : globalThis);
