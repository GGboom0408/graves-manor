/* 数据层 · 道具（设定集 §6.1） */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  GM.DATA.items = {
    copper_plate: {
      id: 'copper_plate', name: '刻纹铜片',
      desc: '巴掌大的铜片，边缘被烧过。纹路不像刻上去的，更像被压出来的。',
      note: '仪式必需；向霍布斯出示可破防'
    },
    seaweed_ash: {
      id: 'seaweed_ash', name: '海草灰',
      desc: '一小包灰，干燥、发涩，凑近有很淡的咸味。公馆不临海。',
      note: '仪式必需'
    },
    black_slab: {
      id: 'black_slab', name: '黑色石板',
      desc: '比看上去重。表面没有反光，指腹贴上去时，纹路像是微微起伏。',
      note: '闭合路径；带出或用于仪式'
    },
    bolt_fragment: {
      id: 'bolt_fragment', name: '插销断片',
      desc: '从门内侧取下的插销残件。断口有挤压的亮痕，没有工具撬动的划伤。',
      note: '判断断裂方向；向维克多出示可触发口误'
    },
    storage_key: {
      id: 'storage_key', name: '储藏室钥匙',
      desc: '黄铜钥匙，系着一截褪色的布条。',
      note: '打开储藏室（替代撬锁）'
    },
    candle_lighter: {
      id: 'candle_lighter', name: '打火器',
      desc: '黄铜打火器，砂轮有些钝，但还能打着。',
      note: '照明；仪式点火'
    },
    edgar_notes: {
      id: 'edgar_notes', name: '埃德加手抄本',
      desc: '1790 年代的抄本，页边有埃德加的铅笔批注。其中一页夹着纸条。',
      note: '提供“封闭之契”背景；指向石板'
    },

    /* ---------- 探索层道具 ---------- */
    hymn_fragment: {
      id: 'hymn_fragment', name: '赞美诗残页',
      desc: '烧过边的半页纸，字是海草灰水写的：“愿它在闭合处安睡。”纸背有一个闭环压印。',
      note: '向霍布斯出示可换出教团的话；仪式时压在铜片下可稳住念头'
    },
    tide_vial: {
      id: 'tide_vial', name: '一瓶海水',
      desc: '拇指大的玻璃瓶，塞子是蜡封的。里面的水晃起来比该有的重。',
      note: '仪式时倒入灰圈可省下一次意志检定'
    },
    candle_stub: {
      id: 'candle_stub', name: '烧了一半的蜡烛',
      desc: '礼拜堂供台上的蜡烛。烛芯是黑的，蜡里混着细沙。',
      note: '照明；仪式点火不消耗打火器'
    },
    attic_key: {
      id: 'attic_key', name: '阁楼钥匙',
      desc: '铁钥匙，齿磨圆了，柄上刻着一个不完整的环。',
      note: '打开二楼走廊尽头那扇挂锁的门'
    }
  };

  GM.DATA.itemOrder = [
    'copper_plate', 'seaweed_ash', 'black_slab', 'bolt_fragment',
    'storage_key', 'candle_lighter', 'edgar_notes',
    'hymn_fragment', 'tide_vial', 'candle_stub', 'attic_key'
  ];
})(typeof window !== 'undefined' ? window : globalThis);
