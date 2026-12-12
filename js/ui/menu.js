/* 渲染层 · 主菜单
 * 三个视图：home（入口）/ chars（选择身份）/ help（玩法说明）。
 * 主菜单在游戏内也可打开（继续调查 / 回到主菜单），因此不占用动作分发器。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;
  var UI = GM.ui;
  var el = UI.el;

  function skillLine(ch) {
    return D.skillOrder.map(function (k) {
      var v = ch.skills[k];
      var cls = ch.advantage.indexOf(k) >= 0 ? 'hi' : (ch.weakness === k ? 'lo' : '');
      return '<span class="' + cls + '">' + k + ' ' + v + '</span>';
    }).join(' · ');
  }

  function homeHtml(ingame) {
    var s = GM.game && GM.game.state;
    /* 游戏内入口一律以「真的有局且未结束」为准，而不是只看调用方传的 ingame 标记。
     * 否则未开局时也会出现「返回游戏」，点下去只是关掉一个空弹窗。 */
    var live = !!(ingame && s && !s.ended);
    var cont = live
      ? '<button class="menu-item" data-menu="resume"><b>继续调查</b><span>' +
        UI.esc(D.rooms[s.location].name) + ' · ' + UI.esc(s.time.current) + ' · 理智 ' + s.san +
        '</span></button>'
      : '';
    return '<div class="menu-wrap">' +
      '<div class="menu-title">格雷夫斯公馆的密室</div>' +
      '<div class="menu-sub">THE SEALED ROOM OF GRAVES MANOR · 1926</div>' +
      '<div class="menu-list">' +
        '<button class="menu-item" data-menu="new"><b>开始新调查</b><span>选择一个身份进入公馆</span></button>' +
        cont +
        '<button class="menu-item" data-menu="codex"><b>百科</b><span>人物、地点、物件与术语</span></button>' +
        '<button class="menu-item" data-menu="help"><b>玩法说明</b><span>调查、对话、推理与结局</span></button>' +
        (live ? '<button class="menu-item quiet" data-menu="close"><b>返回游戏</b><span>关掉菜单继续</span></button>' : '') +
      '</div>' +
      '<div class="menu-foot">纯前端 · 无存档 · 一局约 20–40 分钟</div>' +
    '</div>';
  }

  function charsHtml() {
    var picks = (D.charOrder || []).map(function (id, i) {
      var c = D.characters[id];
      if (!c) return '';
      return '<button class="pick" data-id="' + UI.esc(id) + '">' +
        '<div class="n">' + (i + 1) + ' · ' + UI.esc(c.name) + '</div>' +
        '<div class="d">' + UI.esc(c.background) + '</div>' +
        '<div class="s">' + skillLine(c) + '</div>' +
        '<div class="s">优势 ' + UI.esc(c.advantage.join('、')) + '　弱点 ' + UI.esc(c.weakness) + '</div>' +
        '</button>';
    }).join('');
    return '<div class="menu-wrap">' +
      '<div class="menu-title">选择身份</div>' +
      '<div class="menu-sub">不同身份的技能分布不同，质询与搜查的成功率也不同</div>' +
      '<div class="picks">' + picks + '</div>' +
      '<div class="menu-list"><button class="menu-item quiet" data-menu="home"><b>返回</b><span>回到主菜单</span></button></div>' +
    '</div>';
  }

  function helpHtml() {
    var rows = [
      ['行动', '点下方按钮移动、搜查、等待；也可以在输入框直接打字（去书房 / 搜查壁炉 / 问维克多 你离席过吗）。'],
      ['对话', '点「在场人物」打开对话窗。问候与话题都不消耗时间；需要线索或道具才能问的话题，在满足前不会出现。'],
      ['高亮线索', 'NPC 台词里带底色的词句可以点。点一下就是当场问到了，会记进「已知线索」，同样的词只计一次。'],
      ['质询', '「质询 · 施压追问」按你角色的技能做 d100 检定。成功与失败给完全不同的回答，有的线索只能靠质询拿到。'],
      ['推理', '右侧「推理」栏把两条以上线索拖进推理框。组合成立会形成推论并推进调查，不成立只提示失败。'],
      ['代价', '现象等级会随时辰与调查推进上升；深夜、血迹、反复回到同一处都会推它。等级越高越容易掉理智。'],
      ['结局', '没有胜利。查清人事那一层、以及决定另一层开还是关，会通向不同结局；两者都做完才是最好的收束。']
    ];
    return '<div class="menu-wrap">' +
      '<div class="menu-title">玩法说明</div>' +
      '<div class="menu-sub">HOW TO PLAY</div>' +
      '<div class="help-list">' + rows.map(function (r) {
        return '<div class="help-row"><b>' + UI.esc(r[0]) + '</b><p>' + UI.esc(r[1]) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="menu-list"><button class="menu-item quiet" data-menu="home"><b>返回</b><span>回到主菜单</span></button></div>' +
    '</div>';
  }

  /* view: 'home' | 'chars' | 'help'；ingame 决定是否出现「继续调查 / 返回游戏」 */
  function openMainMenu(ingameFlag, view) {
    var ingame = ingameFlag === 'ingame' || ingameFlag === true;
    var v = view || 'home';
    var html = v === 'chars' ? charsHtml() : (v === 'help' ? helpHtml() : homeHtml(ingame));
    UI.openModal(html);

    Array.prototype.forEach.call(el.modal.querySelectorAll('[data-menu]'), function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-menu');
        if (a === 'close') { UI.closeModal(); return; }
        if (a === 'home') { openMainMenu(ingame, 'home'); return; }
        if (a === 'chars') { openMainMenu(ingame, 'chars'); return; }
        if (a === 'help') { openMainMenu(ingame, 'help'); return; }
        if (a === 'codex') { if (UI.openCodex) UI.openCodex(); return; }
        if (a === 'resume') { UI.closeModal(); return; }
        if (a === 'new') {
          if (GM.main && GM.main.begin) {
            // 新局时清空叙事流，避免上一局文字残留
            if (el.narrative) el.narrative.innerHTML = '';
          }
          openMainMenu(ingame, 'chars');
        }
      });
    });

    Array.prototype.forEach.call(el.modal.querySelectorAll('.pick[data-id]'), function (b) {
      b.addEventListener('click', function () {
        UI.closeModal();
        if (GM.main && GM.main.begin) GM.main.begin(b.getAttribute('data-id'));
      });
    });
  }

  UI.openMainMenu = openMainMenu;
})(typeof window !== 'undefined' ? window : globalThis);
