// From the checkout under test, run node /path/to/topic/tools/benchmark-catalog-requests.cjs.
// Use the packaged calendar and service's real publication cache, with local RPC fixtures.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHandler} = require(path.resolve('api/social'));
const {service} = require(path.resolve('lib/social/service'));
const {setTimeout: delay} = require('node:timers/promises');
const now = () => new Date('2027-01-07T20:00:00Z');
const median = a => a.sort((a,b) => a-b)[Math.floor(a.length/2)];
const original = fs.readFileSync;
let reads=0, writes=0;
fs.readFileSync = function(file,...args) {
  if (String(file).endsWith('.json')) reads++;
  return original.call(this,file,...args);
};
global.fetch = async url => {
  assert.equal(String(url), 'https://fixture.invalid/rest/v1/rpc/gf_publish_release');
  writes++;
  return new Response(null,{status:204});
};
async function run(period, latency) {
  const api = service({SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEY:'fixture',SUPABASE_PUBLISHABLE_KEY:'fixture'});
  const handler = createHandler({now,env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend:()=>({
    publish:api.publish, isPublished:api.isPublished,
    user:async()=>({id:'viewer'}),
    async call(){
      if(latency) await delay(latency);
      return {people:[{id:'viewer',name:'Fixture'}],releases:[],results:[]};
    }
  })});
  const req={method:'GET',url:'/api/social?action=leaderboard&period='+period,headers:{authorization:'Bearer fixture'}};
  const times=[];
  for(let i=0;i<12;i++){
    const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
    reads=0;writes=0;
    const start=performance.now();
    await handler(req,res);
    const ms=performance.now()-start;
    assert.equal(res.statusCode,200);
    assert.equal(res.body.rows[0].id,'viewer');
    if(!i)console.log('first',period,{latency,ms,reads,writes});
    if(i>=3)times.push(ms);
  }
  console.log('warm',period,{latency,ms:median(times),reads,writes});
}
(async()=>{await run('week',0);await run('today',0);await run('week',100)})().catch(e=>{console.error(e);process.exitCode=1});
