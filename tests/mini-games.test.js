const {test}=require('node:test'),assert=require('node:assert/strict');
const arcade=require('../dist/store-games');
for(const ad of arcade.games)test(ad.name+' replays the same score across checkpoints and long runs',()=>{
 const seed=1373,game=ad.make({p:{},seed,burst(){}});
 const steps=120*660,inputs=[];
 let best=0,session={game:ad.id,seed};
 for(let i=0;i<steps;i++){
  const t=i/120;
  if(!(i%({brickfast:5,'plus-ones':80,'fossil-fuel':110}[ad.id]))){
   const x=Math.round(180+Math.sin(t*3)*128);
   inputs.push(i*512+x);game.input(x);
  }
  game.tick(1/120,(i+1)/120);
  best=Math.max(best,game.runXP??game.xp());
 }
 let count=0;
 for(const part of arcade.chunks({steps,inputs})){
  assert.ok(JSON.stringify(part).length<16000);
  assert.ok(part.ticks>0&&part.ticks<=arcade.maxTicks);
  session={...session,...JSON.parse(JSON.stringify(arcade.replay(session,part)))};
  count++;
 }
 assert.ok(count>2);
 assert.ok(game.xp()>20);
 assert.equal(session.xp,game.xp());assert.equal(session.best,best);
 assert.equal(session.score,game.score());
});

function newGame(index,seed=0,saved){
 return arcade.games[index].make({p:{},seed,burst(){},saved})
}
function tickUntil(game,condition){
 for(let i=1;i<=2400;i++){
  game.tick(1/120,i/120);
  if(condition())return
 }
 assert.fail('Expected the game to reach the requested state')
}

for(const [seed,lanes,guests,loss] of [[0,'RLLRRRRR',9,9],[21,'RLLRLLLL',5,6]]){
 test('Plus Ones ends when '+guests+' guests pass a −'+loss+' gate',()=>{
  let game=newGame(0,seed);
  for(const [i,side] of [...lanes].entries()){
   assert.equal(game.over,false);
   if(i===7){
    assert.equal(game.snapshot().n,guests);
    assert.equal(game.snapshot().queue[0][side==='R'?1:0],'−'+loss);
   }
   game.input(side==='R'?300:60);
   tickUntil(game,()=>game.snapshot().gate===i+1)
  }
  assert.equal(game.over,true);
  assert.equal(game.paused,false);
  assert.equal(game.snapshot().n,0);
  const xp=game.xp(),snapshot=game.snapshot();
  game=newGame(0,seed,snapshot);
  game.tick(1/120,42);
  assert.deepEqual(game.snapshot(),snapshot);
  assert.ok(xp>0);
  game.input(50);
  assert.equal(game.over,false);
  assert.equal(game.snapshot().n,5);
  assert.equal(game.snapshot().elapsed,0);
  assert.equal(game.runXP,0);
  assert.equal(game.xp(),xp);
  tickUntil(game,()=>game.snapshot().gate===1);
  assert.equal(game.runXP,0);
  assert.equal(game.xp(),Math.floor((snapshot.recruits+8)/10));
  game.input(300);
  tickUntil(game,()=>game.snapshot().gate===2);
  assert.equal(game.runXP,1);
  assert.equal(game.xp(),Math.floor((snapshot.recruits+14)/10))
 })
}

test('Brickfast counts three misses across boards and starts a fresh run without losing XP',()=>{
 let g=newGame(1);
 assert.equal(g.ballsLeft,3);
 for(let miss=1;miss<=3;miss++){
  const state=g.snapshot();
  if(miss===2){
   // First board cleared between the first and second misses.
   Object.assign(state,{level:1,boardsCleared:1,points:31,dead:[]})
  }
  g=newGame(1,1,{...state,bx:30,by:436,vy:260,waiting:false});
  g.tick(1/120,1);
  assert.equal(g.ballsLeft,3-miss);
  assert.equal(g.over,miss===3);
  assert.equal(g.waiting,miss!==3);
  g=newGame(1,1,g.snapshot());
  for(let j=0;j<200;j++)g.tick(1/120,2+j/120);
  assert.equal(g.ballsLeft,3-miss);
  if(miss<3){g.input(180);assert.equal(g.waiting,false)}
 }
 assert.equal(g.over,true);
 assert.equal(g.runXP,41);
 g.input(50);
 assert.equal(g.ballsLeft,3);
 assert.equal(g.over,false);
 assert.equal(g.snapshot().level,0);
 assert.equal(g.runXP,0);
 assert.equal(g.xp(),41);
 tickUntil(g,()=>g.xp()>41);
 assert.equal(g.runXP,1);
 assert.equal(g.xp(),42)
});

test('Brickfast waits for the paddle and next board before sleeping between serves',()=>{
 const state={...newGame(1).snapshot(),by:436,vy:260,target:311};
 const moving=newGame(1,1,state);
 moving.tick(1/120,1/120);
 assert.equal(moving.waiting,true);
 assert.equal(moving.serveIdle,false);
 tickUntil(moving,()=>moving.serveIdle);
 assert.equal(moving.snapshot().bx,state.target);

 const empty=newGame(1,1,{...state,x:311,dead:Array.from({length:31},(_,i)=>i),clearedAt:0});
 empty.tick(1/120,.7);
 assert.equal(empty.waiting,true);
 assert.equal(empty.serveIdle,false);
 empty.tick(1/120,.86);
 assert.equal(empty.snapshot().level,1);
 assert.equal(empty.serveIdle,true);
 empty.input(180);
 assert.equal(empty.serveIdle,false)
});

test('active play counts retries, not time spent between runs, at paused gates or waiting for a serve',()=>{
 for(const [i,x] of [[0,90],[1,15],[2,0]]){
  const session={game:arcade.games[i].id,seed:21};
  const first=arcade.replay(session,{ticks:2400, moves:[x],from:0});
  assert.equal(first.state.runs,1);
  assert.ok(first.state.activeTicks>0&&first.state.activeTicks<2400);
  const idle=arcade.replay({...session,...first},{ticks:1200,moves:[],from:2400});
  assert.equal(idle.state.activeTicks,first.state.activeTicks);
  const next=arcade.replay({...session,...idle},{ticks:60,moves:[x],from:3600});
  assert.equal(next.state.runs,i===2?2:1);
  assert.equal(next.state.activeTicks,first.state.activeTicks+60)
 }
});

test('Plus Ones spends and records 1 XP per 10 guests added, excluding the starting crowd',()=>{
 for(const recruits of [0,5,9,10,19,20,125]){
  const seed=newGame(0).snapshot();
  const game=newGame(0,0,{...seed,recruits});
  const expected=Math.floor(recruits/10);
  assert.equal(game.xp(),expected);
  assert.equal(game.runXP,expected);
 }
});

test('Plus Ones keeps lane changes, new gate picks and same-lane resumes',()=>{
 const game=newGame(0);
 assert.equal(game.repeatsPick(179),false);
 game.input(179);
 assert.equal(game.repeatsPick(0),true);
 assert.equal(game.repeatsPick(180),false);
 game.input(180);
 assert.equal(game.repeatsPick(360),true);
 tickUntil(game,()=>game.snapshot().gate===1);
 assert.equal(game.repeatsPick(310),false);
 game.input(310);
 assert.equal(game.snapshot().lastPick,1);
 tickUntil(game,()=>game.paused);
 assert.equal(game.snapshot().gate,6);
 assert.equal(game.repeatsPick(310),false);
 game.input(310);
 assert.equal(game.paused,false);
 assert.equal(game.snapshot().lastPick,6)
});

test('Plus Ones compressed steering replays like dense legacy inputs across claims and restarts',()=>{
 const seed=1373,steps=arcade.maxTicks*2+30;
 for(const hold of [120,1]){
  const game=newGame(0,seed),dense=[],kept=[];
  for(let step=0;step<steps;step++){
   const x=Math.floor(step/hold)%2?50:310;
   const move=step*512+x;
   dense.push(move);
   if(!game.repeatsPick(x))kept.push(move);
   game.input(x);
   game.tick(1/120,(step+1)/120)
  }
  function replay(inputs){
   let session={game:'plus-ones',seed};
   for(const part of arcade.chunks({steps,inputs})){
    assert.ok(part.moves.length<=arcade.maxInputs && part.ticks<=arcade.maxTicks);
    session={...session,...JSON.parse(JSON.stringify(arcade.replay(session,part)))}
   }
   return session
  }
  if(hold===1)assert.deepEqual(kept,dense);
  else assert.ok(kept.length<steps/10);
  const result=replay(kept);
  assert.deepEqual(result,replay(dense));
  assert.equal(result.xp,game.xp());
  assert.ok(result.state.runs>1);
  assert.equal(result.state.activeTicks,steps)
 }
});
