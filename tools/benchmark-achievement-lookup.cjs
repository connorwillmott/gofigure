// node tools/benchmark-achievement-lookup.cjs ../baseline-checkout
// Synthetic data only. Compare two checkouts in alternating order on Node 24.
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {setTimeout:delay} = require('node:timers/promises');
if (!process.argv[2]) throw Error('Pass the path to a local baseline checkout');
const versions = [process.argv[2],'.'].map(root=>({
  awards:require(resolve(root,'dist/achievements.js')),
  players:require(resolve(root,'lib/social/players.js')),
  createHandler:require(resolve(root,'api/social.js')).createHandler
}));
const spread = n=>Object.fromEntries(['country','pop','history','nature','nfl','mlb'].map(g=>[g,n]));
const veteran = {completedGames:1200,gamesTried:6,completedByGame:spread(200),perfectByGame:spread(75),
  perfectGames:450,totalPoints:12600,daysPlayed:365,bestStreak:55,currentStreak:55,wins:55,silver:50,
  bronze:51,fullDays:245,extraGames:110,cleanSweeps:30};
const median = a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(3);

async function compare(label,run,trials=9) {
  const samples=[[],[]];
  for(let i=-2;i<trials;i++) {
    const outputs=[];
    for(const j of i%2?[1,0]:[0,1]) {
      const t=performance.now();
      outputs[j]=await run(versions[j]);
      if(i>=0)samples[j].push(performance.now()-t);
    }
    assert.deepEqual(outputs[1],outputs[0]);
  }
  const [baseMs,branchMs]=samples.map(median);
  console.log({label,baseMs,branchMs,ratio:+(baseMs/branchMs).toFixed(2)});
}

function fixture(stats) {
  const ids=versions[0].awards.unlockIds(stats);
  return Array.from({length:201},(_,i)=>({playerId:'p'+i,...structuredClone({stats,earned:ids})}));
}

// Local handler with stubbed RPCs. The delay models round trips only on player calls.
async function leaderboard({createHandler},records,{latency=0,cached=false,drop=false}={}) {
  const people=records.map((r,i)=>({id:'u'+i,name:'Player '+i}));
  const links=Object.fromEntries(people.map((p,i)=>[p.id,records[i].playerId]));
  let summaries=0,body;
  const backend=()=>({
    user:async()=>({id:'u0'}),
    call:async()=>({people,releases:[{id:'r',game:'country',date:'2026-12-23',maximum:15}],
      results:people.map(p=>({release:'r',user:p.id,points:10}))}),
    players:async(actor,action,data)=>{
      if(latency)await delay(latency);
      if(action==='links')return links;
      if(action==='summaries'){
        if(++summaries===3&&drop)throw Error('connection lost');
        return data.ids.map(id=>cached?{playerId:id,cachedXp:1000}:records[Number(id.slice(1))]);
      }
      assert.equal(action,'experience-batch');
      return data.records.map(({id,xp})=>({playerId:id,experience:{xp}}));
    }
  });
  const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,
    now:()=>new Date('2026-12-23T20:00:00Z'),catalog:()=>{throw Error('prepublished')}});
  const res={setHeader(){},end:json=>{body=JSON.parse(json)}};
  await handler({method:'GET',url:'/api/social?action=leaderboard',headers:{authorization:'Bearer fixture'}},res);
  assert.equal(res.statusCode,200);
  assert.equal(body.rows.length,201);
  assert.ok(body.rows.every(row=>row.points===10 && Boolean(row.experience)===!drop));
  return body;
}

(async()=>{
  for(const stats of [{completedGames:4,totalPoints:45,daysPlayed:1},veteran]){
    const records=fixture(stats);
    console.log('201 players, earned IDs per player',records[0].earned.length);
    await compare('lookup',({awards})=>records.map(r=>r.earned.map(awards.lookup)));
    await compare('XP CPU',({players})=>records.map(r=>players.experience(r.stats,r.earned)));
    await compare('leaderboard',v=>leaderboard(v,records));
  }
  const records=fixture(veteran);
  await compare('cached XP',v=>leaderboard(v,records,{cached:true}));
  await compare('dropped third batch',v=>leaderboard(v,records,{drop:true}),3);
  await compare('retry, 30 ms per player RPC',v=>leaderboard(v,records,{latency:30}),3);
})().catch(e=>{console.error(e);process.exitCode=1;});
