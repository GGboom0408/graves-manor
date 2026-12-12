/* 数据层 · 线索矩阵（设定集 §6.2）
 * 每条线索至少两条获取路径。pathA / pathB 在引擎里由具体交互函数发放。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  GM.DATA.clues = {
    C1_door_locked: {
      id: 'C1_door_locked', name: '门从内反锁',
      text: '书房门是从里面插上的。木框没有变形，门缝下也没有被塞过东西的痕迹。',
      pathA: '观察书房门', pathB: '露丝证词',
      points: '密室表象'
    },
    C2_bolt_direction: {
      id: 'C2_bolt_direction', name: '插销断裂方向异常',
      text: '插销是从内侧被撞击变形的，断口是挤压的亮痕。如果有人从门外用工具拨动插销，断口会是撬痕，而且是向外翻的。',
      pathA: '侦查插销断片（常规）', pathB: '向霍布斯出示断片',
      points: '破绽：凶手没走门'
    },
    C3_bookshelf_back: {
      id: 'C3_bookshelf_back', name: '书架后有木板',
      text: '书架第三层抽出那本《湖区航运志》之后，露出的不是墙，是一块木板。木板边缘有手指抠过的痕迹。',
      pathA: '侦查书架（常规）', pathB: '埃德加手抄本提到“服务通道”',
      points: '井道入口'
    },
    C4_boxes_moved: {
      id: 'C4_boxes_moved', name: '储藏室箱子被移动过',
      text: '靠墙那摞箱子底部的压痕和新位置对不上。地上有两条平行的拖痕，从箱子延伸到墙角。',
      pathA: '侦查储藏室（常规）', pathB: '露丝证词（需安全感）',
      points: '井道上端'
    },
    C5_dumbwaiter: {
      id: 'C5_dumbwaiter', name: '井道可通行',
      text: '送菜井道从储藏室直通书房。铁梯锈得厉害，但踩上去还撑得住人。',
      pathA: '移除两端遮挡后进入', pathB: '维克多口误提及“那条路”',
      points: '密室解法'
    },
    C6_slab_location: {
      id: 'C6_slab_location', name: '地砖下有暗格',
      text: '书桌左侧第二块地砖边缘有新撬痕。掀开是一层油布，油布下面有东西。',
      pathA: '侦查书桌（困难）', pathB: '埃德加手抄本夹页标了“桌下”',
      points: '石板'
    },
    C7_ritual_traces: {
      id: 'C7_ritual_traces', name: '壁炉有海草灰和铜片',
      text: '壁炉里的余烬不是木灰。灰里有没烧透的海草纤维，炉膛侧壁靠着一块刻纹铜片。',
      pathA: '调查壁炉（常规）', pathB: '霍布斯承认“他问过我仪式的事”',
      points: '仪式线'
    },
    C8_victor_argument: {
      id: 'C8_victor_argument', name: '维克多与死者争吵',
      text: '一周前，维克多和埃德加在书房吵过一架。埃德加说要捐掉全部收藏，维克多说“让这事成不了”。',
      pathA: '伊莲娜（需破防）', pathB: '维克多自己的口误（需 C2+C5）',
      points: '动机'
    },
    C9_elena_affair: {
      id: 'C9_elena_affair', name: '伊莲娜与维克多私情',
      text: '伊莲娜和维克多之间有事。不是遗产，是别的。她提到他时，手会先动一下再说话。',
      pathA: '心理学（困难）', pathB: '露丝（需安全感）',
      points: '红鲱鱼'
    },
    C10_sheriff_link: {
      id: 'C10_sheriff_link', name: '警长与教团有关',
      text: '警长的徽章背面刻着一个闭环纹样，和铜片上的纹路同源。他不是来查案的。',
      pathA: '神秘学（困难）+ 观察徽章', pathB: '霍布斯（被逼到死角后暗示）',
      points: '压力源'
    },
    C11_ritual_steps: {
      id: 'C11_ritual_steps', name: '仪式步骤',
      text: '封闭仪式：以铜片压住圆环的缺口，海草灰沿环撒一圈，点火，然后守住“不再有东西进出”的念头直到灰冷。',
      pathA: '霍布斯（需铜片/海草灰出示）', pathB: '埃德加手抄本（图书馆使用困难）',
      points: '闭合路径 B'
    },
    C12_teaching: {
      id: 'C12_teaching', name: '“封闭之契”条件',
      text: '封闭之契：知晓者死于完全闭合的空间，且死前注视过“门框”。两者同时成立，边界才会松动。',
      pathA: '手抄本（图书馆使用常规）', pathB: '霍布斯（部分知识）',
      points: '超自然层解释'
    },

    /* ---------- 克苏鲁探索层（C13–C18）----------
     * 这一层不参与可解性最小充分集，只加深“屋子本身有问题”的体感。
     * 每条同样给两条路径：一条靠搜查检定，一条靠人物或现象。 */
    C13_sedative_dosed: {
      id: 'C13_sedative_dosed', name: '酒杯里的白色沉淀',
      text: '埃德加的酒杯底有一圈没化开的白色沉淀。不是水垢——是镇静剂，剂量够让一个人离席时脚步发飘。',
      pathA: '搜查餐厅（侦查常规）', pathB: '伊莲娜提到霍布斯的药',
      points: '死前状态'
    },
    C14_hall_symbol: {
      id: 'C14_hall_symbol', name: '门厅地砖上的半枚符号',
      text: '门厅第三块地砖的缝里嵌着一层灰，被人踩成了一个不完整的环。缺口正对着书房的门。',
      pathA: '搜查门厅（侦查常规）', pathB: '现象等级 ≥2 时灰自己浮出来',
      points: '有人在门口画过东西'
    },
    C15_attic_photo: {
      id: 'C15_attic_photo', name: '合影里少了一个人',
      text: '阁楼的合影上，五个人站成一排。最右边那张脸被人用指甲刮掉了，刮痕很新，白得刺眼。',
      pathA: '搜查阁楼', pathB: '二楼空相框 + 手抄本夹页',
      points: '第六个人'
    },
    C16_tide_smell: {
      id: 'C16_tide_smell', name: '厨房的水是咸的',
      text: '水槽里泡着两只杯子，水是咸的，像海水。公馆离海四十英里，后门被雪堵了三天。',
      pathA: '搜查厨房（侦查常规）', pathB: '露丝提到水',
      points: '海从哪里来'
    },
    C17_cavity_breath: {
      id: 'C17_cavity_breath', name: '墙后有呼吸',
      text: '地下室西墙的砖缝里有节奏地出气，很慢，和你的呼吸错开半拍。砖是新的，水泥还没干透。',
      pathA: '搜查地下室（聆听困难）', pathB: '阁楼贴墙去听（聆听常规）',
      points: '墙里是空的'
    },
    C18_chapel_hymn: {
      id: 'C18_chapel_hymn', name: '赞美诗残页',
      text: '残页上写着“愿它在闭合处安睡”。字是用海草灰水写的，边缘有烧过的痕迹，纸背有一个闭环的压印。',
      pathA: '搜查礼拜堂', pathB: '霍布斯（出示残页）',
      points: '教团的祷词'
    }
  };

  /* 可解性最小充分集（§6.2 末） */
  GM.DATA.sufficiency = {
    accuse: ['C2_bolt_direction', 'C5_dumbwaiter', 'C8_victor_argument'],
    ritual: ['C6_slab_location', 'C7_ritual_traces', 'C11_ritual_steps'],
    carry: ['C6_slab_location']
  };

  GM.DATA.clueOrder = [
    'C1_door_locked', 'C2_bolt_direction', 'C3_bookshelf_back', 'C4_boxes_moved',
    'C5_dumbwaiter', 'C6_slab_location', 'C7_ritual_traces', 'C8_victor_argument',
    'C9_elena_affair', 'C10_sheriff_link', 'C11_ritual_steps', 'C12_teaching',
    'C13_sedative_dosed', 'C14_hall_symbol', 'C15_attic_photo',
    'C16_tide_smell', 'C17_cavity_breath', 'C18_chapel_hymn'
  ];

  /* 分层：哪些线索属于核心可解集，哪些属于克苏鲁探索层。
   * UI 与结局判定只关心核心层；探索层给的是“屋子在说什么”。 */
  GM.DATA.clueTier = {
    core: ['C1_door_locked', 'C2_bolt_direction', 'C3_bookshelf_back', 'C4_boxes_moved',
      'C5_dumbwaiter', 'C6_slab_location', 'C7_ritual_traces', 'C8_victor_argument',
      'C9_elena_affair', 'C10_sheriff_link', 'C11_ritual_steps', 'C12_teaching'],
    uncanny: ['C13_sedative_dosed', 'C14_hall_symbol', 'C15_attic_photo',
      'C16_tide_smell', 'C17_cavity_breath', 'C18_chapel_hymn']
  };
})(typeof window !== 'undefined' ? window : globalThis);
