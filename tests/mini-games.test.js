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
