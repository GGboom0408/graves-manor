/* 引擎 · 探索（移动 / 搜查 / 破门 / 专项检视 / 井道）
 * 场景与物件的交互全部在这里；只产出事件，不碰 UI。
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var D = GM.DATA, C = GM.core, N = GM.narrator;
  var E = GM.eng = GM.eng || {};
  var R = GM.rt, G = R.G;
  var push = R.push, narr = R.narr, sys = R.sys, danger = R.danger, player = R.player;
  var pushCheck = R.pushCheck, drain = R.drain, flag = R.flag;
  var progress = R.progress, tickIdle = R.tickIdle, afterTime = R.afterTime;
  var checkPhenomenonAll = R.checkPhenomenonAll, sanLoss = R.sanLoss;
  var endGame = R.endGame;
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

  E.canEnter = canEnter;
  E.moveTo = moveTo;
  E.searchRoom = searchRoom;
  E.searchStudy = searchStudy;
  E.searchStorage = searchStorage;
  E.searchDining = searchDining;
  E.searchParlor = searchParlor;
  E.searchHall = searchHall;
  E.searchKitchen = searchKitchen;
  E.searchUpstairs = searchUpstairs;
  E.searchAttic = searchAttic;
  E.searchCellar = searchCellar;
  E.searchChapel = searchChapel;
  E.searchDumbwaiter = searchDumbwaiter;
  E.breakDoor = breakDoor;
  E.examineBolt = examineBolt;
  E.examineShelf = examineShelf;
  E.examineFireplace = examineFireplace;
  E.examineDesk = examineDesk;
  E.takeSlab = takeSlab;
  E.openPadlock = openPadlock;
  E.moveBoxes = moveBoxes;
  E.clearPath = clearPath;

})(typeof window !== 'undefined' ? window : globalThis);
