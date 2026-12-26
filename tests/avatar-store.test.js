const {test}=require('node:test'),assert=require('node:assert/strict');
const {input,avatarStoreService}=require('../lib/social/avatar-store'),{createHandler}=require('../api/social'),av=require('../dist/avatars');
const actor='10000000-0000-4000-8000-000000000001',player='20000000-0000-4000-8000-000000000001',qid='30000000-0000-4000-8000-000000000001';
function setup(enabled=true){const calls=[],api={user:async token=>{if(token!=='fixture')throw Object.assign(Error('Please sign in.'),{status:401});return {id:actor};},
 players:async(id,action,data)=>{calls.push({kind:'players',id,action,data});return action==='settings'?{playerId:player}:action==='profile'?{stats:{},earned:[]}:{};},
 marketTrade:async(id,d)=>(calls.push({kind:'trade',id,d}),{receipt:d.request}),
 avatarStoreSpot:async(id,claim)=>(calls.push({kind:'spot',id,claim}),{}),
 avatarStoreState:async id=>(calls.push({kind:'state',id}),{wallet:{earned:0,spent:0,available:0}}),
 avatarStoreQuote:async(id,data)=>(calls.push({kind:'quote',id,data}),{id:qid,cost:80}),
 avatarStorePurchase:async(id,data)=>(calls.push({kind:'purchase',id,data}),{receipt:{id:data.quoteId}}),
 saveStoreAvatar:async(id,data)=>(calls.push({kind:'equip',id,data}),{}),
 avatarStoreNotice:async(id,claim)=>(calls.push({kind:'notice',id,claim}),{eligible:true,claimed:claim}),avatarStoreVisit:async id=>(calls.push({kind:'visit',id}),{visited:true})};
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true',GOFIGURE_AVATAR_STORE_ENABLED:String(enabled),SOCIAL_ALLOWED_ORIGINS:'http://localhost:8769'},backend:()=>api});
 return {calls,async request(action,method='GET',body={},headers={authorization:'Bearer fixture',origin:'http://localhost:8769'}){let output;const res={setHeader(){},end:s=>output=JSON.parse(s)};await handler({url:'/api/social?action='+action,method,body,headers},res);return {status:res.statusCode,data:output};}};
}
test('store requests accept intent only, including no boost, price, drops or browser XP',()=>{
 for(const extra of [{boost:true},{boost:false},{price:1},{xp:999999},{items:['disco-otter']},{actor}])assert.throws(()=>input('quote',{pack:'common',catalogVersion:1,...extra}),e=>e.status===400);
 assert.deepEqual(input('quote',{pack:'rare',catalogVersion:1}),{pack:'rare',avatarId:null,catalogVersion:1});
 assert.deepEqual(input('quote',{pack:'uncommon',catalogVersion:5}),{pack:'uncommon',avatarId:null,catalogVersion:5});
 assert.throws(()=>input('quote',{pack:'uncommon',catalogVersion:5,avatarId:'always-watching'}));
 for(const data of [{pack:'free',catalogVersion:1},{pack:'rare',catalogVersion:0},{pack:'rare',catalogVersion:1,avatarId:'good-egg'},{pack:'uncommon',catalogVersion:1,avatarId:'good-egg'}])assert.throws(()=>input('quote',data));
 assert.deepEqual(input('purchase',{quoteId:qid}),{quoteId:qid});for(const value of ['',null,'another-user',-1])assert.throws(()=>input('purchase',{quoteId:value}));
 for(const data of [{id:'disco-otter',shiny:'true',version:0},{id:'no-such-avatar',shiny:false,version:0},{id:'good-egg',shiny:false,version:-1}])assert.throws(()=>input('equip',data));
});
test('authentication, allowed origins, methods and the off switch guard every store action',async()=>{
 for(const action of ['avatar-market','avatar-store','avatar-store-quote','avatar-store-purchase','avatar-store-equip','avatar-store-notice','avatar-store-visit','avatar-store-start','avatar-store-claim','avatar-game-start','avatar-game-claim']){
  const f=setup();assert.equal((await f.request(action,'GET',{},{})).status,401);
  assert.equal((await f.request(action,'GET',{}, {authorization:'Bearer fixture',origin:'https://evil.invalid'})).status,403);
  assert.equal((await setup(false).request(action)).status,404);
  assert.equal((await f.request(action,'PATCH')).status,405);assert.deepEqual(f.calls,[]);
 }
});
test('the verified session owns requests and XP is refreshed from server profile data',async()=>{
 const f=setup();assert.equal((await f.request('avatar-store','GET',{xp:999999,actor:'someone-else'})).status,200);
 assert.deepEqual(f.calls,[{kind:'players',id:actor,action:'settings',data:undefined},{kind:'players',id:actor,action:'profile',data:{id:player}},{kind:'players',id:actor,action:'experience',data:{id:player,xp:0}},{kind:'state',id:actor}]);
 const q=setup();assert.equal((await q.request('avatar-store-quote','POST',{pack:'common',catalogVersion:1})).status,200);assert.deepEqual(q.calls.at(-1),{kind:'quote',id:actor,data:{pack:'common',avatarId:null,catalogVersion:1}});
 const p=setup();assert.equal((await p.request('avatar-store-purchase','POST',{quoteId:qid})).status,200);assert.deepEqual(p.calls.at(-1),{kind:'purchase',id:actor,data:{quoteId:qid}});
 const e=setup();assert.equal((await e.request('avatar-store-equip','POST',{id:'disco-otter',shiny:true,version:2})).status,200);assert.deepEqual(e.calls.at(-1),{kind:'equip',id:actor,data:{id:'disco-otter',shiny:true,version:2}});
});
test('malformed purchase intent fails before refreshing XP or touching inventory',async()=>{
 const f=setup();const result=await f.request('avatar-store-purchase','POST',{quoteId:qid,cost:1});assert.equal(result.status,400);assert.deepEqual(f.calls,[]);
});
test('the service sends only validated intent to atomic RPCs and gives safe retry codes',async()=>{
 const calls=[],service=avatarStoreService({rpc:async(name,args)=>(calls.push({name,args}),{data:{ok:true}})});
 await service.avatarStoreQuote(actor,{pack:'rare',avatarId:null,catalogVersion:1});await service.avatarStorePurchase(actor,{quoteId:qid});
 assert.deepEqual(calls,[{name:'gf_avatar_store_quote',args:{p_actor:actor,p_pack:'rare',p_avatar:null,p_version:1}},{name:'gf_avatar_store_purchase',args:{p_actor:actor,p_quote:qid}}]);
 for(const [message,status,code]of [['store_insufficient_xp',409,'store_insufficient_xp'],['store_quote_stale',409,'store_quote_stale'],['private SQL detail',503,'store_unavailable']]){
  const s=avatarStoreService({rpc:async()=>({error:{message}})});await assert.rejects(()=>s.avatarStorePurchase(actor,{quoteId:qid}),e=>e.status===status&&e.code===code&&!e.message.includes('private SQL'));
 }
});
test('shiny artwork stays distinct and shared presentation preserves free presets',()=>{
 assert.equal(av.allPresets.length,107);assert.equal(new Set(av.allPresets.map(p=>p.id)).size,107);
 assert.match(av.render({kind:'preset',id:'disco-otter',shiny:true},'Alex'),/#fb199e/);
 assert.doesNotMatch(av.render({kind:'preset',id:'disco-otter'},'Alex'),/#fb199e/);
 assert.doesNotMatch(av.render({kind:'preset',id:'good-egg',shiny:true},'Alex'),/#fb199e/);
 assert.doesNotMatch(av.render({kind:'preset',id:'<script>',shiny:true},'<img onerror=x>'),/<script|onerror=/);
 assert.equal(av.presets.length,20);
});

test('store announcement and visit actions use the verified account without touching XP',async()=>{
 for(const [action,method,expected]of [['avatar-store-notice','GET',{kind:'notice',id:actor,claim:false}],['avatar-store-notice','POST',{kind:'notice',id:actor,claim:true}],['avatar-store-visit','POST',{kind:'visit',id:actor}]]){
  const f=setup();assert.equal((await f.request(action,method)).status,200);assert.deepEqual(f.calls,[expected]);
  const rejected=setup();assert.equal((await rejected.request(action,method,{actor:'another-user'})).status,400);assert.deepEqual(rejected.calls,[]);
 }
 assert.equal((await setup().request('avatar-store-visit','GET')).status,405);
 const calls=[],s=avatarStoreService({rpc:async(name,args)=>(calls.push({name,args}),{data:{ok:true}})});await s.avatarStoreNotice(actor,false);await s.avatarStoreNotice(actor,true);await s.avatarStoreVisit(actor);
 assert.deepEqual(calls.map(c=>c.args),[{p_actor:actor,p_action:'check'},{p_actor:actor,p_action:'claim'},{p_actor:actor,p_action:'visit'}]);assert.ok(calls.every(c=>c.name==='gf_avatar_store_notice'));
});

test('spot requests accept only a start or an account-bound view ID, never bonus, time or actor',async()=>{
 const f=setup();
 for(const action of ['avatar-store-start','avatar-store-claim','avatar-game-start','avatar-game-claim']){
  for(const body of [{actor},{bonus:20},{seconds:15},{viewId:'invalid'},{viewId:qid,xp:999}]){
   assert.equal((await f.request(action,'POST',body)).status,400);
  }
 }
 assert.equal((await f.request('avatar-store-claim','POST',{})).status,400);
 assert.deepEqual(f.calls,[]);
 await f.request('avatar-store-start','POST');
 await f.request('avatar-store-claim','POST',{viewId:qid});
 assert.deepEqual(f.calls,[{kind:'spot',id:actor,claim:null},{kind:'spot',id:actor,claim:qid}]);
});
test('market requests cannot specify actors, payouts, variants or buyer prices',()=>{
 const {marketInput}=require('../lib/social/avatar-store');
 const quick={request:qid,action:'quick',version:1,revision:1,id:'party-bat',quantity:1};
 for(const extra of [{actor},{price:500},{shiny:true},{id:'cool-globe'},{id:'stinky'},{quantity:0},{quantity:1.5},{action:'list'},{action:'list',price:-1}])assert.throws(()=>marketInput({...quick,...extra}));
 assert.equal(marketInput({...quick,action:'list',price:1}).intent.price,1);
 assert.throws(()=>marketInput({action:'buy',listing:qid,price:1,request:qid}));
 const awards=require('../dist/achievements'),players=require('../lib/social/players');
 for(const id of ['market-buyer','market-seller'])assert.ok(awards.lookup(id).silent);
 assert.deepEqual(players.experience({marketBuyer:1,marketSeller:1}),players.experience({}));
});
test('pending trades cannot cross an account change',async()=>{
 const f=setup(),intent={action:'cancel',listing:player,request:qid};
 for(const expectedAccount of [undefined,player])assert.equal((await f.request('avatar-market','POST',{...intent,expectedAccount})).status,403);
 assert.deepEqual(f.calls,[]);
 assert.equal((await f.request('avatar-market','POST',{...intent,expectedAccount:actor})).data.receipt,qid);
 assert.deepEqual(f.calls,[{kind:'trade',id:actor,d:{request:qid,intent:{action:'cancel',listing:player}}}]);
});
