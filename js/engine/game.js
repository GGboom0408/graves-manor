/* 引擎 · 游戏主控（设定集 §13.2 函数表 / §10 场景流 / §14 验证）
 * 全部规则判定在此完成；叙事层只渲染。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA;
  var C = GM.core;
  var N = GM.narrator;

  var G = {
    st: null,
    events: [],
    seed: 1,
    _flags: {}
  };

  /* ---------- 事件推送 ---------- */
  function push(type, body, who) {
    G.events.push({ type: type, body: body, who: who || null });
  }
  function narr(text) { if (text) push('narr', text); }
  function sys(text) { if (text) push('sys', text); }
  function danger(text) { if (text) push('danger', text); }
  function player(text) { push('player', text); }

  function pushCheck(res, label) {
    var lv = {
      critical: '大成功', extreme: '极难成功', hard: '困难成功',
      regular: '成功', fail: '失败', fumble: '大失败'
    }[res.level] || res.level;
    var mark = res.success ? 'ok' : 'bad';
    push('check', '【' + label + ' · ' + res.skill + ' ' +
      ({ regular: '常规', hard: '困难', extreme: '极难' }[res.diff] || '常规') +
      '】1D100 = ' + res.roll + ' / 目标 ' + res.target + ' → <span class="' + mark + '">' + lv + '</span>');
    return res;
  }

  function drain() {
    var e = G.events;
    G.events = [];
    return e;
  }

  /* ---------- 启动 ---------- */
  function start(characterId) {
    G.st = C.newState(characterId);
    G.events = [];
    G._flags = {};
    G.seed = 1;
    C.syncNpcs(G.st);

    push('sys', '—— 第一幕 · 密室 ——');
    D.intro.forEach(function (l) { if (l) narr(l); else push('narr', ''); });
    narr(D.characters[characterId].intro);
    push('sys', '你可以用下方按钮行动，也可以直接输入：去书房 / 搜查壁炉 / 问维克多 你离席过吗 / 状态。');
    narr('餐厅里，四个人都没有说话。壁炉里的火不大，屋里却比该有的温度冷。');
    return drain();
  }

  /* ---------- 通用 ---------- */
  function st() { return G.st; }
  function flag(k, v) {
    if (v === undefined) return !!G._flags[k];
    G._flags[k] = v;
  }

  function progress() {
    G.st._counters.idle_turns = 0;
    // 线索发生变化后复查能力：能力和线索同源，不需要玩家额外操作
    refreshAbilities();
  }

  function tickIdle() {
    G.st._counters.idle_turns += 1;
    if (G.st._counters.idle_turns >= 3) {
      G.st._counters.idle_turns = 0;
      G.seed += 1;
      danger(N.nudge(G.seed));
    }
  }

  /* ---------- 理智损失统一出口 ----------
   * core.loseSan 接收的是数值；这里负责掷骰、把事件推给玩家、并在归零时收局。
   * 探索层的所有 SAN 代价都走这里，避免各分支各写一套漏掉"归零"判定。 */
  function sanLoss(dice, reason) {
    var s = G.st;
    // 潮息：整局一次，挡下一次理智损失（一次性消耗）
    if (s.abilities_known && s.abilities_known.indexOf('tide_breath') >= 0 && !s.tide_breath_used) {
      s.tide_breath_used = true;
      narr('那口气来的时候你没有呼吸。它从你身边过去，什么也没带走。');
      push('check', '潮息 · 挡下理智损失（已用）');
      return [];
    }
    var events = C.loseSan(s, C.parseDice(dice), reason);
    events.forEach(function (e) {
      if (e.type === 'san') push('check', '理智 ' + e.before + ' → ' + e.after + '（-' + e.amount + '）');
      if (e.type === 'insanity') {
        danger('【临时疯狂】' + e.insanity.name + '：' + e.insanity.text);
        push('sys', '（持续到本幕结束）');
      }
      if (e.type === 'denial') sys('你拒绝理解刚才发生的事。');
      if (e.type === 'san_zero') endGame('san_zero');
    });
    return events;
  }

  /* ---------- 探索层能力解锁 ----------
   * 能力不占行动位：每次线索变化后静默复查，凑齐 requires 就点亮并播一次揭示。
   * 已点亮的能力记在 st.abilities_known，供 UI 与检定加成读取。 */
  function refreshAbilities() {
    var s = G.st;
    if (!D.abilityOrder) return;
    D.abilityOrder.forEach(function (id) {
      var ab = D.abilities[id];
      if (!ab) return;
      if (s.abilities_known.indexOf(id) >= 0) return;
      if (!C.hasAll(s, ab.requires)) return;
      s.abilities_known.push(id);
      G.seed += 1;
      push('sys', '【能力】' + ab.name + '：' + ab.desc);
      narr(N.pick(ab.reveal, G.seed));
      // 直接清空闲计数，不能再调 progress()（progress → refreshAbilities 会递归）
      s._counters.idle_turns = 0;
    });
  }

  function reqMet(req) {
    if (!req) return true;
    if (req.indexOf('flag:') === 0) return flag(req.slice(5));
    if (D.clues[req]) return C.hasClue(G.st, req);
    // 非线索键：视为引擎内部标记（如 C8_half）
    return flag(req);
  }

  /* 话题是否“已解锁”：线索门槛(req)与道具门槛(requireItem)都满足才对玩家可见。
   * 与 talkTo 内的校验同源，供 UI 过滤对话选项，避免把需要线索的话题提前剧透出来。 */
  function topicUnlocked(t) {
    if (!t) return false;
    if (!reqMet(t.req)) return false;
    if (t.requireItem && !C.hasItem(G.st, t.requireItem)) return false;
    return true;
  }

  function afterTime(minutes) {
    var before = G.st.time.elapsed_minutes;
    var ev = C.advanceTime(G.st, minutes);
    C.syncNpcs(G.st);
    if (ev === 'sheriff_arrived') {
      narr('门厅外传来马蹄和铁器碰撞的声音。有人敲了三下门，很重，很有耐心。');
      narr('警长到了。他进门时带进一股雪味，帽檐上还挂着冰。');
      C.fireTrigger(G.st, 'T4');
      onPhenomenonRise('警长抵达');
    }
    checkSheriffIncident();
    checkPhenomenonAll();
    return ev;
  }

  /* ---------- 现象 ---------- */
  function checkPhenomenonAll() {
    var before = G.st.phenomenon_level;
    var lvl = C.checkPhenomenon(G.st);
    if (lvl > before) onPhenomenonRise('现象升级');
    return lvl;
  }

  function onPhenomenonRise(reason) {
    var lvl = G.st.phenomenon_level;
    if (lvl <= 0) return;
    G.seed += 1;
    var p = D.phenomena[lvl];
    push('sys', '—— 现象等级 ' + lvl + ' · ' + p.name + ' ——');
    danger(N.phenomenonLine(lvl, G.seed));
    if (lvl >= 2) {
      // 矛盾并存：挂锁完好 + 箱子被移动
      if (G.st.rooms.storage.padlock_state === 'locked') {
        G.st.rooms.storage.boxes_moved = true;
      }
    }
    if (p.sanCheck) {
      var res = pushCheck(C.check(G.st, p.sanCheck.skill, p.sanCheck.diff), '抵抗现象');
      if (!res.success) {
        var loss = C.parseDice(p.sanCheck.loss);
        var evs = C.loseSan(G.st, loss, '现象等级 ' + lvl);
        evs.forEach(function (e) {
          if (e.type === 'san') push('check', '理智 ' + e.before + ' → ' + e.after + '（-' + e.amount + '）');
          if (e.type === 'insanity') {
            danger('【临时疯狂】' + e.insanity.name + '：' + e.insanity.text);
            push('sys', '（持续到本幕结束）');
          }
          if (e.type === 'denial') sys('你拒绝理解刚才发生的事。');
          if (e.type === 'san_zero') endGame('san_zero');
        });
      }
    }
  }

  /* ---------- 警长"意外"（§10.3） ---------- */
  function checkSheriffIncident() {
    if (G.st.ended) return;
    if (G.st.time.elapsed_minutes < 200) return;
    if (flag('sheriff_incident')) return;
    if (G.st.rooms.study.slab_removed || G.st.rooms.cellar.ritual_completed) return;
    flag('sheriff_incident', true);
    flag('slab_taken_by_sheriff', true);
    G.st.rooms.study.slab_revealed = false;
    danger('书房方向传来地砖被挪动的声音，一下，两下。然后是靴子走远的声音。');
    narr('你赶到书房时，地砖是掀开的，油布在一边，里面空了。警长站在窗边，背对着你。');
    narr('“这里没什么了。”他说，“回去休息吧。”');
    push('sys', '【石板已被取走 · 闭合路径剩余：仪式】');
    G.st.san = Math.max(0, G.st.san - 1);
    if (G.st.san <= 0) endGame('san_zero');
  }

  /* ---------- 移动 ---------- */
  function canEnter(roomId) {
    var r = D.rooms[roomId];
    if (!r) return { ok: false, why: '那里没有路。' };
    if (roomId === 'study' && G.st.rooms.study.door_locked_from_inside && !flag('door_broken')) {
      return { ok: false, why: '书房的门是从里面插上的。推不开。' };
    }
    // 储藏室允许走到门口（否则锁匠检定无处触发，会死锁）；门内动作另行把守。
    if (roomId === 'dumbwaiter') {
      if (!G.st.rooms.storage.dumbwaiter_accessible && !G.st.rooms.study.bookshelf_backpanel_moved) {
        return { ok: false, why: '你还没找到能通到井道的入口。' };
      }
      if (!G.st.rooms.dumbwaiter.path_cleared) {
        return { ok: false, why: '井道两端还被挡着。得先把遮挡物移开。' };
      }
    }
    if (roomId === 'cellar' && !flag('cellar_found')) {
      // 站在厨房后门就能看见那扇木门
      if (G.st.location === 'kitchen') { flag('cellar_found', true); }
      else return { ok: false, why: '你还没找到通往地下室的路。' };
    }
    // 阁楼：二楼走廊尽头那扇挂锁的门，钥匙在空相框背板里
    if (roomId === 'attic') {
      if (!C.hasItem(G.st, 'attic_key')) {
        return { ok: false, why: '走廊尽头那扇门挂着锁。你还没有钥匙。' };
      }
    }
    // 礼拜堂：在地下室更往里，进过地下室才看得见那道门楣
    if (roomId === 'chapel' && !flag('chapel_found')) {
      if (G.st.location === 'cellar') flag('chapel_found', true);
      else return { ok: false, why: '你还没找到通往礼拜堂的路。' };
    }
    return { ok: true };
  }

  function moveTo(roomId) {
    var s = G.st;
    if (s.ended) return;
    var gate = canEnter(roomId);
    if (!gate.ok) { sys(gate.why); tickIdle(); return; }
    if (roomId === s.location) { sys('你已经在这里了。'); return; }

    var cost = C.travelCost(s, s.location, roomId);
    var from = s.location;
    s.location = roomId;

    if ((from === 'study' && roomId === 'storage') || (from === 'storage' && roomId === 'study') ||
        (from === 'dumbwaiter' || roomId === 'dumbwaiter') ||
        (from === 'cellar' || roomId === 'cellar')) {
      s._counters.scene_switches += 1;
    }

    G.seed += 1;
    push('sys', '—— ' + D.rooms[roomId].name + ' ——');
    if (D.roomEnter[roomId] && !flag('entered_' + roomId)) {
      flag('entered_' + roomId, true);
      narr(D.roomEnter[roomId]);
    }
    N.roomSensory(roomId, G.seed).forEach(narr);

    if (roomId === 'dumbwaiter' && s.phenomenon_level >= 3) {
      danger('井壁上有指甲刮过的声音，一下一下，和你心跳同拍。');
    }
    if (roomId === 'storage' && s.phenomenon_level >= 2) {
      danger('锁还挂着。可是最下面那摞箱子的位置，和你上次看到的不一样。');
      s.rooms.storage.boxes_moved = true;
    }
    if (roomId === 'attic') {
      if (s.phenomenon_level >= 2) {
        danger('你直不起腰。屋脊上有一道影子，比你矮，比你宽，正对着你慢慢站起来。');
      } else {
        narr('阁楼里只有你的脚步和木头的声音。');
      }
    }
    if (roomId === 'chapel') {
      narr('礼拜堂里没有风，可你手里的火苗一直往一个方向偏。');
      if (s.phenomenon_level >= 3) {
        danger('供台上的铜环在你进门那一刻响了一声，像被谁从内侧敲了一下。');
      }
    }
    if (roomId === 'hall') {
      narr('门厅里，警长站在正门边，帽子上还有雪。');
    }
    progress();
    afterTime(cost);
  }

  /* ---------- 搜查 ---------- */
  function searchRoom(roomId) {
    var s = G.st;
    if (s.ended) return;
    roomId = roomId || s.location;
    if (roomId !== s.location) { sys('你不在那里。'); return; }
    var r = s.rooms[roomId];
    if (!r) {
      // 部分房间（门厅/餐厅/客厅/厨房/二楼）没有持久状态，仍应可搜查
      if (!D.rooms[roomId]) { sys('这里没什么可查的。'); tickIdle(); return; }
      r = s.rooms[roomId] = {};
    }

    afterTime(10);
    if (s.ended) return;
    G.seed += 1;

    switch (roomId) {
      case 'study': return searchStudy();
      case 'storage': return searchStorage();
      case 'dining': return searchDining();
      case 'parlor': return searchParlor();
      case 'hall': return searchHall();
      case 'kitchen': return searchKitchen();
      case 'upstairs': return searchUpstairs();
      case 'attic': return searchAttic();
      case 'cellar': return searchCellar();
      case 'chapel': return searchChapel();
      case 'dumbwaiter': return searchDumbwaiter();
      default: sys('这里没什么可查的。');
    }
  }

  function searchStudy() {
    var s = G.st, rs = s.rooms.study;
    if (!rs.searched) {
      rs.searched = true;
      narr('埃德加趴在书桌上，脸偏向门口那一侧。后脑有一处凹陷，血已经凝了。壁炉里的余烬还是温的。');
      narr('门内侧的插销歪了，断口在灯下有一点亮。窗户插销插死，窗框内侧结着霜，霜没有被动过。');
      C.addClue(s, 'C1_door_locked');
      sys('【线索】' + D.clues.C1_door_locked.name + '：' + D.clues.C1_door_locked.text);
      progress();
      return;
    }
    if (!rs.searched2) {
      rs.searched2 = true;
      narr('你又看了一遍房间。旧书和烟草的气味压过了别的味道。');
      narr('书桌左侧第二块地砖的边缘有新撬痕，缝里嵌着一点浅色的粉。书架第三层，有一本书比旁边的都干净。');
      progress();
      return;
    }
    narr('你能看到的都看过了。剩下的要靠问人，或者靠想。');
    tickIdle();
  }

  function searchStorage() {
    var s = G.st, rs = s.rooms.storage;
    if (!flag('padlock_open')) {
      sys('挂锁还挂着。你得先开锁，才能进去翻东西。');
      tickIdle();
      return;
    }
    if (!rs.searched) {
      rs.searched = true;
      narr('储藏室里灰尘分布不均，靠墙一侧的地面明显干净一些。');
      narr('箱子堆最下层的压痕和新位置对不上，地上有两条平行的拖痕，从箱子延伸到墙角。');
      narr('墙角有一块地板颜色比周围深，像长期被什么盖着。');
      C.addClue(s, 'C4_boxes_moved');
      sys('【线索】' + D.clues.C4_boxes_moved.name + '：' + D.clues.C4_boxes_moved.text);
      progress();
      return;
    }
    narr('箱子、拖痕、那块颜色更深的地板。');
    tickIdle();
  }

  function searchDining() {
    var s = G.st;
    // 第一轮：酒杯里的沉淀 → C13
    if (!flag('dining_searched')) {
      flag('dining_searched', true);
      narr('埃德加的酒杯在桌布上压出一个湿圈，圈里有细小的白色沉淀。');
      var res = pushCheck(C.check(s, '侦查', 'regular'), '检查酒杯');
      if (res.success) {
        narr('沉淀没有完全化开——是镇静剂，剂量不小。他离席的时候，药已经起效了。');
        var c13 = C.addClue(s, 'C13_sedative_dosed');
        if (c13) sys('【线索】' + c13.name + '：' + c13.text);
        narr('银餐具摆得整整齐齐，只有一把餐刀被放反了。');
        progress();
        return;
      }
      narr('你看了很久，说不清那是什么。也许只是水垢。');
      narr('银餐具摆得整整齐齐，只有一把餐刀被放反了。');
      tickIdle();
      return;
    }
    // 第二轮：餐具数与在座人数对不上
    if (!flag('dining_second')) {
      flag('dining_second', true);
      narr('你数了一遍餐具。五个人用过餐，桌上却有六副，多出来的那副摆在壁炉这一侧，干干净净。');
      narr('壁炉这一侧的椅子被挪开过，地毯上留下四个浅坑，间距比椅子腿宽。');
      narr('那把放反的餐刀，刀尖对着的不是任何一个座位，是壁炉。');
      progress();
      return;
    }
    narr('桌上的东西还是那些。酒杯的湿圈已经干了，边缘留下一圈更深的痕。');
    tickIdle();
  }

  function searchParlor() {
    var s = G.st;
    if (!C.hasItem(s, 'candle_lighter')) {
      C.addItem(s, 'candle_lighter');
      narr('壁炉架上摆着黄铜打火器。你把它收进大衣口袋。');
      sys('【获得】' + D.items.candle_lighter.name);
      progress();
    } else {
      narr('留声机的唱针停在唱片外圈。角落里那件被黑布罩住的东西，形状像竖琴。');
      tickIdle();
    }
  }

  function searchHall() {
    var s = G.st;
    narr('正门从里面反锁，门闩上落了一层薄灰，没有被碰过的痕迹。');
    if (s.npc_states.sheriff.arrived && !flag('badge_checked')) {
      var res = pushCheck(C.check(s, '神秘学', 'hard'), '观察警长徽章');
      if (res.success) {
        flag('badge_checked', true);
        narr('警长转身时，你看见他徽章背面刻着一个闭环纹样。和你在别处见过的纹路同源。');
        C.addClue(s, 'C10_sheriff_link');
        sys('【线索】' + D.clues.C10_sheriff_link.name + '：' + D.clues.C10_sheriff_link.text);
        progress();
        return;
      }
      narr('他的徽章在灯下反了一下光，你没看清。');
    }
    if (!C.hasClue(s, 'C14_hall_symbol')) {
      // 现象等级 ≥2：灰自己浮出来，不需要检定也能看见
      if (s.phenomenon_level >= 2) {
        narr('地砖的缝里有一层灰浮在上面，跟着气流缓缓转，转成一个断口朝书房的环。');
        var c14b = C.addClue(s, 'C14_hall_symbol');
        if (c14b) sys('【线索】' + c14b.name + '：' + c14b.text);
        progress();
        return;
      }
      var g = pushCheck(C.check(s, '侦查', 'regular'), '检查门厅地砖');
      if (g.success) {
        narr('第三块地砖的缝里嵌着一层灰，被人来回踩过，踩出了一个环。环是断的，缺口正对着书房的门。');
        var c14 = C.addClue(s, 'C14_hall_symbol');
        if (c14) sys('【线索】' + c14.name + '：' + c14.text);
        progress();
        return;
      }
      narr('地砖缝里有些灰，看不出名堂。');
    }
    narr('衣帽架上挂着一件还带雪水的男式大衣，不是埃德加的尺寸。挂钟停着，指针指着十一点零七分。');
    tickIdle();
  }

  function searchKitchen() {
    var s = G.st;
    if (!flag('cellar_found')) {
      flag('cellar_found', true);
      narr('厨房后面有一扇木门，插闩，闩上有一层浮灰。拉开是往下的楼梯。');
      push('sys', '【发现】通往地下室的楼梯已开启。');
      progress();
      return;
    }
    narr('灶上的水壶还温着。挂钩上少了一串钥匙。洗碗池里泡着两只杯子。');
    if (!C.hasClue(s, 'C16_tide_smell')) {
      var res = pushCheck(C.check(s, '侦查', 'regular'), '尝水槽里的水');
      if (res.success) {
        narr('你用手指蘸了一下池里的水，放进嘴里——咸的。不是硬水的涩，是海水的咸。');
        narr('公馆离海四十英里。后门被雪堵了三天，没有人出去过。');
        var c16 = C.addClue(s, 'C16_tide_smell');
        if (c16) sys('【线索】' + c16.name + '：' + c16.text);
        progress();
        return;
      }
      narr('水是凉的。你说不出别的。');
    }
    // 第三轮：已经知道是海水了，可以装一瓶带走
    if (C.hasClue(s, 'C16_tide_smell') && !C.hasItem(s, 'tide_vial')) {
      narr('池底沉着一只拇指大的玻璃瓶，蜡封的，不知道是谁留下的。');
      narr('你把瓶里的水倒掉，重新灌满池里的水，再把蜡按回去。');
      C.addItem(s, 'tide_vial');
      sys('【获得】' + D.items.tide_vial.name);
      progress();
      return;
    }
    tickIdle();
  }

  function searchUpstairs() {
    var s = G.st;
    narr('走廊尽头有一扇挂锁的门。客房 A 的门半开着，床铺整齐，没人睡过。');
    narr('地毯上有一条被踩得发白的路，从楼梯口一直通向那扇挂锁的门。');
    narr('墙上挂着一排家庭照片，最右边那个相框是空的。');

    // 空相框：先是诡异细节，再看就能摸到钥匙
    if (!flag('upstairs_frame_checked')) {
      flag('upstairs_frame_checked', true);
      narr('你取下那个空相框。背面贴着一张纸条，写着“别让她上来”。相框背板的夹层里有一把铁钥匙。');
      if (!C.hasItem(s, 'attic_key')) {
        C.addItem(s, 'attic_key');
        sys('【获得】' + D.items.attic_key.name);
      }
      flag('attic_open', true);
      push('sys', '【发现】阁楼的挂锁可以打开了。');
      progress();
      return;
    }
    // 探索层线索：空相框 + 手抄本 → C15
    if (!C.hasClue(s, 'C15_attic_photo')) {
      if (C.hasItem(s, 'edgar_notes')) {
        narr('你翻到手抄本夹着的那页纸。上面抄着五个名字，第六行被涂掉了，涂痕的形状和相框背后的胶印一样。');
        var c15 = C.addClue(s, 'C15_attic_photo');
        if (c15) sys('【线索】' + c15.name + '：' + c15.text);
        progress();
        return;
      }
      narr('空相框比别的都轻。你把手指伸到背板后面，摸到一层干掉的胶。');
    }
    tickIdle();
  }

  function searchAttic() {
    var s = G.st, ra = s.rooms.attic;
    if (!flag('attic_open')) { sys('挂锁还锁着。'); tickIdle(); return; }
    if (!ra.searched) {
      ra.searched = true;
      narr('阁楼很低，得弯着腰。箱子摞到屋脊，蒙着一层灰，只有最里面那口箱子被人挪开过。');
      narr('墙上钉着一排合影。最右边那张，五个人站成一排，第六个人的位置只剩一片空白，边缘有指甲刮过的白痕。');
      var c15 = C.addClue(s, 'C15_attic_photo');
      if (c15) sys('【线索】' + c15.name + '：' + c15.text);
      progress();
      return;
    }
    if (!ra.listening_done) {
      ra.listening_done = true;
      narr('你把耳朵贴在山墙上。风声之外还有一层更慢的动静，像有人在墙里侧着身子呼吸。');
      var res = pushCheck(C.check(s, '聆听', 'regular'), '听墙里的声音');
      if (res.success) {
        narr('那口气的节奏是四拍一停。你数到第三次的时候，它跟着你数错了一拍。');
        if (!C.hasClue(s, 'C17_cavity_breath')) {
          var c17 = C.addClue(s, 'C17_cavity_breath');
          if (c17) sys('【线索】' + c17.name + '：' + c17.text);
        }
        progress();
        return;
      }
      narr('只有风。你听不出别的。');
      tickIdle();
      return;
    }
    narr('箱子、灰尘、被刮花的那张脸。');
    tickIdle();
  }

  function searchCellar() {
    var s = G.st, rc = s.rooms.cellar;
    if (!rc.searched) {
      rc.searched = true;
      narr('地下室潮湿。墙皮一碰就掉。');
      narr('墙角有一块刻着纹路的铜片，和一小堆灰。地面有粉笔画出的圆环，不完整——缺口大约一掌宽。');
      narr('头顶能听到木头的响动，像有人在楼上慢慢走。');
      progress();
      return;
    }
    if (!C.hasClue(s, 'C17_cavity_breath')) {
      narr('西墙的砖是新的，水泥还没干透，按上去有一点软。');
      var res = pushCheck(C.check(s, '聆听', 'hard'), '听西墙');
      if (res.success) {
        narr('砖缝里有节奏地出气，很慢，和你的呼吸错开半拍。你把掌心贴上去，砖是温的，像隔着一层皮。');
        var c17 = C.addClue(s, 'C17_cavity_breath');
        if (c17) sys('【线索】' + c17.name + '：' + c17.text);
        progress();
        return;
      }
      narr('你听不出什么。只是这里的空气比别处重。');
      tickIdle();
      return;
    }
    narr('圆环的缺口还在那里。灰堆还在那里。西墙的砖还是温的。');
    tickIdle();
  }

  function searchChapel() {
    var s = G.st, rch = s.rooms.chapel;
    if (!rch.searched) {
      rch.searched = true;
      narr('礼拜堂比地下室更往里。地板被踩得发亮，中间磨出一条窄道，直通供台。');
      narr('供台上没有神像，只有一个用铜嵌进石台的闭合圆环。你把手放上去——是温的。');
      narr('地上散着一圈烧到底的蜡烛，只有最东边那支还剩一半，烛泪里混着细沙。');
      if (!C.hasItem(s, 'candle_stub')) {
        C.addItem(s, 'candle_stub');
        sys('【获得】' + D.items.candle_stub.name);
      }
      progress();
      return;
    }
    if (!C.hasItem(s, 'hymn_fragment')) {
      narr('供台下面压着半页纸，边缘烧过，字是深绿色的。');
      C.addItem(s, 'hymn_fragment');
      sys('【获得】' + D.items.hymn_fragment.name);
      if (!C.hasClue(s, 'C18_chapel_hymn')) {
        var c18 = C.addClue(s, 'C18_chapel_hymn');
        if (c18) sys('【线索】' + c18.name + '：' + c18.text);
      }
      progress();
      return;
    }
    if (!rch.altar_touched) {
      rch.altar_touched = true;
      narr('你把手按在铜环上。温度从掌心往里走，走到手腕就停了。');
      narr('屋子安静了一瞬——不是变安静，是所有声音同时往后退了半步。');
      danger('你听见有人在很远的地方，用你的声音念了一句祷词。');
      sanLoss('1D3', '触摸铜环');
      progress();
      return;
    }
    narr('铜环还是温的。烛泪里的沙看久了像在动。');
    tickIdle();
  }

  function searchDumbwaiter() {
    narr('铁梯锈蚀得厉害，但横档上有新鲜的摩擦痕，亮得反光。');
    narr('井壁上有咸腥的水渍，一道一道。底部有干涸的暗色痕迹。');
    tickIdle();
  }

  /* ---------- 破门 ---------- */
  function breakDoor() {
    var s = G.st;
    if (s.ended) return;
    if (flag('door_broken')) { sys('门已经开了。'); return; }
    if (s.location !== 'hall') { sys('书房的门在门厅那一侧。'); return; }

    narr('你们站在书房门外。你敲了三次，没有人应。');
    var res = pushCheck(C.check(s, '力量', 'regular'), '破门');
    afterTime(8);
    if (res.success) {
      flag('door_broken', true);
      s.rooms.study.door_locked_from_inside = false;
      narr('门在第三次撞击时开了。木头裂开的声音很短，然后是插销掉在地上的声音。');
      C.addClue(s, 'C1_door_locked');
      sys('【线索】' + D.clues.C1_door_locked.name + '：' + D.clues.C1_door_locked.text);
      progress();
    } else {
      narr('门纹丝不动。你的肩膀有点麻。');
      danger('屋里传来什么东西倒下的声音。很轻，也可能是错觉。');
      tickIdle();
    }
  }

  /* ---------- 书房专项 ---------- */
  function examineBolt() {
    var s = G.st;
    if (s.location !== 'study') { sys('插销在书房门内侧。'); return; }
    if (C.hasClue(s, 'C2_bolt_direction')) { sys('断口你已经看过了。'); return; }
    afterTime(10);
    var res = pushCheck(C.check(s, '侦查', 'regular'), '检查插销断口');
    if (res.success) {
      C.addClue(s, 'C2_bolt_direction');
      if (!C.hasItem(s, 'bolt_fragment')) {
        C.addItem(s, 'bolt_fragment');
        sys('【获得】' + D.items.bolt_fragment.name);
      }
      narr('插销是从内侧被撞击变形的。断口是挤压的亮痕，没有工具撬动的那种划伤。');
      narr('如果是有人从门外用工具拨动插销，断口会向外翻，而且会留下压痕。这不是。');
      sys('【线索】' + D.clues.C2_bolt_direction.name + '：' + D.clues.C2_bolt_direction.text);
      progress();
    } else {
      narr('断口就在那里，但你分辨不出它是被撬的还是被撞的。');
      tickIdle();
    }
  }

  function examineShelf() {
    var s = G.st, rs = s.rooms.study;
    if (s.location !== 'study') { sys('书架在书房。'); return; }
    if (rs.bookshelf_backpanel_moved) { sys('书架后面的木板已经露出来了。'); return; }
    afterTime(10);
    var res = pushCheck(C.check(s, '侦查', 'regular'), '检查书架');
    if (res.success) {
      rs.bookshelf_backpanel_moved = true;
      C.addClue(s, 'C3_bookshelf_back');
      narr('你抽出那本《湖区航运志》。后面不是墙，是一块木板。木板边缘有手指抠过的痕迹。');
      narr('木板后面是空的——冷空气从缝里渗出来。');
      sys('【线索】' + D.clues.C3_bookshelf_back.name + '：' + D.clues.C3_bookshelf_back.text);
      if (!C.hasItem(s, 'edgar_notes')) {
        C.addItem(s, 'edgar_notes');
        narr('那本书里夹着一叠手抄页，页边有铅笔批注。你把它收起来。');
        sys('【获得】' + D.items.edgar_notes.name);
      }
      progress();
    } else {
      narr('书架有六层，每一层都塞满了书。你看了很久，没看出哪一本不一样。');
      tickIdle();
    }
  }

  function examineFireplace() {
    var s = G.st;
    if (s.location !== 'study') { sys('壁炉在书房。'); return; }
    if (C.hasClue(s, 'C7_ritual_traces')) { sys('余烬你已经查过了。'); return; }
    afterTime(10);
    var res = pushCheck(C.check(s, '侦查', 'regular'), '调查壁炉');
    if (res.success) {
      C.addClue(s, 'C7_ritual_traces');
      if (!C.hasItem(s, 'copper_plate')) {
        C.addItem(s, 'copper_plate');
        sys('【获得】' + D.items.copper_plate.name);
      }
      narr('壁炉里的余烬不是木灰。灰里有没烧透的海草纤维，闻起来有很淡的咸味。');
      narr('炉膛侧壁靠着一块刻纹铜片，边缘被烧过。纹路不像刻上去的，更像被压出来的。');
      sys('【线索】' + D.clues.C7_ritual_traces.name + '：' + D.clues.C7_ritual_traces.text);
      progress();
    } else {
      narr('就是一堆灰。你拨了拨，没看出什么。');
      tickIdle();
    }
  }

  function examineDesk() {
    var s = G.st, rs = s.rooms.study;
    if (s.location !== 'study') { sys('书桌在书房。'); return; }
    if (flag('slab_taken_by_sheriff')) { sys('地砖是掀开的，里面空了。'); return; }
    if (rs.slab_revealed) { sys('暗格已经打开了。'); return; }
    afterTime(15);
    var res = pushCheck(C.check(s, '机械维修', 'regular'), '撬开地砖');
    if (res.success) {
      rs.slab_revealed = true;
      C.addClue(s, 'C6_slab_location');
      narr('书桌左侧第二块地砖被撬起来了。下面是一层油布，油布下面是空的暗格。');
      narr('暗格里有一块东西，裹在油布里。');
      sys('【线索】' + D.clues.C6_slab_location.name + '：' + D.clues.C6_slab_location.text);
      progress();
    } else {
      narr('地砖纹丝不动。你的手指甲缝里塞满了灰。');
      danger('地砖发出一声很脆的响。声音在空房子里传得很远。');
      push('sys', '（地砖出现裂痕。警长会更快注意到书房。）');
      afterTime(5);
      tickIdle();
    }
  }

  function takeSlab() {
    var s = G.st, rs = s.rooms.study;
    if (flag('slab_taken_by_sheriff')) { sys('暗格是空的。'); return; }
    if (!rs.slab_revealed) { sys('你还没找到它。'); return; }
    if (rs.slab_removed) { sys('石板已经在你身上了。'); return; }

    narr('你掀开油布。那块石头比看上去重，表面没有反光。');
    narr('指腹贴上去的时候，纹路像是微微起伏。');
    var res = pushCheck(C.check(s, '神秘学', 'hard'), '理解石板');
    if (res.success) {
      narr('你看懂了那些纹路的意思：它不是门。它是一个缺口的边界。有人一直在试图把它补上。');
      C.loseSan(s, C.parseDice('1D3'), '直视石板');
      push('check', '理智 -1D3');
    } else {
      narr('你盯着那些纹路，纹路也盯着你。你听见自己心跳的声音变得很响。');
      C.loseSan(s, C.parseDice('1D6'), '直视石板');
      push('check', '理智 -1D6');
    }
    if (s.san <= 0) { endGame('san_zero'); return; }

    rs.slab_removed = true;
    C.addItem(s, 'black_slab');
    sys('【获得】' + D.items.black_slab.name + '（' + D.items.black_slab.note + '）');
    push('sys', '【闭合路径 A 已就绪】带出公馆即可闭合。必须在 06:00 暴风雪减弱前离开。');
    progress();
  }

  /* ---------- 储藏室 / 井道 ---------- */
  function openPadlock() {
    var s = G.st;
    if (s.location !== 'storage') { sys('锁在储藏室门上。'); return; }
    if (flag('padlock_open')) { sys('锁已经开了。'); return; }

    if (C.hasItem(s, 'storage_key')) {
      flag('padlock_open', true);
      s.rooms.storage.padlock_state = 'unlocked';
      narr('黄铜钥匙插进去，转了两圈。锁开了。');
      push('sys', '【状态】储藏室已开启。');
      progress();
      return;
    }
    afterTime(8);
    var res = pushCheck(C.check(s, '锁匠', 'hard'), '撬锁');
    if (res.success) {
      flag('padlock_open', true);
      s.rooms.storage.padlock_state = 'picked';
      narr('锁芯转了一下，很轻。锁扣上有几道浅划痕——有人比你更早试过，但没打开。');
      push('sys', '【状态】储藏室已开启。');
      progress();
    } else {
      narr('锁没开。你的手有点抖。');
      danger('金属摩擦的声音在走廊里显得很响。楼下有人停了脚步。');
      afterTime(7);
      tickIdle();
    }
  }

  function moveBoxes() {
    var s = G.st, rs = s.rooms.storage;
    if (s.location !== 'storage') { sys('箱子在储藏室。'); return; }
    if (!flag('padlock_open')) { sys('门还锁着，你进不去。'); return; }
    // 现象等级≥2 时箱子会自己移位（矛盾并存），此时仍需玩家亲手确认井道
    if (rs.boxes_moved && rs.well_revealed) { sys('箱子已经移开了，井道就在那儿。'); return; }
    afterTime(8);
    var already = rs.boxes_moved;
    var res = pushCheck(C.check(s, '力量', 'regular'), '移开箱子');
    if (res.success) {
      rs.boxes_moved = true;
      rs.well_revealed = true;
      if (already) {
        narr('箱子确实已经被挪开了。你蹲下去，掀开那块颜色更深的地板，铁环凉得刺手。');
        narr('下面是一口向下的窄井——送菜井道。铁梯锈得厉害，但横档上有新鲜的摩擦痕。');
      } else {
        narr('你把最下面那摞箱子挪开。后面是一块颜色更深的地板，地板上有一个铁环。');
        narr('掀开铁环，是一口向下的井——送菜井道。铁梯锈得厉害，但横档上有新鲜的摩擦痕。');
      }
      push('sys', '【发现】送菜井道，通往书房。');
      progress();
    } else {
      narr('箱子比看上去重。你只挪动了一点，地上留下一道新的拖痕。');
      danger('楼下传来一声关门的声音。有人注意到楼上的响动。');
      afterTime(7);
      tickIdle();
    }
  }

  function clearPath() {
    var s = G.st, rd = s.rooms.dumbwaiter, rs = s.rooms.study;
    if (rd.path_cleared) { sys('通道已经通了。'); return; }
    if (!rs.bookshelf_backpanel_moved) {
      sys('井道上端还挡着。书房那边书架后面的木板没有移开，你下不去。');
      return;
    }
    if (!s.rooms.storage.well_revealed) {
      sys('井道下端还挡着。储藏室的箱子还压在那块地板上，得先把它们挪开。');
      return;
    }
    rd.path_cleared = true;
    rs.bookshelf_backpanel_moved = true;
    s.rooms.storage.dumbwaiter_accessible = true;
    C.addClue(s, 'C5_dumbwaiter');
    narr('你把书架后面的木板移开。后面是一口窄井，铁梯一直通到下面。');
    narr('井壁上有咸腥的水渍，一道一道。你侧身下去，脚踩到横档的时候，铁锈簌簌往下掉。');
    sys('【线索】' + D.clues.C5_dumbwaiter.name + '：' + D.clues.C5_dumbwaiter.text);
    push('sys', '【密室解法】凶手没有走门。他走的是这条路。');
    progress();
    checkPhenomenonAll();
  }

  /* ---------- 对话 ---------- */
  /* 每次询问至少形成两条对话：地点问候（每地点首次）或情境开场 + 本次回答。
   * 开场白同样经泄密审计，不能越权说出真相。 */
  var NPC_OPENERS = {
    victor: ['（他抬眼看了你一下，又低回去。）', '（他把杯子往桌心推了推。）'],
    elena: ['（她停下手里的动作，看着你。）', '（她侧过身，像是在等一句简短的话。）'],
    hobbes: ['（他扶了扶眼镜。）', '（他把手里的药箱放稳。）'],
    ruth: ['（她停下脚步，攥着围裙。）', '（她低声应了一声，等你说下去。）'],
    sheriff: ['（他抬眼，笔尖悬在本子上。）', '（他把手按在帽檐上，等你开口。）']
  };

  function talkTo(npcId, topicId) {
    var s = G.st;
    if (s.ended) return;
    var npc = D.npcs[npcId];
    if (!npc) { sys('这里没有这个人。'); return; }

    var state = s.npc_states[npcId];
    if (npcId === 'sheriff' && !state.arrived) { sys('警长还没到。'); return; }
    if (state.location !== s.location) {
      sys(npc.short + '不在这里。' + (state.location === 'outside' ? '（他还在路上）' : '（' + (D.rooms[state.location] ? D.rooms[state.location].name : '别处') + '）'));
      return;
    }

    // 分地点问候：同一 NPC 在不同房间说的第一句话不同，每地点只出现一次
    var behavior = (D.npcLocationBehavior && D.npcLocationBehavior[npcId] || {})[s.location];
    var opened = false;
    if (behavior && behavior.greet) {
      state.greeted = state.greeted || [];
      if (state.greeted.indexOf(s.location) < 0) {
        state.greeted.push(s.location);
        G.seed += 1;
        var g = N.npcLine(npcId, behavior.greet, G.seed);
        push('dialogue', g.text, npc.name);
        opened = true;
      }
    }
    // 非首次问候时补一条情境开场，确保每次询问至少形成两条对话（开场 + 回答）
    if (!opened) {
      var pool = NPC_OPENERS[npcId] || ['（他看了你一眼。）'];
      G.seed += 1;
      var op = N.npcLine(npcId, N.pick(pool, G.seed), G.seed);
      push('dialogue', op.text, npc.name);
    }

    var topic = null;
    if (topicId) {
      topic = npc.topics.filter(function (t) { return t.id === topicId; })[0];
    } else {
      topic = npc.topics.filter(function (t) { return reqMet(t.req); })[0];
    }
    if (!topic) {
      G.seed += 1;
      var line = N.npcLine(npcId, '（他想了想，没有回答。）', G.seed);
      push('dialogue', line.text, npc.name);
      tickIdle();
      return;
    }

    if (!reqMet(topic.req)) {
      G.seed += 1;
      push('dialogue', N.deflect(npcId, G.seed), npc.name);
      push('sys', '（你需要先掌握某些东西，才能问到这个层面。）');
      tickIdle();
      return;
    }
    if (topic.requireItem && !C.hasItem(s, topic.requireItem)) {
      push('sys', '（你得先把东西拿出来给他看。）');
      tickIdle();
      return;
    }

    afterTime(5);
    G.seed += 1;
    var picked = N.pick(topic.lines, G.seed);
    var out = N.npcLine(npcId, picked, G.seed);
    push('dialogue', out.text, npc.name);
    if (out.replaced) sys('（他的回答绕开了你的问题。）');

    if (topic.grants) {
      var cl = C.addClue(s, topic.grants);
      if (cl) {
        sys('【线索】' + cl.name + '：' + cl.text);
      }
    }
    if (topic.slip) {
      state.slip_triggered = true;
      flag('C8_half', true);
      narr('（他说到一半停住了，像是意识到自己说漏了什么。）');
      if (C.hasClue(s, 'C5_dumbwaiter')) {
        var c8 = C.addClue(s, 'C8_victor_argument');
        if (c8) sys('【线索】' + c8.name + '：' + c8.text);
      } else {
        push('sys', '（他改口改得太快了。如果你能证明那条路存在，这句话就是破口。）');
      }
    }
    if (topic.safety) {
      state.safety_established = true;
      state.trust += 2;
      flag('safety', true);
      push('sys', '（露丝的肩膀松下来了一点。）');
    }
    if (npcId === 'elena' && topic.id === 'e_affair') {
      state.affair_admitted = true;
    }
    if (npcId === 'ruth' && topic.id === 'r_key') {
      if (C.addItem(s, 'storage_key')) {
        sys('【获得】' + D.items.storage_key.name);
        push('sys', '【状态】可直接开储藏室的门，不必撬锁。');
      }
    }
    if (npcId === 'hobbes' && (topic.id === 'h_plate' || topic.id === 'h_ritual')) {
      state.ritual_knowledge_shared = true;
      flag('hobbes_knowledge', true);
    }
    progress();
    checkPhenomenonAll();
  }

  /* ---------- 质询：按数值判定，同一问题的不同答案 ---------- */
  function interrogate(npcId, topicId) {
    var s = G.st;
    if (s.ended) return;
    var npc = D.npcs[npcId];
    var cfg = D.interrogation && D.interrogation[npcId];
    if (!npc || !cfg) { sys('这里没有值得质询的人。'); return; }
    var state = s.npc_states[npcId];
    if (npcId === 'sheriff' && !state.arrived) { sys('警长还没到。'); return; }
    if (state.location !== s.location) {
      sys(npc.short + '不在这里。');
      return;
    }
    var rule = cfg[topicId] || cfg.default;
    var res = C.check(s, rule.skill, rule.diff || 'hard');
    pushCheck(res, '质询·' + rule.skill);
    if (typeof rule.trust === 'number') state.trust = (state.trust || 0) + rule.trust;
    G.seed += 1;
    var pool = res.success ? rule.success : rule.fail;
    var picked = N.pick(pool, G.seed);
    var out = N.npcLine(npcId, picked, G.seed);
    push('dialogue', out.text, npc.name);
    if (out.replaced) sys('（他的回答绕开了你的问题。）');

    s.interrogation_log.push({
      npc: npcId, topic: topicId || 'default', skill: rule.skill,
      diff: rule.diff || 'hard', roll: res.roll, target: res.target, success: res.success
    });

    if (res.success && rule.grant) {
      var cl = C.addClue(s, rule.grant);
      if (cl) sys('【线索】' + cl.name + '：' + cl.text);
      if (npcId === 'hobbes' && rule.grant.indexOf('C11') === 0) {
        state.ritual_knowledge_shared = true;
        flag('hobbes_knowledge', true);
      }
      if (npcId === 'hobbes' && rule.grant === 'C12_teaching') {
        state.ritual_knowledge_shared = true;
        flag('hobbes_knowledge', true);
      }
    }
    if (rule.flag) flag(rule.flag, res.success);
    if (res.success) progress(); else tickIdle();
    afterTime(5);
    checkPhenomenonAll();
  }

  /* ---------- 推理：组合已知线索 ---------- */
  function deduce(id) {
    var s = G.st;
    if (s.ended) return;
    var d = typeof id === 'string' ? D.deductions[id] : null;
    if (!d && typeof id === 'object' && id && id.id) d = D.deductions[id.id];
    if (!d) { sys('这些线索凑不出一条合理的推论。再想想它们之间有没有关系。'); tickIdle(); return; }
    if (C.hasDeduction(s, id)) { sys('这个推论你已经想到了。'); return; }
    var missing = d.requires.filter(function (cid) { return !C.hasClue(s, cid); });
    if (missing.length) {
      sys('还不够。你还缺：' + missing.map(function (cid) { return '「' + D.clues[cid].name + '」'; }).join('、') + '。');
      tickIdle();
      return;
    }
    s.deductions_known.push(id);
    if (d.mark) flag(d.mark, true);
    push('sys', '【推理】' + d.name);
    d.text.forEach(function (line) { narr(line); });
    if (d.grant) {
      var cl = C.addClue(s, d.grant);
      if (cl) sys('【线索】' + cl.name + '：' + cl.text);
    }
    progress();
    sys('（新的推论已在推理栏点亮。用按钮或输入「质询某人」推进调查。）');
  }

  /* ---------- 推理框：按所选线索集合匹配推理（顺序无关） ---------- */
  /* 供推理对话框调用：玩家拖入两条以上线索后，判断能否构成一条合理推论。
   * 优先精确集合；否则取「所需线索全被选中」且所需条数最多的一条（越深越具体）。
   * 只做确定性匹配，不改变既有 deduce(id) 的解锁语义。 */
  function matchDeduction(ids) {
    if (!ids || ids.length < 2) return null;
    var exact = null, best = null;
    D.deductionOrder.forEach(function (id) {
      var d = D.deductions[id];
      if (!d || !d.requires) return;
      var all = d.requires.every(function (c) { return ids.indexOf(c) >= 0; });
      if (!all) return;
      if (d.requires.length === ids.length && !exact) exact = id;
      if (!best || d.requires.length > D.deductions[best].requires.length) best = id;
    });
    return exact || best;
  }

  /* ---------- 使用道具 ---------- */
  function useItem(itemId, targetNpcId) {
    var s = G.st;
    if (!C.hasItem(s, itemId)) { sys('你身上没有这个。'); return; }
    var item = D.items[itemId];

    if (!targetNpcId) {
      sys('（' + item.name + '：' + item.desc + '）');
      return;
    }
    var npc = D.npcs[targetNpcId];
    if (!npc) { sys('这里没有这个人。'); return; }
    var state = s.npc_states[targetNpcId];
    if (targetNpcId === 'sheriff' && !state.arrived) { sys('警长还没到。'); return; }
    if (state.location !== s.location) { sys(npc.short + '不在这里。'); return; }

    if (itemId === 'copper_plate' && targetNpcId === 'hobbes') {
      return talkTo('hobbes', 'h_plate');
    }
    if (itemId === 'bolt_fragment' && targetNpcId === 'hobbes') {
      return talkTo('hobbes', 'h_bolt');
    }
    if (itemId === 'bolt_fragment' && targetNpcId === 'victor') {
      return talkTo('victor', 'v_bolt');
    }
    if (itemId === 'black_slab' && targetNpcId === 'sheriff') {
      narr('警长看着你手里的东西。他的表情没有变，但他的手先动了。');
      push('dialogue', '“把它放下。”', npc.name);
      state.suspicion += 2;
      flag('showed_slab_to_sheriff', true);
      return;
    }
    // 赞美诗残页：教团出身的人认得它
    if (itemId === 'hymn_fragment' && targetNpcId === 'hobbes') {
      if (flag('hobbes_hymn_shown')) {
        push('dialogue', '“你已经问过了。”他说，“那半页纸不会再多出字来。”', npc.name);
        return;
      }
      flag('hobbes_hymn_shown', true);
      narr('霍布斯接过那半页纸，指腹在边缘的烧痕上停了一下。');
      push('dialogue', '“这是第七段。我们唱到最后一句就停了，因为后面那半句没人敢写下来。”', npc.name);
      push('dialogue', '“写在下面的人，名字都会被划掉。你手上那张合影就是。”', npc.name);
      C.addClue(s, 'C18_chapel_hymn');
      sys('【线索】' + D.clues.C18_chapel_hymn.name + '：' + D.clues.C18_chapel_hymn.text);
      state.suspicion = (state.suspicion || 0) + 1;
      return;
    }
    if (itemId === 'storage_key' && s.location === 'storage') {
      return openPadlock();
    }
    if (itemId === 'seaweed_ash' && s.location === 'cellar') {
      sys('（灰要沿环撒一圈。你得先知道完整的步骤。）');
      return;
    }
    G.seed += 1;
    push('dialogue', N.deflect(targetNpcId, G.seed), npc.name);
  }

  /* ---------- 闭合 ---------- */
  function completeRitual() {
    var s = G.st;
    if (s.location !== 'cellar') { sys('仪式要在那个圆环里做。'); return; }
    if (s.rooms.cellar.ritual_completed) { sys('圆环已经闭合了。'); return; }

    var ctx = { hobbes_knowledge_obtained: flag('hobbes_knowledge') };
    // 有那瓶海水就倒进灰圈，省掉意志检定（道具一次性）
    var useTide = C.hasItem(s, 'tide_vial');
    if (useTide) ctx.has_tide_vial = true;
    var res = C.closeSupernaturalLayer(s, 'complete_ritual_in_cellar', ctx);
    if (!res.ok) {
      if (res.reason === 'no_knowledge') {
        sys('你不知道该怎么做。铜片、灰、顺序——少一样都不行。');
      } else if (res.reason === 'will_failed') {
        pushCheck(res.check, '守住念头');
        narr('火点起来了。灰开始发热。');
        danger('你脑子里有东西在说话，很有耐心，一直在说“再等一下就好”。');
        narr('你退了一步。火灭了。');
        C.loseSan(s, C.parseDice('1D3'), '仪式失败');
        push('check', '理智 -1D3');
        if (s.san <= 0) endGame('san_zero');
        afterTime(10);
        return;
      } else {
        sys('条件不满足：' + res.reason);
      }
      tickIdle();
      return;
    }
    if (useTide) {
      C.removeItem(s, 'tide_vial');
      narr('你把那瓶海水倒进灰圈。灰吸了水，忽然沉下去，把缺口咬住了——你不需要再按住什么。');
    } else {
      pushCheck(res.check, '守住念头');
    }
    narr('铜片压住缺口。灰沿环撒下。你点火。');
    narr('火很小，但灰开始发热，一圈一圈，像有人在地上画了一条亮线。');
    narr('圆环闭合的那一刻，整栋房子安静下来——不是没有声音，是所有的声音同时停了。');
    afterTime(10);
    endGame('ritual');
  }

  function carryOut() {
    var s = G.st;
    if (!s.rooms.study.slab_removed) { sys('你身上没有可以带出去的东西。'); return; }
    if (s.location !== 'hall') { sys('大门在门厅。'); return; }
    var res = C.closeSupernaturalLayer(s, 'carry_slab_outside', {});
    if (!res.ok) {
      if (res.reason === 'too_late') sys('天已经亮了。雪停了。这个时候走出去，什么都不算闭合。');
      else sys('条件不满足。');
      return;
    }
    s.endingCode = res.code;
    narr('你穿上大衣，把那个东西裹在里面，拉开门。');
    endGame('carry');
  }

  function accuse() {
    var s = G.st;
    if (!C.canAccuse(s)) {
      var missing = D.sufficiency.accuse.filter(function (id) { return !C.hasClue(s, id); });
      sys('你的推理还缺东西。' + missing.map(function (id) { return '「' + D.clues[id].name + '」'; }).join('、') + '。');
      tickIdle();
      return;
    }
    s.accused = true;
    narr('你把这个晚上重新讲了一遍。从插销的断口讲起，讲到那口井，讲到谁在什么时候不在这张桌子旁边。');
    narr('讲完的时候，房间里没有人说话。');
    if (s.npc_states.victor.location === s.location) {
      push('dialogue', '（他把杯子放下，放得很轻）……你错了。', '维克多·格雷夫斯');
      narr('他没有站起来。他只是看着桌面，看了很久。');
    }
    // 若仍有闭合手段，允许继续收束；否则就此结案
    if (C.canCarry(s) || C.canRitual(s)) {
      push('sys', '【指认成立】真相已经摆出来了。但你手里还有那个东西——你可以选择怎么处置它。');
      progress();
      return;
    }
    endGame('accuse');
  }

  /* ---------- 结局 ---------- */
  function endGame(reason) {
    var s = G.st;
    if (s.ended) return;
    s.ended = true;

    var key;
    if (reason === 'san_zero') key = 'worst';
    else if (reason === 'carry') key = (s.accused ? 'closed_carry' : 'closed_carry');
    else if (reason === 'ritual') key = (s.accused ? 'closed_ritual' : 'closed_ritual');
    else if (reason === 'accuse') key = C.decideEnding(s, reason);
    else key = C.decideEnding(s, reason);

    // 只闭合未指认 → 部分闭合
    if ((reason === 'carry' || reason === 'ritual') && !s.accused) key = 'partial';
    s.ending = key;
    var e = D.endings[key] || D.endings.partial;
    push('end', '—— ' + e.name + ' ——');
    e.text.forEach(function (l) { if (l) push('end', l); else push('narr', ''); });
    push('sys', '用时 ' + s.time.elapsed_minutes + ' 分钟 · 现象等级 ' + s.phenomenon_level +
      ' · 线索 ' + s.clues_known.length + '/' + D.clueOrder.length + ' · 理智 ' + s.san);
    push('sys', '（本局结束。刷新页面可重新开始。）');
  }

  function waitTime(minutes) {
    var s = G.st;
    if (s.ended) return;
    minutes = minutes || 15;
    narr('你等了一会儿。');
    afterTime(minutes);
    if (s.ended) return;
    if (s.time.elapsed_minutes >= D.config.stormWeakensAt) {
      narr('窗外的雪小了。天边有一点灰。');
      endGame('timeout');
    }
  }

  /* ---------- 可用动作 ---------- */
  function actions() {
    var s = G.st, out = [];
    if (!s) return out;
    if (s.ended) return [{ id: 'restart', label: '重新开始', kind: 'danger' }];

    var here = s.location;

    // 移动
    var links = D.rooms[here] ? D.rooms[here].links : {};
    Object.keys(links).forEach(function (rid) {
      var gate = canEnter(rid);
      out.push({
        id: 'move:' + rid, label: '前往' + D.rooms[rid].name,
        kind: 'move', disabled: !gate.ok, hint: gate.ok ? '' : gate.why
      });
    });

    // 场景专项
    if (here === 'hall' && !flag('door_broken')) {
      out.push({ id: 'break_door', label: '撞开书房门', kind: 'k' });
    }
    if (here === 'study') {
      out.push({ id: 'search', label: '搜查书房', kind: 'k' });
      if (!C.hasClue(s, 'C2_bolt_direction')) out.push({ id: 'examine_bolt', label: '检查插销断口', kind: 'k' });
      if (!s.rooms.study.bookshelf_backpanel_moved) out.push({ id: 'examine_shelf', label: '检查书架第三层', kind: 'k' });
      if (!C.hasClue(s, 'C7_ritual_traces')) out.push({ id: 'examine_fireplace', label: '调查壁炉', kind: 'k' });
      if (!s.rooms.study.slab_revealed && !flag('slab_taken_by_sheriff')) out.push({ id: 'examine_desk', label: '撬开书桌左侧第二块地砖', kind: 'k' });
      if (s.rooms.study.slab_revealed && !s.rooms.study.slab_removed && !flag('slab_taken_by_sheriff')) out.push({ id: 'take_slab', label: '取出那块石头', kind: 'k' });
    }
    if (here === 'storage') {
      out.push({ id: 'search', label: '搜查储藏室', kind: 'k' });
      if (!flag('padlock_open')) out.push({ id: 'open_padlock', label: '开锁', kind: 'k' });
      if (!s.rooms.storage.well_revealed) out.push({ id: 'move_boxes', label: '移开最下面那摞箱子', kind: 'k' });
    }
    if (here === 'study' || here === 'storage') {
      if (!s.rooms.dumbwaiter.path_cleared && s.rooms.study.bookshelf_backpanel_moved && s.rooms.storage.well_revealed) {
        out.push({ id: 'clear_path', label: '移开两端遮挡，打通井道', kind: 'k' });
      }
    }
    if (here === 'dumbwaiter' && !C.hasClue(s, 'C5_dumbwaiter')) {
      out.push({ id: 'clear_path', label: '确认井道可通行', kind: 'k' });
    }
    if (here === 'dining' || here === 'parlor' || here === 'hall' || here === 'kitchen' ||
        here === 'upstairs' || here === 'cellar' || here === 'attic' || here === 'chapel') {
      out.push({ id: 'search', label: '搜查' + D.rooms[here].name, kind: 'k' });
    }

    // 对话改由「在场人物」横排按钮进入 NPC 弹窗，动作栏不再列询问/质询。
    // 不在场：给出可前往的位置，避免"找不到人"卡住
    var offered = {};
    out.forEach(function (a) { if (a.id.indexOf('move:') === 0) offered[a.id.slice(5)] = true; });
    D.npcOrder.forEach(function (id) {
      var npc = D.npcs[id];
      var loc = s.npc_states[id].location;
      if (loc === s.location || loc === 'outside' || !D.rooms[loc]) return;
      if (id === 'sheriff' && !s.npc_states[id].arrived) return;
      if (offered[loc]) {
        // 该房间已有移动按钮，补上人物提示
        out.forEach(function (a) {
          if (a.id === 'move:' + loc) a.label = '前往' + D.rooms[loc].name + '（' + npc.short + '在）';
        });
        return;
      }
      out.push({
        id: 'noop', label: npc.short + '在' + D.rooms[loc].name, kind: 'move', disabled: true,
        hint: '不与你相邻，先走到附近'
      });
    });

    // 收束
    if (C.canAccuse(s)) out.push({ id: 'accuse', label: '指认凶手（本格解答）', kind: 'danger' });
    if (here === 'cellar' && !s.rooms.cellar.ritual_completed &&
        (C.hasClue(s, 'C11_ritual_steps') || flag('hobbes_knowledge'))) {
      out.push({ id: 'ritual', label: '在圆环里完成封闭仪式', kind: 'danger' });
    }
    if (here === 'hall' && s.rooms.study.slab_removed && s.time.elapsed_minutes < D.config.stormWeakensAt) {
      out.push({ id: 'carry_out', label: '裹好石板，走出大门', kind: 'danger' });
    }

    out.push({ id: 'wait', label: '等待（15 分钟）', kind: 'move' });
    return out;
  }

  function doAction(id) {
    var s = G.st;
    if (!s) return drain();
    if (s.ended && id !== 'restart') { sys('本局已经结束了。'); return drain(); }

    if (id.indexOf('move:') === 0) moveTo(id.slice(5));
    else if (id.indexOf('talk:') === 0) talkTo(id.slice(5));
    else if (id.indexOf('interrogate:') === 0) interrogate(id.slice(12));
    else if (id.indexOf('deduce:') === 0) deduce(id.slice(7));
    else if (id === 'search') searchRoom();
    else if (id === 'break_door') breakDoor();
    else if (id === 'examine_bolt') examineBolt();
    else if (id === 'examine_shelf') examineShelf();
    else if (id === 'examine_fireplace') examineFireplace();
    else if (id === 'examine_desk') examineDesk();
    else if (id === 'take_slab') takeSlab();
    else if (id === 'open_padlock') openPadlock();
    else if (id === 'move_boxes') moveBoxes();
    else if (id === 'clear_path') clearPath();
    else if (id === 'ritual') completeRitual();
    else if (id === 'carry_out') carryOut();
    else if (id === 'accuse') accuse();
    else if (id === 'wait') waitTime(15);
    else if (id === 'noop') sys('那边不通。');
    else sys('这个行动没有效果。');

    return drain();
  }

  /* ---------- 自由输入解析 ---------- */
  /* 房间口语别名：玩家不会说「二楼走廊」，只会说「二楼」/「楼上」 */
  var ROOM_ALIAS = {
    upstairs: ['二楼', '楼上', '走廊', '二楼走廊'],
    storage: ['储藏室', '储藏间', '储物间'],
    cellar: ['地下室', '地窖', '地库'],
    dumbwaiter: ['井道', '通道', '暗道'],
    study: ['书房', '书房里'],
    hall: ['门厅', '玄关', '大厅'],
    dining: ['餐厅', '饭厅'],
    parlor: ['客厅', '起居室'],
    kitchen: ['厨房'],
    attic: ['阁楼', '顶楼', '三楼'],
    chapel: ['礼拜堂', '小教堂', '祈祷室']
  };

  function findRoom(text) {
    var best = null;
    Object.keys(D.rooms).forEach(function (id) {
      var names = [D.rooms[id].name].concat(ROOM_ALIAS[id] || []);
      names.forEach(function (n) {
        if (text.indexOf(n) >= 0) {
          if (!best || n.length > best.len) best = { id: id, len: n.length };
        }
      });
    });
    return best ? best.id : null;
  }

  function findNpc(text) {
    var best = null;
    // 优先取动词后面紧跟的那个人名：「问伊莲娜 你和维克多是什么关系」应命中伊莲娜
    var addr = text.match(/(?:问|询问|对|向|跟|和|找|告诉)\s*([^\s，,。]{2,6})/);
    if (addr) {
      D.npcOrder.forEach(function (id) {
        var n = D.npcs[id];
        [n.short, n.name].forEach(function (k) {
          if (addr[1].indexOf(k) === 0 && (!best || k.length > best.len)) best = { id: id, len: k.length };
        });
      });
      if (best) return best.id;
    }
    D.npcOrder.forEach(function (id) {
      var n = D.npcs[id];
      [n.short, n.name].forEach(function (k) {
        if (text.indexOf(k) >= 0) {
          if (!best || k.length > best.len) best = { id: id, len: k.length };
        }
      });
    });
    return best ? best.id : null;
  }

  function findItem(text) {
    for (var id in D.items) {
      if (text.indexOf(D.items[id].name) >= 0) return id;
    }
    if (text.indexOf('铜片') >= 0) return 'copper_plate';
    if (text.indexOf('断片') >= 0 || text.indexOf('插销') >= 0) return 'bolt_fragment';
    if (text.indexOf('石板') >= 0 || text.indexOf('石头') >= 0) return 'black_slab';
    if (text.indexOf('钥匙') >= 0) return 'storage_key';
    return null;
  }

  function matchTopic(npcId, text) {
    var npc = D.npcs[npcId];
    if (!npc) return null;
    for (var i = 0; i < npc.topics.length; i++) {
      var t = npc.topics[i];
      for (var j = 0; j < t.keys.length; j++) {
        if (text.indexOf(t.keys[j]) >= 0) return t.id;
      }
    }
    return null;
  }

  function parseCommand(raw) {
    var s = G.st;
    if (!s) return drain();
    var text = String(raw || '').trim();
    if (!text) return drain();
    player(text);

    if (/^(状态|属性|面板|info)$/i.test(text)) {
      sys('时间 ' + s.time.current + ' · 位置 ' + D.rooms[s.location].name +
          ' · 现象 ' + s.phenomenon_level + ' · 理智 ' + s.san + ' · 线索 ' + s.clues_known.length + ' 条');
      return drain();
    }
    if (/^(线索|线索列表|clues)$/i.test(text)) {
      if (!s.clues_known.length) sys('你还没有确认任何线索。');
      s.clues_known.forEach(function (id) { sys('· ' + D.clues[id].name); });
      return drain();
    }
    if (/^(推理|推理列表|deductions)$/i.test(text)) {
      if (!s.deductions_known.length) sys('你还没有形成任何推论。右侧「推理」栏可以组合线索。');
      s.deductions_known.forEach(function (id) { sys('· ' + D.deductions[id].name); });
      return drain();
    }

    // 质询 / 推理（须在普通「询问」分支之前处理）
    var q = /^(?:质询|逼问|审问)\s*(?:维克多|伊莲娜|霍布斯|露丝|警长)?\s*(.*)$/.exec(text);
    if (q) {
      var qnpc = findNpc(text) || (C.npcsHere(s).length === 1 ? C.npcsHere(s)[0] : null);
      var qtopic = null;
      if (qnpc) qtopic = matchTopic(qnpc, q[1] || '');
      if (qnpc) { interrogate(qnpc, qtopic); return drain(); }
      sys('这里没有人可以质询。');
      return drain();
    }
    var dm = /^(?:推理|想到|组合|推论)\s*(.+)$/.exec(text);
    if (dm) {
      var name = dm[1];
      var did = null;
      D.deductionOrder.forEach(function (id) {
        if (D.deductions[id].name.indexOf(name) >= 0 || name.indexOf(D.deductions[id].name) >= 0) did = id;
      });
      if (did) { deduce(did); return drain(); }
      sys('你想到了什么？试试在右侧推理栏点一个组合。');
      return drain();
    }
    if (/^(物品|背包|道具)$/i.test(text)) {
      if (!s.inventory.length) sys('你身上什么都没有。');
      s.inventory.forEach(function (id) { sys('· ' + D.items[id].name + '：' + D.items[id].note); });
      return drain();
    }

    // 出示 / 使用
    var useM = /(出示|拿出|给|展示|使用)/.exec(text);
    if (useM) {
      var it = findItem(text);
      var np = findNpc(text);
      // 房间里只有一个人时，直接对他出示，不必再打名字
      if (it && !np) {
        var here = C.npcsHere(s);
        if (here.length === 1) np = here[0];
      }
      if (it) return (useItem(it, np), drain());
    }

    // 询问
    if (/^(问|询问|对话|和|跟|找)/.test(text) || /说|谈谈/.test(text)) {
      var npc = findNpc(text);
      if (npc) {
        var tid = matchTopic(npc, text);
        talkTo(npc, tid);
        return drain();
      }
    }

    // 移动
    if (/^(去|前往|走到|进入|回|上|下|离开)/.test(text)) {
      var rid = findRoom(text);
      if (rid) { moveTo(rid); return drain(); }
      sys('你要去哪里？可以说：去书房 / 去储藏室 / 去地下室。');
      return drain();
    }

    // 收束动作（必须早于「拿/取」等宽泛前缀）
    if (/^(指认|凶手是|我知道是谁|揭穿)/.test(text)) return (accuse(), drain());
    if (/^(仪式|封闭|闭合|封印)/.test(text)) return (completeRitual(), drain());
    if (/(完成|做|进行|执行|开始|举行)(那个|这个)?(仪式|封闭|封印)/.test(text)) return (completeRitual(), drain());
    if (/^(撞|破门|踹)/.test(text)) return (breakDoor(), drain());
    if (/^(离开|走|出门|出去|带出)/.test(text)) return (carryOut(), drain());
    if (/^(等|等待|过一会|休息)/.test(text)) return (waitTime(15), drain());

    // 具体动作（先于宽泛的「搜查」前缀，否则「移开箱子」会被吞）
    if (/开锁|撬锁|解锁|开挂锁|撬挂锁/.test(text)) return (openPadlock(), drain());
    if (/移开箱子|搬开箱子|挪开箱子|移箱子|搬箱子|移开箱|挪箱/.test(text)) return (moveBoxes(), drain());
    if (/清空井道|清理井道|打通井道|进井道|下井道|钻井道|爬井道/.test(text)) return (clearPath(), drain());

    // 搜查
    if (/^(搜|查|观察|检查|看看|调查|翻|撬|移|搬|清)/.test(text)) {
      if (/插销|断口|门内侧/.test(text)) return (examineBolt(), drain());
      if (/书架|背板|后面/.test(text)) return (examineShelf(), drain());
      if (/壁炉|炉膛|灰/.test(text)) return (examineFireplace(), drain());
      if (/地砖|地板|书桌|暗格/.test(text)) return (examineDesk(), drain());
      if (/箱子|箱/.test(text)) return (moveBoxes(), drain());
      if (/锁|挂锁/.test(text)) return (openPadlock(), drain());
      if (/井道|通道|井/.test(text)) return (clearPath(), drain());
      var rr = findRoom(text);
      if (rr) { moveTo(rr); return drain(); }
      searchRoom();
      return drain();
    }

    if (/^(拿|取|捡|收)/.test(text)) {
      if (/石板|石头/.test(text)) return (takeSlab(), drain());
      sys('这里没有能拿走的东西。');
      return drain();
    }

    sys('这个行动没有效果。可以试试：去书房 / 搜查 / 询问维克多 / 出示铜片 / 状态。');
    tickIdle();
    return drain();
  }

  GM.game = {
    start: start,
    get state() { return G.st; },
    actions: actions,
    doAction: doAction,
    parseCommand: parseCommand,
    talkTo: talkTo,
    topicUnlocked: topicUnlocked,
    interrogate: interrogate,
    deduce: deduce,
    matchDeduction: matchDeduction,
    useItem: useItem,
    moveTo: moveTo,
    searchRoom: searchRoom,
    examineBolt: examineBolt,
    examineShelf: examineShelf,
    examineFireplace: examineFireplace,
    examineDesk: examineDesk,
    takeSlab: takeSlab,
    openPadlock: openPadlock,
    moveBoxes: moveBoxes,
    clearPath: clearPath,
    breakDoor: breakDoor,
    completeRitual: completeRitual,
    carryOut: carryOut,
    accuse: accuse,
    endGame: endGame,
    waitTime: waitTime,
    drain: drain,
    canEnter: canEnter,
    refreshAbilities: refreshAbilities,
    sanLoss: sanLoss,
    searchAttic: searchAttic,
    searchChapel: searchChapel
  };
})(typeof window !== 'undefined' ? window : globalThis);
