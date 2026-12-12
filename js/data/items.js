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
    }
  };

  GM.DATA.itemOrder = [
    'copper_plate', 'seaweed_ash', 'black_slab', 'bolt_fragment',
    'storage_key', 'candle_lighter', 'edgar_notes'
  ];
})(typeof window !== 'undefined' ? window : globalThis);
