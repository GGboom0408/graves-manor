/* 启动 · 动作分发 · 结算
 * 界面入口统一走主菜单（js/ui/menu.js 的 UI.openMainMenu）：
 * home → new → chars → 选身份 → begin(id)。
 */
(function (root) {
  'use strict';
  var GM = root.GM;
  var D = GM.DATA, UI = GM.ui, GAME = GM.game;

  /* 真正开局：清空叙事流后把 start 事件渲染进去 */
  function begin(id) {
    var events = GAME.start(id);
    if (UI.el.narrative) UI.el.narrative.innerHTML = '';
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
    if (id === 'restart') { UI.closeModal(); UI.openMainMenu('ingame'); return; }
    if (id === 'open_deduction') { UI.openDeductionModal(); return; }
    // 弹窗内的动作（talk: / interrogate: / talktopic: / mark: / deduce:）统一交给引擎派发：
    // doAction 内部会 drain 并返回事件数组，调用后不要再 drain，否则取到的是空队列。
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
    if (again) again.addEventListener('click', function () {
      UI.closeModal();
      UI.openMainMenu('home', 'chars');
    });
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
    UI.openMainMenu('home');
  });

  GM.main = {
    submit: submit,
    refresh: refresh,
    begin: begin,
    // 兼容旧调用：从任何地方想重选身份，都回主菜单的身份页
    chooseCharacter: function () { UI.openMainMenu('home', 'chars'); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
