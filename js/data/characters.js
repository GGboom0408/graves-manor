/* 数据层 · 角色卡（设定集 §5.1）
 * 每个角色 3 个优势技能（常规检定 +20）、1 个弱点技能（-20）。
 * 基础属性：SAN 60；HP 11。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  var BASE_SKILLS = {
    '侦查': 45, '心理学': 45, '话术': 45, '神秘学': 40,
    '图书馆使用': 40, '聆听': 45, '力量': 50, '机械维修': 35,
    '锁匠': 30, '恐吓': 40, '魅惑': 40, '意志': 50, '智力': 55, '闪避': 45
  };

  function card(id, name, background, advantage, weakness, relation, intro) {
    var skills = {};
    for (var k in BASE_SKILLS) skills[k] = BASE_SKILLS[k];
    advantage.forEach(function (s) { skills[s] = (skills[s] || 45) + 20; });
    skills[weakness] = (skills[weakness] || 45) - 20;
    return {
      id: id, name: name, background: background,
      advantage: advantage.slice(), weakness: weakness,
      relation: relation, intro: intro,
      san: 60, hp: 11, skills: skills
    };
  }

  GM.DATA.characters = {
    detective: card(
      'detective', '私家侦探',
      '受埃德加·格雷夫斯委托，调查一桩“打捞物纠纷”。晚宴当天刚到公馆，行李还没打开。',
      ['侦查', '心理学', '话术'], '神秘学', '客户',
      '你干这行十二年，见过太多把谎话说得比真话还顺的人。你相信顺序、相信痕迹、相信人一定会留下东西——直到今晚。'
    ),
    reporter: card(
      'reporter', '记者',
      '以采访收藏为名进入公馆，真正想挖的是本地那个教团的丑闻。笔记本藏在袖子里。',
      ['图书馆使用', '心理学', '聆听'], '力量', '采访对象',
      '你写过三篇关于这个教团的稿子，三篇都被压了。今晚你带着铅笔和一部借来的相机，本来只打算拍到一张合影。'
    ),
    folklorist: card(
      'folklorist', '民俗学者',
      '埃德加在信里请你来“看看一件东西”，信里没写是什么。你带了放大镜和一本空白笔记。',
      ['神秘学', '图书馆使用', '侦查'], '话术', '同行/朋友',
      '你研究过十一个地区的封闭仪式，从未见过一个真的。你在信里那句“它在看回来”下面画了两道线。'
    )
  };

  GM.DATA.skillOrder = [
    '侦查', '心理学', '话术', '神秘学', '图书馆使用',
    '聆听', '力量', '机械维修', '锁匠', '恐吓', '魅惑', '意志', '智力'
  ];

  /* 身份注册表：菜单按此顺序出卡，新增角色只追加 ID，不改其它文件。
   * 与 skills/npcOrder/clueOrder 同规：总数从注册表派生，不硬编码。 */
  GM.DATA.charOrder = ['detective', 'reporter', 'folklorist'];
})(typeof window !== 'undefined' ? window : globalThis);
