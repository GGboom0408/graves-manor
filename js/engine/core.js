/* 引擎 · 核心：状态、骰子、检定、时间、现象（设定集 §7 / §8 / §9 / §13） */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;

  /* ---------- 随机 ---------- */
  var rng = Math.random;
  function setRng(fn) { rng = fn; }   // 验证器注入确定性随机

  function d100() { return Math.floor(rng() * 100) + 1; }
  function roll(n, sides) {
    var t = 0;
    for (var i = 0; i < n; i++) t += Math.floor(rng() * sides) + 1;
    return t;
  }
  function parseDice(spec) {
    var m = /^(\d+)D(\d+)$/i.exec(String(spec));
    if (!m) return 0;
    return roll(+m[1], +m[2]);
  }

  /* ---------- 状态构造 ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function newState(characterId) {
    var ch = clone(D.characters[characterId]);
    var rooms = clone(D.initialRooms);
    var st = {
      version: D.config.version,
      pc: { id: ch.id, name: ch.name, background: ch.background, skills: ch.skills,
            advantage: ch.advantage, weakness: ch.weakness, relation: ch.relation, intro: ch.intro },
      rooms: rooms,
      time: {
        current: '22:40',
        sheriff_eta: '01:10',
        storm_weakens_at: '06:00',
        elapsed_minutes: 0
      },
      location: 'dining',
      phenomenon_level: 0,
      phenomenon_triggers_fired: [],
      slab_location: 'study_floorboard_2_left',
      inventory: [],
      clues_known: [],
      deductions_known: [],
      abilities_known: [],
      tide_breath_used: false,
      interrogation_log: [],
      npc_states: {
        victor: { location: 'dining', trust: 0, slip_triggered: false },
        elena: { location: 'dining', trust: 0, affair_admitted: false },
        hobbes: { location: 'dining', trust: 0, ritual_knowledge_shared: false },
        ruth: { location: 'kitchen', trust: 0, safety_established: false },
        sheriff: { location: 'outside', arrived: false, suspicion: 0 }
      },
      san: D.config.sanStart,
      hp: D.config.hpStart,
      temp_insanity: null,
      // 引擎内部计数
      _counters: {
        scene_switches: 0,     // 书房↔储藏室↔地下室 切换
        idle_turns: 0,         // 分析瘫痪检测
        push_rolls: {},        // 孤注一掷记录
        critical_searches: 0
      },
      act: 1,
      ended: false,
      ending: null,
      log: []
    };
    return st;
  }

  function clockText(minutesFromStart) {
    var total = D.config.startTime + minutesFromStart;
    var h = Math.floor(total / 60) % 24;
    var m = total % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function syncClock(st) {
    st.time.current = clockText(st.time.elapsed_minutes);
    st.act = actOf(st.time.elapsed_minutes);
    // 警长抵达
    if (st.time.elapsed_minutes >= D.config.sheriffEta && !st.npc_states.sheriff.arrived) {
      st.npc_states.sheriff.arrived = true;
      st.npc_states.sheriff.location = 'hall';
      return 'sheriff_arrived';
    }
    return null;
  }

  function actOf(mins) {
    for (var i = 0; i < D.acts.length; i++) {
      if (mins >= D.acts[i].from && mins < D.acts[i].to) return D.acts[i].act;
    }
    return 4;
  }

  /* ---------- 线索 / 道具 ---------- */
  function hasClue(st, id) { return st.clues_known.indexOf(id) >= 0; }
  function hasItem(st, id) { return st.inventory.indexOf(id) >= 0; }
  function hasDeduction(st, id) { return (st.deductions_known || []).indexOf(id) >= 0; }

  function addClue(st, id) {
    if (!D.clues[id]) return null;
    if (hasClue(st, id)) return null;
    st.clues_known.push(id);
    // T1：首次完成关键调查
    if (['C2_bolt_direction', 'C3_bookshelf_back', 'C6_slab_location', 'C7_ritual_traces'].indexOf(id) >= 0) {
      st._counters.critical_searches += 1;
      fireTrigger(st, 'T1');
    }
    return D.clues[id];
  }

  function addItem(st, id) {
    if (!D.items[id] || hasItem(st, id)) return null;
    st.inventory.push(id);
    return D.items[id];
  }

  function removeItem(st, id) {
    var i = st.inventory.indexOf(id);
    if (i >= 0) st.inventory.splice(i, 1);
  }

  /* ---------- 现象递进（§8.1） ---------- */
  function fireTrigger(st, id) {
    if (st.phenomenon_triggers_fired.indexOf(id) >= 0) return false;
    st.phenomenon_triggers_fired.push(id);
    if (st.phenomenon_level < D.config.maxPhenomenon) {
      st.phenomenon_level += 1;
      return true;
    }
    return false;
  }

  function checkPhenomenon(st) {
    // T3：时间流逝 ≥90 分钟
    if (st.time.elapsed_minutes >= 90) fireTrigger(st, 'T3');
    // T4：警长抵达
    if (st.npc_states.sheriff.arrived) fireTrigger(st, 'T4');
    // T2：场景切换累计 3 次
    if (st._counters.scene_switches >= 3) fireTrigger(st, 'T2');
    return st.phenomenon_level;
  }

  function phenomenonOf(st) { return D.phenomena[st.phenomenon_level]; }

  /* ---------- 检定（§7.1） ---------- */
  function skillValue(st, skill) {
    var v = st.pc.skills[skill];
    var base = typeof v === 'number' ? v : 45;
    // 探索层能力加成：已点亮的能力按加点累加（上限 +20，避免叠成必成功）
    if (D.abilities && st.abilities_known && st.abilities_known.length) {
      var bonus = 0;
      for (var i = 0; i < st.abilities_known.length; i++) {
        var ab = D.abilities[st.abilities_known[i]];
        if (ab && ab.skillBonus && typeof ab.skillBonus[skill] === 'number') bonus += ab.skillBonus[skill];
      }
      if (bonus > 0) base += Math.min(20, bonus);
    }
    return base;
  }

  function thresholdOf(skillVal, diff) {
    if (diff === 'hard') return Math.floor(skillVal / 2);
    if (diff === 'extreme') return Math.floor(skillVal / 5);
    return skillVal;
  }

  /**
   * 执行一次检定。返回 { roll, target, level, success, fumble, critical, skill, diff }
   * level: 'critical' | 'extreme' | 'hard' | 'regular' | 'fail' | 'fumble'
   */
  function check(st, skill, diff) {
    var val = skillValue(st, skill);
    var target = thresholdOf(val, diff || 'regular');
    var r = d100();
    var res = {
      skill: skill, diff: diff || 'regular', roll: r, target: target,
      value: val, success: false, level: 'fail', fumble: false, critical: false
    };
    if (r === 1) { res.success = true; res.level = 'critical'; res.critical = true; return res; }
    var fumbleAt = val >= 50 ? 100 : 96;
    if (r >= fumbleAt) { res.level = 'fumble'; res.fumble = true; return res; }
    if (r <= target) {
      res.success = true;
      res.level = (diff === 'regular') ? 'regular' : (diff === 'hard' ? 'hard' : 'extreme');
      // 常规检定下，掷出 ≤ 1/5 技能值算极难成功
      if (r <= Math.floor(val / 5)) res.level = 'extreme';
      else if (r <= Math.floor(val / 2) && diff === 'regular') res.level = 'hard';
      return res;
    }
    return res;
  }

  /* ---------- SAN（§7.2） ---------- */
  function loseSan(st, amount, reason) {
    var before = st.san;
    st.san = Math.max(0, st.san - amount);
    var events = [{ type: 'san', amount: amount, before: before, after: st.san, reason: reason }];
    if (amount >= 5 && st.san > 0) {
      var intel = check(st, '智力', 'regular');
      if (intel.success) {
        var ins = D.insanities[Math.floor(rng() * D.insanities.length)];
        st.temp_insanity = { id: ins.id, name: ins.name, text: ins.text, untilAct: st.act };
        events.push({ type: 'insanity', insanity: ins });
      } else {
        events.push({ type: 'denial' });
      }
    }
    if (st.san <= 0) events.push({ type: 'san_zero' });
    return events;
  }

  /* ---------- 时间推进（§3.3 / §9.1） ---------- */
  function advanceTime(st, minutes) {
    st.time.elapsed_minutes += minutes;
    var ev = syncClock(st);
    return ev;
  }

  function travelCost(st, fromId, toId) {
    var a = D.rooms[fromId], b = D.rooms[toId];
    if (!a || !b) return 2;
    if (toId === 'dumbwaiter' || fromId === 'dumbwaiter') return 3;
    var fa = a.floor, fb = b.floor;
    if (fa === fb) return 2;
    if (Math.abs(fa - fb) >= 2) return 4;
    return 3;
  }

  /* ---------- NPC 位置（§5.3） ---------- */
  function npcLocation(st, npcId) {
    var rows = D.schedule[npcId] || [];
    var m = st.time.elapsed_minutes;
    for (var i = 0; i < rows.length; i++) {
      if (m >= rows[i].from && m < rows[i].to) return rows[i].loc;
    }
    return rows.length ? rows[rows.length - 1].loc : 'dining';
  }

  function syncNpcs(st) {
    D.npcOrder.forEach(function (id) {
      var loc = npcLocation(st, id);
      if (id === 'sheriff' && !st.npc_states.sheriff.arrived) loc = 'outside';
      st.npc_states[id].location = loc;
    });
  }

  function npcsHere(st) {
    var here = st.location;
    return D.npcOrder.filter(function (id) {
      var s = st.npc_states[id];
      if (id === 'sheriff' && !s.arrived) return false;
      return s.location === here;
    });
  }

  /* ---------- 可解性（§6.2 / §14） ---------- */
  function hasAll(st, ids) {
    return ids.every(function (id) { return hasClue(st, id); });
  }

  function canAccuse(st) { return hasAll(st, D.sufficiency.accuse); }
  function canRitual(st) {
    return hasAll(st, ['C6_slab_location', 'C7_ritual_traces', 'C11_ritual_steps']);
  }
  function canCarry(st) { return hasClue(st, 'C6_slab_location'); }

  /* ---------- 闭合函数（§12.2） ---------- */
  var CLOSE = {
    NOT_CLOSED: 'NOT_CLOSED',
    CLOSED_CARRY: 'CLOSED_CARRY',
    CLOSED_RITUAL: 'CLOSED_RITUAL'
  };

  /**
   * close_supernatural_layer(world_state, action)
   * 拒绝未知行动——不返回"成功"以外的任何东西。
   */
  function closeSupernaturalLayer(st, action, ctx) {
    ctx = ctx || {};
    if (action === 'carry_slab_outside') {
      if (!st.rooms.study.slab_removed) return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'slab_not_removed' };
      if (st.time.elapsed_minutes >= D.config.stormWeakensAt) {
        return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'too_late' };
      }
      return { ok: true, code: CLOSE.CLOSED_CARRY };
    }
    if (action === 'complete_ritual_in_cellar') {
      if (!ctx.hobbes_knowledge_obtained && !hasClue(st, 'C11_ritual_steps')) {
        return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'no_knowledge' };
      }
      if (!st.rooms.cellar.copper_plate_present) return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'no_plate' };
      if (!st.rooms.cellar.seaweed_ash_present) return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'no_ash' };
      // 一瓶海水倒进灰圈：盐把缺口“咬住”，省掉一次意志检定（一次性道具，由调用方消耗）
      if (ctx.has_tide_vial) {
        st.rooms.cellar.ritual_completed = true;
        return { ok: true, code: CLOSE.CLOSED_RITUAL, check: null, via_tide: true };
      }
      var will = check(st, '意志', 'hard');
      if (!will.success) return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'will_failed', check: will };
      st.rooms.cellar.ritual_completed = true;
      return { ok: true, code: CLOSE.CLOSED_RITUAL, check: will };
    }
    return { ok: false, code: CLOSE.NOT_CLOSED, reason: 'invalid_action' };
  }

  /* ---------- 结局判定（§12.1） ---------- */
  function decideEnding(st, reason) {
    if (st.san <= 0) return 'worst';

    var closed = st.endingCode;
    var accused = !!st.accused;
    var slabHandled = st.rooms.study.slab_removed || st.rooms.cellar.ritual_completed;

    if (closed === CLOSE.CLOSED_CARRY || closed === CLOSE.CLOSED_RITUAL) {
      if (accused) return closed === CLOSE.CLOSED_CARRY ? 'closed_carry' : 'closed_ritual';
      // 只闭合未指认 → 部分闭合
      return 'partial';
    }
    if (accused) {
      if (st.phenomenon_level >= 3) return 'partial';
      return 'honkaku';
    }
    if (st.phenomenon_level >= 3) return 'worst';
    return 'partial';
  }

  GM.core = {
    setRng: setRng,
    d100: d100, roll: roll, parseDice: parseDice,
    newState: newState, clone: clone,
    clockText: clockText, syncClock: syncClock, actOf: actOf,
    hasClue: hasClue, hasItem: hasItem, hasDeduction: hasDeduction, addClue: addClue, addItem: addItem, removeItem: removeItem,
    fireTrigger: fireTrigger, checkPhenomenon: checkPhenomenon, phenomenonOf: phenomenonOf,
    skillValue: skillValue, thresholdOf: thresholdOf, check: check,
    loseSan: loseSan, advanceTime: advanceTime, travelCost: travelCost,
    npcLocation: npcLocation, syncNpcs: syncNpcs, npcsHere: npcsHere,
    hasAll: hasAll, canAccuse: canAccuse, canRitual: canRitual, canCarry: canCarry,
    closeSupernaturalLayer: closeSupernaturalLayer, CLOSE: CLOSE,
    decideEnding: decideEnding
  };
})(typeof window !== 'undefined' ? window : globalThis);
