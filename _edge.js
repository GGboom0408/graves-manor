const vm=require('vm'),fs=require('fs');
const ctx={console,Math,Date,JSON};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
['js/data/world.js','js/data/characters.js','js/data/items.js','js/data/clues.js','js/data/rooms.js','js/data/npcs.js','js/engine/core.js','js/engine/narrator.js','js/engine/runtime.js', 'js/engine/dialogue.js', 'js/engine/explore.js', 'js/engine/puzzle.js', 'js/engine/parser.js', 'js/engine/game.js'].forEach(f=>vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f}));
const GM=ctx.GM,GAME=GM.game;GM.core.setRng(()=>0.5);
const D=GM.DATA;
const chars=['detective','reporter','folklorist'];
const inputs=['状态','帮助','?','物品','线索','去楼上','上楼','下楼','去地下室','去井道','去地窖','搜查','搜查壁炉','观察','检查','问问维克多','和露丝说话','出示铜片','使用铜片','打开挂锁','撬锁','搬箱子','进入井道','等待','等一会','等待 60','睡一觉','指认维克多','完成仪式','封印','烧掉石板','随便乱打一句','去月球','问警长','给露丝看钥匙','告诉我真相'];
let bad=0, empties=0;
for(const ch of chars){
  GAME.start(ch);
  for(const i of inputs){
    if(GAME.state.ended) break;
    const evs=GAME.parseCommand(i);
    const t=evs.map(e=>(e.who?e.who+'：':'')+e.body).join('\n');
    if(!t){empties++;console.log('空输出:',ch,i);}
    if(/undefined|NaN|\[object/.test(t)){bad++;console.log('脏输出:',ch,i,'=>',t.slice(0,80));}
  }
}
console.log('脏输出',bad,'空输出',empties);
// 结局文本完整性
Object.keys(D.endings).forEach(k=>{
  const e=D.endings[k];
  if(!e.name||!e.text||!e.text.length) console.log('结局缺文本',k);
});
console.log('结局档',Object.keys(D.endings).join(','),'（各含 name+text）');
console.log('房间',Object.keys(D.rooms).length,'线索',D.clueOrder.length,'道具',Object.keys(D.items).length,'NPC',D.npcOrder.length,'话题',D.npcOrder.reduce((a,id)=>a+D.npcs[id].topics.length,0));
