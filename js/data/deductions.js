/* 数据层 · 推理栏（组合线索 → 推论）
 * 推理不产生新线索，但会写入 deductions_known，解锁更深层推理/质询与结局选项。
 * requires 全部为玩家已确认的线索 ID；unlocks 可给出一条线索或标记。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  GM.DATA.deductions = {
    d_locked_inside: {
      id: 'd_locked_inside', name: '门不是从外面锁的',
      requires: ['C1_door_locked', 'C2_bolt_direction'],
      text: ['插销断口是从内侧撞出来的。', '门从里面插上，断口又朝向内侧——有人在这间屋子里，从里面把门撞开过。'],
      grant: null, mark: 'door_inner'
    },
    d_hidden_passage: {
      id: 'd_hidden_passage', name: '墙里有一条路',
      requires: ['C3_bookshelf_back', 'C4_boxes_moved'],
      text: ['书架后面是木板，储藏室的箱子被拖离墙角。', '这两处不在同一间房，却像同一条路的两端。'],
      grant: null, mark: 'passage_ends'
    },
    d_bolt_route: {
      id: 'd_bolt_route', name: '凶手走的不是门',
      requires: ['C2_bolt_direction', 'C5_dumbwaiter'],
      text: ['断口说明门没有被从外拨动，井道又说明书房和储藏室相通。',
        '所以那扇“从里面锁上”的门，从来没有限制过任何人。'],
      grant: null, mark: 'route_known'
    },
    d_victor_was_there: {
      id: 'd_victor_was_there', name: '维克多在那条路上',
      requires: ['C8_victor_argument', 'C5_dumbwaiter'],
      text: ['维克多在提到那条路时说漏了嘴，而那条路只有走过的人才会用那种语气提。',
        '加上那场关于收藏的争吵——动机和路径，指向同一个人。'],
      grant: null, mark: 'victor_route'
    },
    d_ritual_traces: {
      id: 'd_ritual_traces', name: '这不是普通的谋杀',
      requires: ['C7_ritual_traces', 'C11_ritual_steps'],
      text: ['海草灰、刻纹铜片、没画完的环。', '壁炉里的不是销毁证据的痕迹，是一次仪式的残留。'],
      grant: null, mark: 'ritual_seen'
    },
    d_closed_condition: {
      id: 'd_closed_condition', name: '边界正在打开',
      requires: ['C6_slab_location', 'C12_teaching'],
      text: ['“知晓者死在完全闭合的空间。”', '埃德加死在从里面反锁的书房里。这个条件，已经成立。'],
      grant: null, mark: 'boundary_open'
    },
    d_sheriff_pressure: {
      id: 'd_sheriff_pressure', name: '警长不是来查案的',
      requires: ['C10_sheriff_link', 'C9_elena_affair'],
      text: ['徽章背面的闭环纹样，和这场家里人之间的私情放在一处看，含义就变了。',
        '有人想让案子早点了结，而这里的每个人都宁愿它快点结束。'],
      grant: null, mark: 'sheriff_pressure'
    },
    d_full_picture: {
      id: 'd_full_picture', name: '完整的一条线',
      requires: ['C2_bolt_direction', 'C5_dumbwaiter', 'C8_victor_argument', 'C12_teaching'],
      text: ['断口、井道、争吵、以及那句关于“门框”的话——', '人的那一层和超自然的那一层，在这里交叠。'],
      grant: null, mark: 'full_picture'
    }
  };

  GM.DATA.deductionOrder = [
    'd_locked_inside', 'd_hidden_passage', 'd_bolt_route', 'd_victor_was_there',
    'd_ritual_traces', 'd_closed_condition', 'd_sheriff_pressure', 'd_full_picture'
  ];
})(typeof window !== 'undefined' ? window : globalThis);
