/* 数据层 · NPC 边界与话题表（设定集 §5.2 / §11.2）
 * known_facts / false_beliefs / must_not_admit / lie_strategy 为引擎独占数据。
 * 台词由模板 + 审计产生，不进入任何外部生成。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  GM.DATA = GM.DATA || {};

  GM.DATA.npcs = {
    victor: {
      id: 'victor', name: '维克多·格雷夫斯', short: '维克多',
      surface: '悲痛、急躁，反复建议“等雪停了再说”。',
      must_not_admit: ['井道', '从书架后进来', '我杀了他', '我动了手', '柴架', '铜柴架', '储藏室', '送菜井'],
      lie_strategy: '把嫌疑引向“外面的人”；淡化争吵；被问及离席时说“去洗手间”。',
      topics: [
        {
          id: 'v_last_seen', keys: ['最后', '什么时候见', '最后一次见', '见面'],
          req: null,
          lines: [
            '晚餐的时候。他站起来说头疼，让我们继续。他那时候脸色确实不好。',
            '就晚餐。他说头疼，走了。我以为他回房躺一会儿。',
            '（他忽然补了一句）他那天晚上把书房的炉子点着了。这么闷的天，点炉子。'
          ],
          marks: [{ w: '点着了', clue: 'C7_ritual_traces' }]
        },
        {
          id: 'v_leave', keys: ['离席', '离开', '中途', '去洗手间', '上洗手间', '不在座位'],
          req: null,
          lines: [
            '洗手间。就一会儿。回来的时候埃德加的椅子还空着。',
            '我去了一趟洗手间，不到五分钟。这种问题你也要问？'
          ]
        },
        {
          id: 'v_quarrel', keys: ['争吵', '吵', '争执', '捐赠', '捐', '收藏'],
          req: null, deny: true,
          lines: [
            '我们没吵架。兄弟之间有点分歧，那不叫吵架。',
            '他要把东西捐给大学。我不同意。就这样。这算不上什么。'
          ]
        },
        {
          id: 'v_slab', keys: ['石板', '黑色的石头', '打捞', '收藏品'],
          req: null, blank: true,
          lines: [
            '石板？我不知道你说的是什么。他最近收的东西太多，我懒得一件件看。',
            '石头？他确实往家里搬过东西。我没兴趣。'
          ]
        },
        {
          id: 'v_bolt', keys: ['插销', '断片', '断口', '门的断口'],
          req: 'C2_bolt_direction', requireItem: 'bolt_fragment', slip: true,
          lines: [
            '那扇门根本不需要——',
            '（他停住了。喉结动了一下，然后改口）……我是说，那扇门根本不需要砸。你们可以等锁匠。'
          ]
        },
        {
          id: 'v_path', keys: ['井道', '书架后面', '送菜', '墙里', '通道', '怎么进去'],
          req: 'C5_dumbwaiter',
          lines: [
            '什么井道。这房子我小时候玩过，没什么暗道。',
            '（他的额头有一层汗，虽然屋里不热）我不知道你在说什么。'
          ]
        },
        {
          id: 'v_outside', keys: ['外面的人', '流浪汉', '谁干的', '凶手', '嫌疑人'],
          req: null,
          lines: [
            '雪这么大，总有人会想找个地方过夜。你们该去问警长。',
            '这附近有流浪汉。埃德加心软，从来不锁后门。'
          ]
        }
      ],
      attitudeByAct: {
        1: '他坐在离壁炉最远的那把椅子上，手一直握着杯子。',
        2: '他不再主动说话，但每次有人起身，他都会抬头看一眼。',
        3: '警长到了以后，他站到了警长那一侧。'
      }
    },

    elena: {
      id: 'elena', name: '伊莲娜·格雷夫斯', short: '伊莲娜',
      surface: '冷静、疏离，最早离席。',
      must_not_admit: ['我和维克多', '私情', '情人', '我们在一起', '我让他动手'],
      lie_strategy: '淡化离席时间；把话题引向霍布斯医生的镇静剂。',
      topics: [
        {
          id: 'e_leave', keys: ['离席', '离开', '最早', '去哪', '回房'],
          req: null,
          lines: [
            '头疼。我回房躺了一会儿。这屋子里太闷了。',
            '我上楼了。什么时候下来的，我不记得。'
          ]
        },
        {
          id: 'e_victor_leave', keys: ['维克多也', '维克多离席', '他也离开', '两个人都'],
          req: 'C8_half',
          lines: [
            '（她的手先动了一下，然后才开口）……他也出去过。我不知道他去哪。',
            '你问这个做什么。他出去过，我出去过，这房子里的每个人都出去过。'
          ]
        },
        {
          id: 'e_affair', keys: ['你和维克多', '关系', '私情', '情人', '你们'],
          req: 'C8_half',
          lines: [
            '（她沉默了很久）我们是在一起。但这和今晚没关系。',
            '……是。但你要听清楚：我们说好的是遗嘱，不是别的。'
          ],
          grants: 'C9_elena_affair'
        },
        {
          id: 'e_hobbes', keys: ['霍布斯', '医生', '镇静剂', '药'],
          req: null,
          lines: [
            '霍布斯医生给过他药。白色的，很小一粒。他说那只是让他睡一会儿。',
            '你去问医生。他比我们谁都清楚埃德加最近在怕什么。'
          ],
          grants: 'C13_sedative_dosed'
        },
        {
          id: 'e_quarrel', keys: ['争吵', '捐赠', '收藏', '捐'],
          req: null,
          lines: [
            '他们吵过。一周前，在书房。我听见维克多的声音，但我没听清内容。',
            '埃德加说要把东西都捐掉。维克多那天晚上喝了很多。'
          ]
        }
      ],
      attitudeByAct: {
        1: '她坐在窗边，几乎不动，像一件摆在那里的家具。',
        2: '她开始频繁地看楼梯口。',
        3: '警长到后，她退到了客厅最里面。'
      }
    },

    hobbes: {
      id: 'hobbes', name: '霍布斯医生', short: '霍布斯',
      surface: '沉稳、配合调查。',
      must_not_admit: ['封闭之契', '仪式', '石板', '它在看回来', '海草灰', '铜片', '教团'],
      lie_strategy: '先以“医学伦理”回避；被逼到逻辑死角（出示铜片或海草灰）才承认部分知识。',
      topics: [
        {
          id: 'h_abnormal', keys: ['异常', '最近', '状态', '压力', '失眠', '身体'],
          req: null,
          lines: [
            '压力大，失眠。这种病人我一周见三个。',
            '他睡不好。我给他开过一点镇静剂，剂量很小。'
          ],
          marks: [{ w: '镇静剂，剂量很小', clue: 'C13_sedative_dosed' }]
        },
        {
          id: 'h_plate', keys: ['铜片', '海草灰', '壁炉里的东西', '灰'],
          req: 'C7_ritual_traces', requireItem: 'copper_plate', grants: 'C11_ritual_steps',
          lines: [
            '（他看着铜片，很久没有说话）……他问过我仪式的事。我只讲了一半，我以为他不会真的去做。',
            '你从哪儿拿到的。……好。铜片压住缺口，灰沿环撒一圈，点火。守住“不再有东西进出”的念头，直到灰冷。'
          ]
        },
        {
          id: 'h_slab', keys: ['石板', '石头', '它在看回来', '打捞物'],
          req: 'C6_slab_location',
          lines: [
            '他给我看过一块石头。他说“这东西在看回来”。我让他扔掉，他不肯。',
            '我不懂那是什么。我只知道，从那以后他不再一个人待在小房间里。'
          ]
        },
        {
          id: 'h_ritual', keys: ['仪式', '封闭', '契约', '怎么封', '办法'],
          req: 'C7_ritual_traces', grants: 'C12_teaching',
          lines: [
            '（他压低了声音）有一种说法：知晓者死在完全闭合的空间里，边界就会松。我只知道这么多。',
            '我不能确定那是不是真的。但埃德加信了，所以他才会去烧那些东西。'
          ]
        },
        {
          id: 'h_sheriff', keys: ['警长', '徽章', '教团', '警察'],
          req: 'C10_sheriff_link',
          lines: [
            '（他看了一眼门厅的方向）……有些事你最好别在这里问。',
            '这个镇上有些关系，不是我能说的。你自己小心。'
          ]
        },
        {
          id: 'h_bolt', keys: ['插销', '断片', '门的断口'],
          req: null, requireItem: 'bolt_fragment', grants: 'C2_bolt_direction',
          lines: [
            '（他接过断片，翻过来看断口）这不是拨的。拨出来的断口会向外翻，还有工具压痕。这个是撞的。',
            '从里面撞的。你明白这意味着什么吗？门是从里面被撞开的——或者说，撞它的东西在门内侧。'
          ]
        }
      ],
      attitudeByAct: {
        1: '他一直在整理自己的袖口。',
        2: '他开始避开书房的方向。',
        3: '警长在场时，他说话变得更短。'
      }
    },

    ruth: {
      id: 'ruth', name: '露丝', short: '露丝',
      surface: '沉默、紧张。',
      must_not_admit: ['我看见了', '墙里有路', '维克多下楼', '井道'],
      lie_strategy: '用“我不确定”“我一直在厨房”回避；被追问就低头收拾东西。',
      topics: [
        {
          id: 'r_storage', keys: ['储藏室', '箱子', '楼上那间', '有人动过'],
          req: null,
          lines: [
            '……我不确定。我很少上去。',
            '（她把手在围裙上擦了擦）那间屋子一直是锁着的。',
            '（她犹豫了一下）先生出事那晚，我上去送过一次热水。书房的门是从里面插着的，我敲了两下，没人应。'
          ],
          marks: [{ w: '门是从里面插着的', clue: 'C1_door_locked' }]
        },
        {
          id: 'r_leave', keys: ['谁离席', '离席', '谁出去', '餐桌'],
          req: null,
          lines: [
            '我一直在厨房。收拾的时候……我没注意。',
            '（她低下头）先生们的事，我不看的。'
          ]
        },
        {
          id: 'r_water', keys: ['水', '洗碗池', '咸', '杯子', '海水'],
          req: null,
          lines: [
            '（她的手停了一下）池子里的水……我没敢倒。',
            '先生出事前，我端水上去，回来的路上尝了一口自己杯里的——是咸的。',
            '这房子离海四十英里。我一晚上没敢再喝。'
          ],
          grants: 'C16_tide_smell'
        },
        {
          id: 'r_safety', keys: ['保护', '不会有事', '我保证', '帮你', '不用担心'],
          req: null, safety: true,
          lines: [
            '（她看了你很久，然后声音很低）……储藏室的箱子，最近被人动过。最下面那摞，压痕不对。',
            '我小时候听老仆人说，这房子墙里有路。我一直以为是吓小孩的。'
          ],
          marks: [{ w: '压痕不对', clue: 'C4_boxes_moved' }, { w: '墙里有路', clue: 'C3_bookshelf_back' }]
        },
        {
          id: 'r_key', keys: ['钥匙', '储藏室钥匙', '开门'],
          req: 'safety',
          lines: [
            '（她从围裙口袋里摸出一把黄铜钥匙，放在桌上）……你别说是我给的。',
            '厨房挂钩上有一把。我拿来了。'
          ]
        }
      ],
      attitudeByAct: {
        1: '她站在餐厅和厨房之间的门边，像随时准备退回去。',
        2: '她开始主动给所有人添水——这是她留在房间里的理由。',
        3: '警长到后，她几乎不再出现。'
      }
    },

    sheriff: {
      id: 'sheriff', name: '警长', short: '警长',
      surface: '来调查谋杀。',
      must_not_admit: ['教团', '石板', '把石板带出来', '闭环', '我们的人'],
      lie_strategy: '把案子定性为“流浪汉入室”；用程序压人；避免谈徽章。',
      topics: [
        {
          id: 's_case', keys: ['案子', '怎么看', '结论', '定性', '调查'],
          req: null,
          lines: [
            '流浪汉入室。这附近每年冬天都有。等雪停了我把尸体带走，你们各自回家。',
            '没什么好查的。门是从里面锁的，人是被砸死的，外面有脚印。结了。'
          ],
          marks: [{ w: '门是从里面锁的', clue: 'C1_door_locked' }]
        },
        {
          id: 's_badge', keys: ['徽章', '教团', '你的身份', '你不是'],
          req: 'C10_sheriff_link',
          lines: [
            '（他的手按在徽章上，停了两秒）……你最好别管闲事。',
            '（他的语气变了）这案子我接手了。你现在可以回房间。'
          ]
        },
        {
          id: 's_study', keys: ['书房', '进去', '现场', '你要去书房'],
          req: null,
          lines: [
            '现场我会看。你们谁都别再进去。',
            '书房的门我让人守着了。别乱走。'
          ]
        },
        {
          id: 's_slab', keys: ['石板', '地砖', '地板下面'],
          req: 'C6_slab_location',
          lines: [
            '（他第一次真正看向你）……你看见了什么？',
            '地砖下面？谁告诉你的。'
          ]
        }
      ],
      attitudeByAct: {
        3: '他站在门厅，视线一直跟着你。'
      }
    }
  };

  /* NPC 日程表（§5.3，引擎侧，玩家不可见）
   * 分钟数自 22:40 起算。
   */
  GM.DATA.schedule = {
    victor: [
      { from: 0, to: 30, loc: 'dining' },
      { from: 30, to: 60, loc: 'parlor' },
      { from: 60, to: 90, loc: 'storage' },
      { from: 90, to: 120, loc: 'parlor' },
      { from: 120, to: 150, loc: 'hall' },
      { from: 150, to: 200, loc: 'hall' },
      { from: 200, to: 999, loc: 'parlor' }
    ],
    elena: [
      { from: 0, to: 30, loc: 'dining' },
      { from: 30, to: 60, loc: 'upstairs' },
      { from: 60, to: 90, loc: 'upstairs' },
      { from: 90, to: 120, loc: 'parlor' },
      { from: 120, to: 999, loc: 'upstairs' }
    ],
    hobbes: [
      { from: 0, to: 30, loc: 'dining' },
      { from: 30, to: 60, loc: 'study' },
      { from: 60, to: 90, loc: 'parlor' },
      { from: 90, to: 120, loc: 'cellar' },
      { from: 120, to: 150, loc: 'parlor' },
      { from: 150, to: 999, loc: 'parlor' }
    ],
    ruth: [
      { from: 0, to: 30, loc: 'dining' },
      { from: 30, to: 60, loc: 'kitchen' },
      { from: 60, to: 90, loc: 'dining' },
      { from: 90, to: 999, loc: 'kitchen' }
    ],
    sheriff: [
      { from: 0, to: 150, loc: 'outside' },
      { from: 150, to: 200, loc: 'study' },
      { from: 200, to: 999, loc: 'study' }
    ]
  };

  GM.DATA.npcOrder = ['victor', 'elena', 'hobbes', 'ruth', 'sheriff'];

  /* ---------- 分地点行为 ----------
   * action: 在场人物面板显示的当前动作（玩家可感知，不含真相）。
   * greet : 玩家在该地点首次与该 NPC 交谈时追加的一句台词，仍过泄密审计。
   */
  GM.DATA.npcLocationBehavior = {
    victor: {
      dining: { action: '握着杯子，指节发白。', greet: '（他没有抬眼）……还是那句话，等雪停了再说。' },
      parlor: { action: '坐在离壁炉最远的椅子上，不停换坐姿。', greet: '（他把椅子挪开半尺）这里太闷了。' },
      storage: { action: '站在箱子边上，手插在大衣口袋里。', greet: '（他很快退到门边）我只是看看有没有东西忘在这儿。' },
      hall: { action: '在停摆的挂钟下来回踱步。', greet: '（他盯着挂钟）十一点零七分。我记得这个时间。' }
    },
    elena: {
      dining: { action: '坐得笔直，几乎不碰桌上的杯子。', greet: '（她把餐具摆正）还需要我们留在这里多久？' },
      upstairs: { action: '站在走廊尽头，望着那扇挂锁的门。', greet: '（她转过身）我只是上楼休息。别跟着我。' },
      parlor: { action: '坐在窗边，手指按着窗帘的褶皱。', greet: '（她的手停了一下）雪好像小了一点。' }
    },
    hobbes: {
      dining: { action: '反复整理自己的袖口。', greet: '（他欠了欠身）有什么需要我帮忙的，尽管说。' },
      study: { action: '站在书桌旁，低头看壁炉的余烬。', greet: '（他压低声音）这里……不太适合谈话。' },
      parlor: { action: '把药箱放在膝上，没有打开。', greet: '（他合上药箱）作为医生，我只能说到这里。' },
      cellar: { action: '蹲在墙角，看着那圈粉笔画的痕。', greet: '（他站起身，拍掉膝上的灰）你也不该下来。' }
    },
    ruth: {
      dining: { action: '在餐桌与厨房之间来回走动，收走空盘。', greet: '（她低声）先生，还需要添水吗？' },
      kitchen: { action: '站在水槽前，手浸在凉水里。', greet: '（她把手在围裙上擦了擦）这里没什么好看的。' }
    },
    sheriff: {
      hall: { action: '把帽子挂在衣帽架上，翻开笔记本。', greet: '（他看了你一眼）还有什么事？长话短说。' },
      study: { action: '守在门边，背对着房间。', greet: '（他没有回头）现场我还在看。别打扰。' }
    }
  };

  /* ---------- 质询数据 ----------
   * 同一个问题，按检定结果给不同答案。检定使用玩家实际数值（话术/心理学/恐吓…），
   * 因此不同角色面对同一个问题的成功率不同。
   */
  GM.DATA.interrogation = {
    victor: {
      default: {
        skill: '恐吓', diff: 'hard',
        success: ['（他喉结动了一下）……你想听什么？我可以说，但我说完你要保证不再问。', '（他把杯子放下）好，我承认我紧张。这屋子让人紧张。'],
        fail: ['（他反而笑了一下）你吓不到我。我没什么好怕的。', '（他转向门口）警长来了再说吧。']
      },
      v_quarrel: {
        skill: '心理学', diff: 'hard', trust: 1, flag: 'v_pressed',
        grant: 'C8_victor_argument',
        success: ['（他忽然把杯子攥紧）……埃德加要把一切都捐掉。我说过，不能让这事成。就是这么简单。', '（他咬着字说）我不是为了钱。我是看着那些东西一件件进来的人。'],
        fail: ['（他把视线移开）分歧。兄弟之间的分歧，仅此而已。']
      },
      v_bolt: {
        skill: '话术', diff: 'hard', trust: 1,
        grant: 'C2_bolt_direction',
        success: ['（他盯着断片看了很久）……那扇门不需要砸。它本来就不该被砸开。', '（他声音低下去）你们可以等锁匠。是我说的，等锁匠。'],
        fail: ['（他摊开手）断片是断片。我懂什么？我不是锁匠。']
      }
    },
    elena: {
      default: {
        skill: '话术', diff: 'hard',
        success: ['（她抬起眼）……你问得很仔细。可我记住的，只有我愿意记住的部分。', '（她把杯子转了半圈）你想让我说谎，还是想让我沉默？'],
        fail: ['（她看向窗外）我不想再谈这个。', '（她站起来）失陪一下。']
      },
      e_affair: {
        skill: '心理学', diff: 'hard', trust: 1,
        grant: 'C9_elena_affair',
        success: ['（她终于松开攥着窗帘的手）……是。不只是遗嘱。我们说好的也不只是遗嘱。', '（她很轻地说）你既然都看出来了，我就不否认了。'],
        fail: ['（她的表情没有变）你在暗示什么，我不明白。', '（她转过身）这种问题，请你去问别人。']
      }
    },
    hobbes: {
      default: {
        skill: '话术', diff: 'hard',
        success: ['（他摘下眼镜）……作为医生，我只能讲到这里。剩下的不是医学。', '（他把药箱扣好）你问的已经超出出诊的范围了。'],
        fail: ['（他摇头）医学伦理，恕难奉告。', '（他看了一眼门口）这屋子里的怪事太多了。']
      },
      h_plate: {
        skill: '图书馆使用', diff: 'hard', trust: 1,
        grant: 'C11_ritual_steps',
        success: ['（他把眼镜摘下来，又戴上）……铜片压住缺口，灰沿环撒一圈，点火。守住那个念头，直到灰冷。', '（他一字一句地念出来，像在背一段旧笔记）环不能断。缺口要压住。就这样。'],
        fail: ['（他把手按在药箱上）铜片？那只是……炉膛里的杂物。']
      },
      h_ritual: {
        skill: '心理学', diff: 'hard', trust: 1,
        grant: 'C12_teaching',
        success: ['（他压低声音）知晓者死在完全闭合的空间，而且死前看着门框——只有这样，边界才会松。', '（他停了很久）我只知道这些。剩下的，是他自己从哪本书上读来的。'],
        fail: ['（他摇头）仪式？什么仪式。埃德加最近睡不好，仅此而已。']
      }
    },
    ruth: {
      default: {
        skill: '魅惑', diff: 'hard',
        success: ['（她攥着围裙）……我知道的，我都说了。真的。', '（她低声）先生，你别这样看我。'],
        fail: ['（她退了半步）我不清楚。先生们的事，我不掺和。']
      },
      r_storage: {
        skill: '话术', diff: 'hard', trust: 1,
        grant: 'C4_boxes_moved',
        success: ['（她终于抬头）……最下面那摞，压痕不对。我上礼拜就发现了，没敢说。', '（她声音发抖）地上有拖痕。我擦不掉。'],
        fail: ['（她摇头）那间屋子一直锁着。我很少上去。']
      }
    },
    sheriff: {
      default: {
        skill: '恐吓', diff: 'hard',
        success: ['（他合上本子）……你最好想清楚再问下去。', '（他看了你一眼）这案子我说了算。'],
        fail: ['（他按住徽章）年轻人，注意你的语气。', '（他转身走开）到此为止。']
      },
      s_badge: {
        skill: '侦查', diff: 'hard', trust: -1,
        grant: 'C10_sheriff_link',
        success: ['（他下意识用拇指盖住徽章背面）……镇上发的？算是吧。', '（他把手放下来，反而平静了）你既然看见了纹路，就该知道我不会否认。'],
        fail: ['（他把手按在徽章上）这是警徽。还能是什么？', '（他合上本子）别再问了。']
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
