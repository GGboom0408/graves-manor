/* 数据层 · 百科词条
 * 两类：persons（NPC 与关键人物）、terms（术语、物件、地点、规则）。
 * 词条内容只解释世界观与机制，不剧透凶手与结局分支。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  GM.DATA.codex = {
    /* ---------- 人物 ---------- */
    victor: {
      kind: 'person', name: '维克多·格雷夫斯', tag: '死者的弟弟',
      text: [
        '埃德加的弟弟。晚宴上坐在离壁炉最远的那把椅子上，手一直握着杯子。',
        '他反复建议「等雪停了再说」，对兄长的死表现得悲痛而急躁。',
        '据他自己说，那晚他只离开过座位去洗手间，不到五分钟。'
      ],
      see: ['elena', 'edgar', 'quarrel']
    },
    elena: {
      kind: 'person', name: '伊莲娜·格雷夫斯', tag: '死者的妻子',
      text: [
        '埃德加的妻子。整晚几乎没有动过面前那副餐具。',
        '她对丈夫的死有一种过于平整的平静——不是冷漠，更像是早就演练过这一刻。',
        '她提起维克多时，手会先动一下，再开口。'
      ],
      see: ['victor', 'hobbes']
    },
    hobbes: {
      kind: 'person', name: '霍布斯医生', tag: '家庭医生',
      text: [
        '格雷夫斯家的家庭医生，随叫随到的那种。药箱比手术刀更常用。',
        '他懂一些不该懂的事：铜片、海草灰、圆环上的缺口。',
        '他不说谎，但他会选择不说的部分。'
      ],
      see: ['ritual', 'copper_plate', 'cult']
    },
    ruth: {
      kind: 'person', name: '露丝', tag: '女佣',
      text: [
        '公馆的女佣。她在这栋房子里待得比谁都久，也比谁都怕这栋房子。',
        '她只在觉得安全的时候说话。给她安全感，比逼问她有用。',
        '她知道楼上有间屋子不该进，也知道那扇门上的锁是谁挂的。'
      ],
      see: ['attic', 'storage']
    },
    sheriff: {
      kind: 'person', name: '警长', tag: '午夜到访',
      text: [
        '午夜之后才到。进门时带进一股雪味，帽檐上还挂着冰。',
        '他不是来查案的——至少不完全是。',
        '他的徽章背面刻着一个闭环纹样。'
      ],
      see: ['cult', 'badge', 'phenomenon']
    },
    edgar: {
      kind: 'person', name: '埃德加·格雷夫斯', tag: '死者',
      text: [
        '这栋公馆的主人，收藏家。晚宴进行到一半，他说头疼，离席回了书房。',
        '四十分钟后，书房的门被从外面撞开——门是从里面插上的。',
        '他最近从湖里打捞上来一样东西，并且打算把全部收藏捐给大学。'
      ],
      see: ['black_slab', 'quarrel']
    },

    /* ---------- 术语与物件 ---------- */
    phenomenon: {
      kind: 'term', name: '现象等级', tag: '核心机制',
      text: [
        '这栋房子对「你看见了什么」的计量。深夜、血迹、以及你反复回到同一个地方，都会让它升高。',
        '等级越高，屋里越不遵守它自己的规矩：锁着的箱子会自己移位，灰会自己浮出形状。',
        '每次升级都可能要求一次意志检定。撑不住的人，理智会掉。'
      ],
      see: ['sanity', 'clue_tier']
    },
    sanity: {
      kind: 'term', name: '理智', tag: '核心机制',
      text: [
        '你还能把看见的东西当成「可以解释的东西」的能力。',
        '归零不是死，是你再也分不清哪一部分是真的。那一局就此结束。',
        '有些东西能替你挡一次——比如那口气。'
      ],
      see: ['phenomenon', 'tide_breath']
    },
    clue_tier: {
      kind: 'term', name: '核心线索 / 异常线索', tag: '核心机制',
      text: [
        '线索分两层。核心线索指向「谁做的、怎么做的」，缺了就结不了案。',
        '异常线索只说明「这栋房子本身有问题」：咸的水、墙后的呼吸、被刮掉的脸。',
        '异常线索不参与指认，也不改变结局。它们只是让你知道得更多一点。'
      ],
      see: ['phenomenon']
    },
    dumbwaiter: {
      kind: 'place', name: '送菜井道', tag: '建筑结构',
      text: [
        '从储藏室直通书房的运货通道。铁梯锈得厉害，但踩上去还撑得住人。',
        '两端都有遮挡：书架后的背板，和储藏室墙角那摞箱子。',
        '它是这栋房子里唯一一条不经过走廊的路。'
      ],
      see: ['storage', 'study']
    },
    storage: {
      kind: 'place', name: '储藏室', tag: '地点',
      text: [
        '二楼走廊尽头，门上挂着一把锁。',
        '靠墙那摞箱子底部有压痕，和现在的位置对不上。'
      ],
      see: ['dumbwaiter']
    },
    study: {
      kind: 'place', name: '书房', tag: '案发现场',
      text: [
        '门从里面插上，木框没有变形。书桌左侧第二块地砖边缘有新撬痕。',
        '壁炉里的余烬不是木灰。'
      ],
      see: ['black_slab', 'ritual']
    },
    attic: {
      kind: 'place', name: '阁楼', tag: '地点',
      text: [
        '二楼走廊尽头那扇挂着锁的门背后。钥匙藏在一个空相框的背板里。',
        '里面有一张合影，五个人的合影——但原本应该是六个人。'
      ],
      see: ['ruth']
    },
    chapel: {
      kind: 'place', name: '礼拜堂', tag: '地点',
      text: [
        '在地下室更往里。门是从里面抵住的。',
        '供台下压着一张赞美诗残页，字是海草灰水写的。'
      ],
      see: ['cult', 'ritual']
    },
    black_slab: {
      kind: 'item', name: '黑色石板', tag: '打捞物',
      text: [
        '埃德加从湖里捞上来的东西。藏在书桌下的暗格里，用油布包着。',
        '它很沉，而且比它该有的温度更冷一点。',
        '有人不想让它留在这栋房子里——也有人不想让它出去。'
      ],
      see: ['edgar', 'sheriff']
    },
    copper_plate: {
      kind: 'item', name: '刻纹铜片', tag: '仪式器物',
      text: [
        '靠在书房壁炉膛侧壁的一块铜片，上面刻着闭环的纹路。',
        '圆环有一个缺口，铜片的形状正好补上它。',
        '警长徽章背面的纹样，和它是同源的。'
      ],
      see: ['ritual', 'cult', 'badge']
    },
    ritual: {
      kind: 'term', name: '封闭仪式', tag: '超自然层',
      text: [
        '以铜片压住圆环的缺口，海草灰沿环撒一圈，点火，然后守住「不再有东西进出」的念头，直到灰冷。',
        '条件不齐的时候做，火会灭，而且你会听见有人在劝你再等等。',
        '做完之后，屋子会安静下来——不是没有声音，是所有声音同时停了。'
      ],
      see: ['copper_plate', 'cult', 'phenomenon']
    },
    cult: {
      kind: 'term', name: '教团', tag: '超自然层',
      text: [
        '一个把「闭合」当作信仰的组织。他们不 worship 什么，他们只是确保门关得上。',
        '他们的祷词是「愿它在闭合处安睡」。',
        '警长和他们有关。霍布斯知道他们。埃德加可能欠了他们什么。'
      ],
      see: ['ritual', 'sheriff', 'hobbes']
    },
    badge: {
      kind: 'item', name: '警长徽章', tag: '关键物证',
      text: [
        '正面是县警的编号，背面是一个闭环纹样。',
        '和铜片上的纹路同源——不是仿的，是同一批人刻的。'
      ],
      see: ['sheriff', 'cult']
    },
    quarrel: {
      kind: 'event', name: '一周前的争吵', tag: '背景',
      text: [
        '一周前，维克多和埃德加在书房吵过一架。',
        '埃德加说要捐掉全部收藏。维克多说「让这事成不了」。',
        '这场争吵没有人主动提起。'
      ],
      see: ['victor', 'edgar']
    },
    tide_breath: {
      kind: 'ability', name: '潮息', tag: '异常能力',
      text: [
        '那口气来的时候你没有呼吸。它从你身边过去，什么也没带走。',
        '整局只能挡一次理智损失。用过就没了。',
        '来源：你在这栋房子里待得太久，久到学会了怎么不被注意。'
      ],
      see: ['sanity']
    }
  };

  /* 目录顺序：人物在前，其余按类别归组 */
  GM.DATA.codexGroups = [
    { id: 'person', label: '人物', ids: ['edgar', 'victor', 'elena', 'hobbes', 'ruth', 'sheriff'] },
    { id: 'place', label: '地点', ids: ['study', 'storage', 'dumbwaiter', 'attic', 'chapel'] },
    { id: 'item', label: '物件', ids: ['black_slab', 'copper_plate', 'badge'] },
    { id: 'term', label: '术语', ids: ['phenomenon', 'sanity', 'clue_tier', 'ritual', 'cult'] },
    { id: 'event', label: '事件', ids: ['quarrel'] },
    { id: 'ability', label: '能力', ids: ['tide_breath'] }
  ];

  /* 词条反查：正文里提到哪些词条名，供「相关词条」跳转自动生成 */
  GM.DATA.codexOrder = GM.DATA.codexGroups.reduce(function (acc, g) {
    return acc.concat(g.ids);
  }, []);
})(typeof window !== 'undefined' ? window : globalThis);
