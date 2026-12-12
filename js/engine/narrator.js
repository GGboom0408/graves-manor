/* 引擎 · 叙事层（设定集 §3.4 / §8.2 / §11.3）
 * 只从玩家可感知描述池取词，绝不接触真相层。
 * 所有 NPC 台词出闸前过泄密审计（§11.3）。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;

  /* ---------- 真相层（引擎独占，永不进入渲染） ---------- */
  var TRUTH = {
    murderMechanics: [
      '维克多从储藏室下了井道',
      '他从书架背板进了书房',
      '他用壁炉旁的铜柴架击打了埃德加的后脑',
      '他原路返回并把书架背板复位',
      '埃德加是自己从里面插上的门',
      '他在等人'
    ]
  };

  /* 自认型泄漏模式：不是"提到词"，而是"承认事实" */
  /* 自认型泄漏模式：允许中间夹少量修饰（如"壁炉旁的""是要把"），
     用 [^。！？,，]{0,8} 限定跨度，避免过度拦截正常台词。 */
  var GAP = '[^。！？；]{0,12}';
  function pat(parts) { return new RegExp(parts.join(GAP)); }

  var ADMIT = {
    victor: [
      pat(['我', '(从|走了|下到|爬过|钻过)', '(那条|这个)?', '(井道|通道|墙里)']),
      pat(['我', '从书架后(面)?', '(进|钻|走)']),
      pat(['我', '(杀|打|砸|动)', '的?手?']),
      pat(['我', '(用|拿了?|抄起|抡)', '(铜)?柴架']),
      pat(['我', '(搬|挪|移)', '(那些)?箱子']),
      pat(['我', '(知道|清楚|确定)', '石板', '(是|在|藏)'])
    ],
    elena: [
      pat(['我', '(让|叫|要|逼)', '他', '(杀|动手|下手)']),
      pat(['我', '(知道|看见|看着|默许)', '他', '(杀|打|砸|动)']),
      pat(['我们', '(商量|计划|说好)', '(杀|动手|做掉)'])
    ],
    hobbes: [
      pat(['我', '(帮|教|指导|替)', '他', '(把)?', '(仪式|圆环|环)', '(完成|做|摆|走)']),
      pat(['我', '(是|属于|加入了?|入了)', '(教团|兄弟会)']),
      pat(['我', '(知道|清楚)', '石板', '(会|能|可以)', '(开门|开)'])
    ],
    ruth: [
      pat(['我', '(看见|看到|瞧见)', '(维克多)?', '(从|下|钻|爬)', '(井道|墙里|洞)']),
      pat(['我', '(知道|确定|敢说)', '是维克多']),
      pat(['我', '(一直)?', '在', '(门外|门口|看着|听着)'])
    ],
    sheriff: [
      pat(['我', '(是|属于|加入了?|入了)', '(教团|兄弟会)']),
      pat(['我', '(来|奉命|被派来|受命)', '(拿|取|带|收|要)', '(走|出去)?', '石板']),
      pat(['我', '(来|奉命|被派来|受命)', '石板', '(带|拿|取|收)', '(出去|走|出来)?']),
      pat(['把', '石板', '(交|带|给|送)', '(出来|出去|走)'])
    ]
  };

  /* 转移话题模板（审计拦截后替换） */
  var DEFLECT = {
    victor: ['（他避开你的视线）……这问题没什么好答的。', '（他把杯子放下）我不明白你在说什么。', '（他转向别人）警长什么时候到？'],
    elena: ['（她没有立刻回答）……我不觉得这和我有关。', '（她看向窗外）雪好像小了一点。'],
    hobbes: ['（他整理了一下袖口）作为医生，我不方便谈病人的私事。', '（他停顿）……你问得太具体了。'],
    ruth: ['（她低下头）……我不知道。', '（她把手在围裙上擦了擦）先生们的事，我不清楚。'],
    sheriff: ['（他的手按在徽章上）……你问错人了。', '（他合上本子）这案子我接手了。']
  };

  /* ---------- 审计 ---------- */
  function audit(text, npcId) {
    if (!text) return { ok: false, reason: 'empty' };
    var pats = ADMIT[npcId] || [];
    for (var i = 0; i < pats.length; i++) {
      if (pats[i].test(text)) {
        return { ok: false, reason: 'admission', pattern: String(pats[i]) };
      }
    }
    for (var j = 0; j < TRUTH.murderMechanics.length; j++) {
      var t = TRUTH.murderMechanics[j];
      if (text.indexOf(t) >= 0) return { ok: false, reason: 'truth_substring', matched: t };
    }
    return { ok: true };
  }

  function deflect(npcId, seed) {
    var pool = DEFLECT[npcId] || ['（他没有回答。）'];
    return pool[Math.abs(seed || 0) % pool.length];
  }

  /* 审计并兜底 */
  function npcLine(npcId, text, seed) {
    var a = audit(text, npcId);
    if (a.ok) return { text: text, audited: true, replaced: false };
    return { text: deflect(npcId, seed), audited: true, replaced: true, reason: a.reason };
  }

  /* ---------- 取词池 ---------- */
  function pick(arr, seed) {
    if (!arr || !arr.length) return '';
    return arr[Math.abs(seed || 0) % arr.length];
  }

  function pickMany(arr, n, seed) {
    var out = [];
    if (!arr || !arr.length) return out;
    var s = Math.abs(seed || 0);
    for (var i = 0; i < Math.min(n, arr.length); i++) {
      out.push(arr[(s + i) % arr.length]);
    }
    return out;
  }

  function roomSensory(roomId, seed) {
    var r = D.rooms[roomId];
    if (!r) return [];
    return pickMany(r.sensory, 3, seed);
  }

  function phenomenonLine(level, seed) {
    var p = D.phenomena[level];
    if (!p || !p.sensory || !p.sensory.length) return '';
    return pick(p.sensory, seed);
  }

  function nudge(seed) {
    return pick(D.nudges, seed);
  }

  GM.narrator = {
    TRUTH: TRUTH,
    audit: audit,
    deflect: deflect,
    npcLine: npcLine,
    pick: pick,
    pickMany: pickMany,
    roomSensory: roomSensory,
    phenomenonLine: phenomenonLine,
    nudge: nudge
  };
})(typeof window !== 'undefined' ? window : globalThis);
