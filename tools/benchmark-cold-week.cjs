// Run from the checkout being measured. Use its real calendars, handler, and
// SDK serialization. All requests terminate in this in-memory fixture.
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {setTimeout:delay} = require('node:timers/promises');
const {createHandler} = require(resolve('api/social'));
const {release} = require(resolve('lib/social/catalog'));
const {definitions} = require(resolve('dist/games'));
const end='2027-01-07', hashes=[];
for(let day=1;day<=7;day++)for(const game of definitions){
  const {id,hash}=release(game.id,'2027-01-0'+day);
  hashes.push({id,hash});
}
const rows=JSON.stringify(hashes);
const score=JSON.stringify({people:[{id:'viewer',name:'Fixture'}],releases:[],results:[]});
// Pass --global for today's all-games Global board.
const globalBoard=process.argv.includes('--global');
const query=globalBoard?'world-leaderboard&game=all&day=today':'leaderboard&period=week';
const req={method:'GET',url:'/api/social?action='+query,headers:{authorization:'Bearer fixture'}};
const origin='https://fixture.invalid';
const servicePath=require.resolve(resolve('lib/social/service'));
const median=times=>+times.sort((a,b)=>a-b)[Math.floor(times.length/2)].toFixed(2);

async function measure(latency){
  const cold=[],warm=[];
  let counts;
  for(let run=0;run<6;run++){
    delete require.cache[servicePath];
    const {service}=require(servicePath);
    const api=service({SUPABASE_URL:origin,SUPABASE_SECRET_KEY:'fixture',SUPABASE_PUBLISHABLE_KEY:'fixture'});
    let reads=0,writes=0,scoreReads=0,requestBytes=0,responseBytes=0;
    global.fetch=async(url,init)=>{
      if(latency)await delay(latency);
      if(String(url)===origin+'/rest/v1/rpc/gf_social'){
        scoreReads++;
        return Response.json(JSON.parse(score));
      }
      requestBytes+=Buffer.byteLength(init.body);
      if(String(url)===origin+'/rest/v1/rpc/gf_published_week'){
        reads++;
        responseBytes+=Buffer.byteLength(rows);
        return new Response(rows,{headers:{'Content-Type':'application/json'}});
      }
      assert.equal(String(url),origin+'/rest/v1/rpc/gf_publish_release');
      writes++;
      return new Response(null,{status:204});
    };
    const handler=createHandler({now:()=>new Date(end+'T20:00Z'),env:{GOFIGURE_SOCIAL_ENABLED:'true'},
      backend:()=>({user:async()=>({id:'viewer'}),primeWeek:api.primeWeek,primeToday:api.primeToday,
        async worldLeaderboard(){scoreReads++;if(latency)await delay(latency);return {rows:[{id:'viewer'}]};},
        publish:api.publish,isPublished:api.isPublished,call:api.call})});
    for(const series of [cold,warm]){
      const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
      const start=performance.now();
      await handler(req,res);
      if(run)series.push(performance.now()-start);
      assert.equal(res.statusCode,200);
      assert.equal(res.body.rows[0].id,'viewer');
      assert.equal(scoreReads,series===cold?1:2);
      const probe=globalBoard?api.primeToday:api.primeWeek;
      assert.equal(reads,probe?1:0);
      assert.equal(writes,probe?0:definitions.length*(globalBoard?1:7));
    }
    counts={reads,writes,requestBytes,responseBytes};
  }
  console.log({latency,coldMs:median(cold),warmMs:median(warm),publication:counts});
}
(async()=>{await measure(0);await measure(30);})().catch(e=>{console.error(e);process.exitCode=1;});
