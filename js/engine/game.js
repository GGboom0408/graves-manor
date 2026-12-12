/* 引擎门面：对外只暴露 GM.game；实现分布在 runtime/explore/dialogue/puzzle/parser。
 * 加载顺序：core → narrator → runtime → dialogue → explore → puzzle → parser → 本文件
 */
(function (root) {
  'use strict';
  var GM = root.GM = root.GM || {};
  var R = GM.rt, E = GM.eng;

  GM.game = {
    start: R.start,
    get state() { return R.G.st; },
    get seed() { return R.G.seed; },
    actions: E.actions,
    doAction: E.doAction,
    parseCommand: E.parseCommand,
    talkTo: E.talkTo,
    topicUnlocked: E.topicUnlocked,
    interrogate: E.interrogate,
    revealMark: E.revealMark,
    deduce: E.deduce,
    matchDeduction: E.matchDeduction,
    useItem: E.useItem,
    moveTo: E.moveTo,
    searchRoom: E.searchRoom,
    examineBolt: E.examineBolt,
    examineShelf: E.examineShelf,
    examineFireplace: E.examineFireplace,
    examineDesk: E.examineDesk,
    takeSlab: E.takeSlab,
    openPadlock: E.openPadlock,
    moveBoxes: E.moveBoxes,
    clearPath: E.clearPath,
    breakDoor: E.breakDoor,
    completeRitual: E.completeRitual,
    carryOut: E.carryOut,
    accuse: E.accuse,
    endGame: R.endGame,
    waitTime: E.waitTime,
    drain: R.drain,
    canEnter: E.canEnter,
    refreshAbilities: R.refreshAbilities,
    sanLoss: R.sanLoss,
    searchAttic: E.searchAttic,
    searchChapel: E.searchChapel,
    flag: R.flag
  };
})(typeof window !== 'undefined' ? window : globalThis);
