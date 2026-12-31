const test=require('node:test'),assert=require('node:assert/strict');const {createHandler}=require('../api/social');
const actor='75000000-0000-4000-8000-000000000001',target='75000000-0000-4000-8000-000000000002';
function setup({sharing=false,mailFails=false}={}){const calls=[];const backend=()=>({user:async()=>({id:actor}),players:async(owner,action,data)=>{calls.push({owner,action,data});if(action==='profile')return {playerId:target,name:'Maya',relationship:'none',sharing,stats:{completedGames:1,totalPoints:12,daysPlayed:1},earned:['first-one-down'],email:'private@example.invalid',user_id:'private-auth'};if(action==='experience')return {xp:data.xp};if(action==='request')return {relationship:'outgoing',emailPending:true};if(action==='inbox')return {incoming:[],outgoing:[],emailPending:true};return {};},deliverFriendMail:async owner=>{calls.push({owner,action:'deliver'});if(mailFails)throw Error('provider down');}});const run=async(method,action,data={},headers={authorization:'Bearer session'})=>{let output;const res={setHeader(){},end:s=>output=JSON.parse(s)};await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend})({method,url:'/api/social?action='+action,body:data,headers},res);return {status:res.statusCode,output};};return {run,calls};}
test('profile strips private stats/identity and enforces sharing',async()=>{for(const sharing of [true,false]){const s=setup({sharing}),r=await s.run('GET','player-profile&id='+target);assert.equal(r.status,200);assert.equal(r.output.achievements.includes('first-one-down'),sharing);assert.doesNotMatch(JSON.stringify(r.output),/private-auth|email|completedGames|totalPoints/);assert.ok(r.output.experience.xp>0);assert.ok(s.calls.every(c=>c.owner===actor));}});
test('request persists even if sending email fails; supplied actor is ignored',async()=>{const s=setup({mailFails:true}),r=await s.run('POST','friend-request',{id:target,user_id:'other'});assert.equal(r.status,200);assert.deepEqual(s.calls[0],{owner:actor,action:'request',data:{id:target}});assert.equal(s.calls[1].action,'deliver');});
test('inbox is still available if email delivery fails',async()=>{const s=setup({mailFails:true});assert.equal((await s.run('GET','friend-inbox')).status,200);});
test('requests, settings and search require auth, valid IDs and values',async()=>{const s=setup();for(const [method,action,data]of [['POST','friend-request',{id:'bad'}],['POST','friend-respond',{id:target,decision:'block'}],['PATCH','player-settings',{sharing:'yes'}],['GET','player-profile&id=bad',{}],['GET','player-search&q=a',{}]])assert.equal((await s.run(method,action,data)).status,400);assert.equal((await s.run('GET','friend-inbox',{},{})).status,401);assert.equal(s.calls.length,0);});
test('preferences and decisions are scoped to the signed-in user',async()=>{const s=setup();await s.run('PATCH','player-settings',{sharing:true,email:false,user_id:'other'});assert.deepEqual(s.calls[0],{owner:actor,action:'settings',data:{sharing:true,email:false}});await s.run('POST','friend-respond',{id:target,decision:'decline',user_id:'other'});assert.deepEqual(s.calls[1],{owner:actor,action:'decline',data:{id:target}});});

test('large friend boards batch XP reads and reuse cached values without extending the cache',async()=>{
 const ids=Array.from({length:53},(_,n)=>'78000000-0000-4000-8000-'+String(n+1).padStart(12,'0')),publicIds=ids.map(id=>id.replace('78000000','79000000')),reads=[],writes=[];
 const backend=()=>({user:async()=>({id:actor}),publish:async()=>{},call:async()=>({people:ids.map((id,n)=>({id,name:'Player '+n})),releases:[],results:[]}),players:async(owner,action,data)=>{assert.equal(owner,actor);if(action==='links')return Object.fromEntries(ids.map((id,n)=>[id,publicIds[n]]));if(action==='summaries'){reads.push(data.ids);return data.ids.map((id,n)=>({playerId:id,...(n%2?{cachedXp:1000}:{stats:{completedGames:1,totalPoints:8,daysPlayed:1},earned:[]})}));}if(action==='experience-batch'){writes.push(data.records);return data.records.map(r=>({playerId:r.id,experience:{xp:r.xp}}));}throw Error(action);}});
 let output;const res={setHeader(){},end:s=>output=JSON.parse(s)};await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,catalog:()=>{throw Error('not scheduled')}})({method:'GET',url:'/api/social?action=leaderboard',headers:{authorization:'Bearer session'}},res);
 assert.equal(res.statusCode,200);assert.equal(output.rows.length,53);assert.ok(output.rows.every(r=>Number.isInteger(r.experience.xp)));assert.deepEqual(reads.map(x=>x.length),[21,21,11]);assert.ok(writes.flat().length<53);assert.ok(writes.flat().every(r=>r.xp!==1000));assert.doesNotMatch(JSON.stringify(output),/completedGames|cachedXp/);
});

test('profile summary includes only the chosen aggregates and handles tied favorites and zero',()=>{
 const {card}=require('../lib/social/players'),stats={completedByGame:{country:5,nfl:5,unknown:100},bestFourGameScore:0,bestStreak:12,completedGames:20,perfectGames:3,currentStreak:4,winStreak:2,currentWinStreak:0,privateAnswer:'secret'};
 const p=card({playerId:target,name:'Maya',relationship:'none',sharing:false,stats,earned:[]},750);
 assert.deepEqual(p.profileStats,{mostPlayed:['country','nfl'],bestDayScore:0,bestGlobalRank:null,longestStreak:12,gamesPlayed:20,perfectGames:3});assert.deepEqual(p.experience,{xp:750,level:8});assert.deepEqual(p.achievements,[]);
 assert.doesNotMatch(JSON.stringify(p),/privateAnswer|currentWinStreak|currentStreak|completedByGame|winStreak/);
});
test('new or malformed profile counters never invent a record or favorite',()=>{
 const {profileStats}=require('../lib/social/players');assert.deepEqual(profileStats(),{mostPlayed:[],bestDayScore:null,bestGlobalRank:null,longestStreak:0,gamesPlayed:0,perfectGames:0});
 assert.deepEqual(profileStats({completedByGame:{country:-1,nfl:'99',mlb:NaN},bestFourGameScore:61,bestStreak:'9',completedGames:-1,perfectGames:Infinity}),profileStats());
});

test('profile rarity is computed only from trusted server awards and exposes earned counts only',async()=>{
 const seen=[],backend=()=>({user:async()=>({id:actor}),players:async(owner,action,data)=>action==='profile'?{playerId:target,name:'Maya',sharing:true,relationship:'none',stats:{completedGames:1,fullDays:8},earned:['fake','full-house-level-7']}:{xp:data.xp},achievementRarity:async(owner,id,ids)=>{seen.push({owner,id,ids});return {population:100,counts:{'first-one-down':100,'full-house':50,'full-house-level-7':3,'peaked-early':2,fake:100},updatedAt:'2026-12-15T21:00:00Z',user_id:'private'};}});
 let output;const res={setHeader(){},end:s=>output=JSON.parse(s)};await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend})({method:'GET',url:'/api/social?action=player-profile&id='+target,body:{earned:['peaked-early'],actor:'attacker'},headers:{authorization:'Bearer session'}},res);
 assert.equal(res.statusCode,200);assert.deepEqual(seen[0],{owner:actor,id:target,ids:['first-one-down','full-house','full-house-level-7']});assert.deepEqual(output.achievementRarity.counts,{'first-one-down':100,'full-house-level-7':3});assert.doesNotMatch(JSON.stringify(output),/peaked-early|fake|private/);
});
test('rarity failure does not block a profile; private badges never request public rarity',async()=>{
 for(const sharing of [true,false]){let queries=0,output;const backend=()=>({user:async()=>({id:actor}),players:async(_,action,data)=>action==='profile'?{playerId:target,name:'Maya',sharing,stats:{completedGames:1}}:{xp:data.xp},achievementRarity:async()=>{queries++;throw Error('offline')},avatars:async()=>{throw Error('offline')}}),res={setHeader(){},end:s=>output=JSON.parse(s)};
 await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend})({method:'GET',url:'/api/social?action=player-profile&id='+target,headers:{authorization:'Bearer session'}},res);assert.equal(res.statusCode,200);assert.equal(queries,Number(sharing));assert.equal(output.achievementRarity,undefined);
 }
});
test('own achievement response includes normal goal tiers but never reveals locked hidden awards',async()=>{
 let args,output;const stats={completedGames:1},backend=()=>({user:async()=>({id:actor}),publish:async()=>{},achievements:async()=>stats,achievementNotices:async()=>['first-one-down'],achievementRarity:async(...a)=>{args=a;return {population:50,counts:{'first-one-down':50,'full-house-level-7':2,'peaked-early':1},updatedAt:null}}}),res={setHeader(){},end:s=>output=JSON.parse(s)};
 await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,catalog:()=>{throw Error('unscheduled')}})({method:'GET',url:'/api/social?action=achievements',headers:{authorization:'Bearer session'}},res);
 assert.equal(res.statusCode,200);assert.deepEqual(args,[actor,null,['first-one-down']]);assert.equal(output.rarity.counts['full-house-level-7'],2);assert.equal(output.rarity.counts['peaked-early'],undefined);assert.deepEqual(output.unseen,['first-one-down']);assert.equal(output.completedGames,1);
});

test('profile best Global finish preserves a final rank and rejects invented or malformed ranks',()=>{const {profileStats}=require('../lib/social/players');for(const n of [1,2,51])assert.equal(profileStats({bestGlobalRank:n}).bestGlobalRank,n);for(const value of [undefined,null,0,-1,'1',1.5,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(profileStats({bestGlobalRank:value}).bestGlobalRank,null);});

test('large earned collections round-trip through bounded notices, acknowledgment and rarity reads',async()=>{
 const awards=require('../dist/achievements');
 const scores=Object.fromEntries(['country','nfl','mlb','pop','history','nature'].map(game=>[game,1000]));
 const stats={...Object.fromEntries(awards.definitions.map(a=>[a.metric,1000])),bestFourGameScore:60,perfectByGame:scores,completedByGame:scores};
 const ids=awards.unlockIds(stats),visible=ids.filter(id=>!awards.lookup(id).silent);
 assert.ok(visible.length>128);
 const pending=new Set(),rarities=[];
 const backend=()=>({user:async()=>({id:actor}),achievements:async()=>stats,
  players:async(_,action,data)=>action==='profile'?{playerId:target,name:'Test',stats,sharing:true}:{xp:data.xp},
  achievementNotices:async(owner,earned,ack)=>{
   assert.equal(owner,actor);assert.ok(earned.length<=128&&ack.length<=128);
   earned.forEach(id=>pending.add(id));ack.forEach(id=>pending.delete(id));return [...pending];
  },
  achievementRarity:async(owner,id,batch)=>{
   assert.equal(owner,actor);assert.ok(batch.length<=128);rarities.push(...batch);
   return {population:1,counts:Object.fromEntries(rarities.map(k=>[k,1]))};
  }});
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,catalog:()=>{throw Error('no release')}});
 async function run(action,body){
  let result;const res={setHeader(){},end:s=>result=JSON.parse(s)};
  await handler({url:'/api/social?action='+action,method:body?'PATCH':'GET',headers:{authorization:'Bearer fixture'},body},res);
  assert.equal(res.statusCode,200);return result;
 }
 const own=await run('achievements');assert.deepEqual(own.unseen,visible);assert.deepEqual(rarities,ids);
 rarities.length=0;const profile=await run('player-profile&id='+target);
 assert.deepEqual(rarities,ids);assert.equal(profile.achievementRarity.counts['badge-collector-level-75'],1);
 const ack=await run('achievement-notices',{ids:own.unseen});assert.deepEqual(ack.unseen,[]);
});
