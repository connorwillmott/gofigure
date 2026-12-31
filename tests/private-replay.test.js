const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const games=fs.readFileSync(require.resolve('../dist/games'),'utf8');
const social={user:{id:'fixture'}};
const event={type:'result_saved',game:'nfl',date:'2026-12-13',status:'private',owner:'fixture'};

test('only past private results for a known game and the current account skip reads',()=>{
 let instant='2026-12-14T07:59:59Z';
 const ctx={Date:class extends Date{constructor(...args){super(...(args.length?args:[instant]));}}};
 vm.runInNewContext(games,ctx);
 const {isPastPrivateResult:skip}=ctx.GoFigureGames;
 assert.equal(skip(event,social),false);
 instant='2026-12-14T08:00:00Z';
 assert.equal(skip(event,social),true);
 for(const date of ['2026-12-14','2026-12-15','2026-11-31','','invalid',null,undefined]){
  assert.equal(skip({...event,date},social),false);
 }
 for(const change of [{type:'history_updated'},{game:'unknown'},{game:undefined},{owner:undefined},
  {owner:'different'},{status:'accepted'},{status:'existing'},{status:'saved'},{status:undefined}]){
  assert.equal(skip({...event,...change},social),false);
 }
 for(const session of [null,{}, {user:null}, {...social,identityUncertain:true}]){
  assert.equal(skip(event,session),false);
 }
 assert.equal(skip(undefined,social),false);
});

test('Global cache survives private replay but still expires on other events and legacy clients',async()=>{
 const subscribers=[];
 let reads=0;
 const ctx={
  document:{addEventListener(){},querySelector:()=>null},addEventListener(){},setInterval(){},
  Date:class extends Date{
   constructor(...args){super(...(args.length?args:['2026-12-14T20:00:00Z']));}
   static now(){return Date.parse('2026-12-14T20:00:00Z');}
  },
  GoFigureSocial:{...social,enabled:true,subscribe:fn=>subscribers.push(fn),worldLeaderboard:async()=>++reads}
 };
 ctx.window=ctx;
 vm.createContext(ctx);
 vm.runInContext(games,ctx);
 vm.runInContext(fs.readFileSync(require.resolve('../dist/leaderboard-ui'),'utf8'),ctx);
 const {globalScores}=ctx.GoFigureLeaderboardUI;
 const send=detail=>subscribers.forEach(fn=>fn(detail));
 assert.equal(await globalScores(),1);
 send(event);
 assert.equal(await globalScores(),1);
 send({...event,status:'existing'});
 assert.equal(await globalScores(),2);
 send({...event,status:'accepted'});
 assert.equal(await globalScores(),3);
 send({type:'history_updated'});
 assert.equal(await globalScores(),4);
 send(undefined);
 assert.equal(await globalScores(),5);
 delete ctx.GoFigureGames.isPastPrivateResult;
 send(event);
 assert.equal(await globalScores(),6);
});
