const {test}=require('node:test'),assert=require('node:assert/strict');
const {createHandler}=require('../api/social');
const {id,equipped}=require('../lib/social/private-prize');
const {avatarService}=require('../lib/social/avatars');
async function request(api,action='equipped-art',environment={VERCEL_ENV:'production'}){
 const headers={};
 const res={setHeader:(name,value)=>headers[name]=value,end:body=>{res.body=body;}};
 await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true',...environment},backend:()=>api})(
  {url:'/api/social?action='+action,headers:{},method:'GET'},res);
 return {...res,headers};
}
test('public art fails closed through rollout, malformed responses and oversize input',async()=>{
 for(const api of [{},{prizePicture:async()=>{throw Error('RPC unavailable');}},
  ...[null,'broken',Buffer.alloc(2*1024*1024+1).toString('base64')].map(data=>({prizePicture:async()=>data}))]){
  const r=await request(api);
  assert.equal(r.statusCode,404);
  assert.equal(r.headers['Cache-Control'],'private, no-store');
  assert.equal(r.headers['X-Content-Type-Options'],'nosniff');
 }
});
test('only a current server-confirmed equipped preset may supply a public label',async()=>{
 assert.equal(await equipped(async()=>({data:{id:'other',name:'Example'}})),null);
 const value={kind:'preset',id},storage={from:()=>({})};
 let available=false;
 const rpc=async(name,args)=>{
  if(name==='gf_player_avatars')return {data:{row:value}};
  assert.equal(name,'gf_prize_metadata');assert.equal(args.p_actor,null);
  return {data:available?{id,name:'Example'}:null};
 };
 const api=avatarService({storage,rpc,allowPrivateArt:true});
 assert.deepEqual((await api.avatars(null,[])).row,{kind:'initials'});
 available=true;
 const avatar=(await api.avatars(null,[])).row;
 assert.equal(avatar.prize.name,'Example');
 const response=await request({worldLeaderboard:async()=>({rows:[{playerId:'row'}]}),avatars:async()=>({row:avatar})},'world-leaderboard&day=yesterday');
 assert.equal(response.statusCode,200);
 assert.equal(response.headers['Cache-Control'],'private, no-store');
 assert.equal(JSON.parse(response.body).rows[0].avatar.prize.name,'Example');
});

test('preview builds do not request art or metadata even with an equipped profile',async()=>{
 const {enabled}=require('../lib/social/private-prize');
 assert.equal(enabled({VERCEL_ENV:'production'}),true);
 for(const env of [{},{VERCEL_ENV:'preview'},{VERCEL:'1'},{VERCEL_TARGET_ENV:'staging'}]){
  let reads=0;
  const api=avatarService({allowPrivateArt:enabled(env),storage:{from:()=>({})},rpc:async name=>{
   if(name==='gf_player_avatars')return {data:{row:{kind:'preset',id}}};
   reads++;return {data:{id,name:'Example'}};
  }});
  const r=await request({prizePicture:async()=>{reads++;}},'equipped-art',env);
  assert.equal(r.statusCode,404);
  assert.equal(r.headers['Cache-Control'],'private, no-store');
  assert.deepEqual((await api.avatars(null,[])).row,{kind:'initials'});
  assert.equal(reads,0);
 }
});
