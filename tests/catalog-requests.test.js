const test = require('node:test');
const assert = require('node:assert/strict');
const {createHandler} = require('../api/social');
const {release} = require('../lib/social/catalog');

function fixture(catalog) {
  let date = '2027-01-07', project = 'first', failure, reads=0;
  const calls=[], known=new Map();
  const handler=createHandler({
    catalog, now:()=>new Date(date+'T20:00Z'),
    env:{GOFIGURE_SOCIAL_ENABLED:'true'},
    backend:()=>({
      user:async()=>({id:'viewer'}),
      isPublished:(id,hash)=>known.get(project+id)===hash,
      async publish(item){
        calls.push(item.id);
        if(failure===item.id)throw Error('dropped');
        known.set(project+item.id,item.hash);
      },
      async call(){
        reads++;
        return {people:[{id:'viewer',name:'Fixture'}],results:[],releases:[]};
      },
      async dailySelection(){return {date,locked:false};}
    })
  });
  return {calls,known,reads:()=>reads,setDate:d=>date=d,select:p=>project=p,drop:id=>failure=id,
    async get(query='leaderboard&period=week'){
      const res={setHeader(){},end(body){this.data=JSON.parse(body)}};
      await handler({method:'GET',url:'/api/social?action='+query,headers:{authorization:'Bearer fixture'}},res);
      return res;
    }};
}

test('warm calendar reads still query fresh scores and verify project and hash',async()=>{
  const f=fixture();
  const first=await f.get();
  assert.equal(first.statusCode,200);
  assert.equal(new Set(f.calls).size,42);
  assert.deepEqual((await f.get()).data,first.data);
  assert.equal(f.reads(),2);
  assert.equal(f.calls.length,42);
  f.known.set('firstnfl:2027-01-07','different');
  await f.get();
  assert.deepEqual(f.calls.slice(42),['nfl:2027-01-07']);
  f.select('second');
  await f.get();
  assert.equal(f.calls.length,85);
  f.setDate('2027-01-08');
  await f.get();
  assert.equal(f.calls.length,91);
  assert.ok(f.calls.slice(-6).every(id=>id.endsWith(':2027-01-08')));
  f.known.clear();
  await f.get();
  assert.equal(f.calls.length,133);
});

test('a failed publication blocks the read and is retried before selection',async()=>{
  const f=fixture();
  f.drop('nfl:2027-01-07');
  assert.equal((await f.get('leaderboard')).statusCode,503);
  assert.equal(f.reads(),0);
  f.drop(null);
  const retry=await f.get('daily-selection&date=2027-01-07');
  assert.equal(retry.statusCode,200);
  assert.deepEqual(f.calls.slice(-2),['nfl:2027-01-07','mlb:2027-01-07']);
  assert.equal(f.calls.filter(id=>id==='nfl:2027-01-07').length,2);
});

test('injected catalogs remain dynamic and a missing release is not remembered',async()=>{
  let missing=true;
  const f=fixture((game,date)=>{
    if(missing && game==='pop')throw Error('not scheduled');
    return release(game,date);
  });
  await f.get('leaderboard');
  assert.equal(f.calls.length,5);
  missing=false;
  await f.get('leaderboard');
  assert.equal(f.calls.length,11);
  assert.ok(f.calls.includes('pop:2027-01-07'));
});
