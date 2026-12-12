/* 数据层 · 空间与房间（设定集 §3.1 / §3.4）
 * sensory: 3–5 条感官锚点，不含真相。叙事层只从这里取。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  GM.DATA.rooms = {
    dining: {
      id: 'dining', name: '餐厅', floor: 1,
      sensory: [
        '长桌上还留着半席晚餐。埃德加的酒杯在桌布上压出一个湿圈，圈里有细小的白色沉淀。',
        '烛台上的蜡已经淌到桌沿，凝成一条白色的线。',
        '壁炉里的火不大，屋里却比该有的温度冷。',
        '银餐具摆得整整齐齐，只有一把餐刀被放反了。'
      ],
      links: { parlor: 2, hall: 2, kitchen: 2, upstairs: 3 }
    },
    hall: {
      id: 'hall', name: '门厅', floor: 1,
      sensory: [
        '正门从里面反锁，门闩上落了一层薄灰，没有被碰过的痕迹。',
        '衣帽架上挂着一件还带雪水的男式大衣，不是埃德加的尺寸。',
        '楼梯扶手的漆在某一处被磨得发亮，正好是人手的高度。',
        '挂钟停着。指针指着十一点零七分。'
      ],
      links: { parlor: 2, dining: 2, study: 2, upstairs: 3, kitchen: 2, cellar: 4 }
    },
    parlor: {
      id: 'parlor', name: '客厅', floor: 1,
      sensory: [
        '壁炉架上摆着黄铜打火器，旁边是一盒受潮的火柴。',
        '留声机的唱针停在唱片外圈，唱片标签已经褪色。',
        '房间角落有一件被黑布罩住的东西，形状像竖琴。',
        '沙发扶手上有一处凹陷，像刚有人长时间坐在那里。'
      ],
      links: { dining: 2, hall: 2, study: 2, upstairs: 3 }
    },
    study: {
      id: 'study', name: '书房', floor: 1,
      sensory: [
        '旧书和烟草的气味压过了别的味道。壁炉里的余烬还是温的。',
        '书桌左侧第二块地砖的边缘有新撬痕，缝里嵌着一点浅色的粉。',
        '书架第三层，有一本书比旁边的都干净——像是常被抽出又放回。',
        '门内侧的插销歪了，断口在灯下有一点亮。',
        '窗户插销插死，窗框内侧结着霜，霜没有被动过。'
      ],
      links: { hall: 2, parlor: 2, dining: 2, dumbwaiter: 1 }
    },
    kitchen: {
      id: 'kitchen', name: '厨房', floor: 1,
      sensory: [
        '灶上的水壶还温着。挂钩上少了一串钥匙。',
        '洗碗池里泡着两只杯子，水已经凉透。',
        '后门被雪堵住，门缝下塞着一条旧毛巾。'
      ],
      links: { dining: 2, hall: 2, cellar: 4 }
    },
    upstairs: {
      id: 'upstairs', name: '二楼走廊', floor: 2,
      sensory: [
        '走廊尽头有一扇挂锁的门，锁扣上有几道浅浅的划痕。',
        '客房 A 的门半开着，床铺整齐，没人睡过。',
        '地毯上有一条被踩得发白的路，从楼梯口一直通向那扇挂锁的门。',
        '墙上挂着一排家庭照片，最右边那个相框是空的。'
      ],
      links: { hall: 3, dining: 3, parlor: 3, storage: 2, attic: 1 }
    },
    attic: {
      id: 'attic', name: '阁楼', floor: 3,
      sensory: [
        '屋脊很低，人得弯着腰走。空气里有旧纸和霉的味道，还有一点很淡的咸。',
        '一堆箱子和一只蒙尘的摇篮。摇篮里没有东西，但布是温的。',
        '墙上钉着一排合影，最右边那张被人用指甲刮花了。',
        '贴着山墙能听见风，但风的声音里有别的节奏，比你喘气慢。'
      ],
      links: { upstairs: 1 }
    },
    storage: {
      id: 'storage', name: '储藏室', floor: 2,
      sensory: [
        '灰尘分布不均，靠墙一侧的地面明显干净一些。',
        '箱子堆最下层的压痕和新位置对不上，地上有两条平行的拖痕。',
        '挂锁完好，锁扣上却有轻微划痕——不是被撬的，是被什么东西蹭过。',
        '墙角有一块地板颜色比周围深，像长期被什么盖着。'
      ],
      links: { upstairs: 2 }
    },
    dumbwaiter: {
      id: 'dumbwaiter', name: '井道', floor: 0,
      sensory: [
        '铁梯锈蚀得厉害，但横档上有新鲜的摩擦痕，亮得反光。',
        '井壁上有咸腥的水渍，一道一道，像被什么湿的东西蹭过。',
        '底部有干涸的暗色痕迹。凑近闻，不是血，是海草灰水。',
        '往上能看到一线光——那是书房书架背后的缝隙。'
      ],
      links: { storage: 1, study: 1 }
    },
    cellar: {
      id: 'cellar', name: '地下室', floor: -1,
      sensory: [
        '潮湿。墙皮一碰就掉。',
        '墙角有一块刻着纹路的铜片，和一小堆灰。',
        '地面有粉笔画出的圆环，不完整——缺口大约一掌宽。',
        '头顶能听到木头的响动，像有人在楼上慢慢走。'
      ],
      links: { kitchen: 4, hall: 4, chapel: 2 }
    },
    chapel: {
      id: 'chapel', name: '礼拜堂', floor: -1,
      sensory: [
        '长凳只剩三条，其余被拆去烧了，断口很旧。',
        '供台上没有神像，只有一个闭合的圆环——用铜镶进石台，摸上去是温的。',
        '地上一圈旧蜡烛，蜡都烧到了底，只有最东边那支还剩一半。',
        '空气很干，干得不正常，你的嘴唇一进去就裂了。'
      ],
      links: { cellar: 2 }
    }
  };

  /* 房间初始状态（写入 world_state.rooms，字段名与设定集 §13.1 一致） */
  GM.DATA.initialRooms = {
    study: {
      door_locked_from_inside: true,
      bolt_break_direction: null,
      bookshelf_backpanel_moved: false,
      slab_revealed: false,
      slab_removed: false,
      ritual_traces_found: false,
      searched: false,
      searched2: false
    },
    storage: {
      boxes_moved: false,
      well_revealed: false,
      padlock_state: 'locked',
      dumbwaiter_accessible: false,
      searched: false
    },
    dumbwaiter: {
      path_cleared: false,
      scraping_heard: false
    },
    cellar: {
      ritual_completed: false,
      seaweed_ash_present: true,
      copper_plate_present: true,
      searched: false
    },
    attic: {
      searched: false,
      photo_scraped: false,
      listening_done: false
    },
    chapel: {
      searched: false,
      altar_touched: false,
      hymn_taken: false
    },
    dining: {
      searched: false
    },
    parlor: {
      searched: false
    },
    hall: {
      searched: false
    },
    kitchen: {
      searched: false
    },
    upstairs: {
      searched: false
    }
  };

  GM.DATA.floorName = { 1: '一楼', 2: '二楼', 3: '阁楼', '-1': '地下室/礼拜堂', 0: '井道' };
})(typeof window !== 'undefined' ? window : globalThis);
