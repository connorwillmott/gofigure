const prize=require('../lib/social/private-prize');
const crypto=require('node:crypto');
const games=require('../dist/games'),{build}=require('../lib/leaderboard'),{release}=require('../lib/social/catalog'),{grade}=require('../lib/social/scorer'),{service}=require('../lib/social/service');
const achievements=require('../dist/achievements');
const players=require('../lib/social/players');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
// Each database call accepts at most 128 IDs and returns the full updated
// snapshot. Keep writes ordered and still read the snapshot for an empty list.
async function awardBatches(ids,write){
 let snapshot;
 for(let i=0;i<Math.max(1,ids.length);i+=128)snapshot=await write(ids.slice(i,i+128));
 return snapshot;
}
// Only expose the fields used for sync. Bound uncompressed response bytes
// as well as rows so longer editions don't silently grow slow-link transfers.
function syncPage(batch){
 const rows=[];
 let bytes=32;
 for(const {id,game,edition,date,points,acceptedAt} of batch){
  const row={id,game,edition,date,points,acceptedAt};
  bytes+=Buffer.byteLength(JSON.stringify(row))+1;
  if(bytes>256*1024){
   if(!rows.length)fail('History row is too large.',503);
   break;
  }
  rows.push(row);
 }
 return {rows,more:rows.length<batch.length||batch.length===100||batch.length===2000};
}
function createHandler({env=process.env,backend=service,now=()=>new Date(),catalog=release}={}){
 // Only the bundled calendar is immutable for the lifetime of this handler.
 // Keep fingerprints, never game payloads or account data. The service still
 // decides if this exact release has been published for its current project.
 const bundledHashes=new Map();
 function rememberHash(id,hash){
  if(bundledHashes.size>=128)bundledHashes.delete(bundledHashes.keys().next().value);
  bundledHashes.set(id,hash);
 }
 async function ensureRelease(api,game,date){
  const id=game+':'+date;
  const remember=catalog===release&&typeof api.isPublished==='function';
  if(remember&&bundledHashes.has(id)&&api.isPublished(id,bundledHashes.get(id)))return true;
  let current;
  try{current=catalog(game,date);}catch{return false;}
  await api.publish(current);
  if(remember)rememberHash(id,current.hash);
  return true;
 }
 async function globalSnapshot(api,viewer,date,game,trace){
  if(!api.globalSnapshot||catalog!==release)return null;
  const hashes={};
  for(const definition of games.definitions){
   if(game!=='all'&&game!==definition.id)continue;
   const id=definition.id+':'+date;
   if(!bundledHashes.has(id)){
    let current;
    try{current=catalog(definition.id,date);}catch{return null;}
    rememberHash(id,current.hash);
   }
   hashes[id]=bundledHashes.get(id);
  }
  return api.globalSnapshot(viewer,date,game,hashes,trace);
 }
 async function levels(api,actor,result){
  if(!actor||!api.players||!result.rows?.some(r=>r.playerId))return result;
  try{
   const ids=result.rows.filter(r=>r.playerId).slice(0,201).map(r=>r.playerId),byId=new Map();
   for(let start=0;start<ids.length;start+=21){
    const records=await api.players(actor,'summaries',{ids:ids.slice(start,start+21)});
    const fresh=[];for(const record of records){if(Number.isSafeInteger(record.cachedXp)&&record.cachedXp>=0)byId.set(record.playerId,record.cachedXp);else fresh.push({id:record.playerId,xp:players.experience(record.stats,record.earned).xp});}
    if(fresh.length){const saved=await api.players(actor,'experience-batch',{records:fresh});for(const record of saved)byId.set(record.playerId,record.experience.xp);}
   }
   return {...result,rows:result.rows.map(r=>byId.has(r.playerId)?{...r,experience:{xp:byId.get(r.playerId),level:1+Math.floor(byId.get(r.playerId)/100)}}:r)};
  }catch{return result;}
 }
 async function avatarMap(avatars,actor,result){
  if(!avatars||!result.rows?.length)return;
  const ids=result.rows.map(r=>r.playerId).filter(Boolean).slice(0,201);
  if(!ids.length)return;
  try{return await avatars(actor,ids);}catch{/* Keep ranks and XP if pictures fail. */}
 }
 async function decorateBoard(api,actor,board,avatars=api.avatars){
  // Both lookups use only the verified viewer and the ranked player IDs.
  const [result,map]=await Promise.all([levels(api,actor,board),avatarMap(avatars,actor,board)]);
  if(!map)return result;
  return {...result,rows:result.rows.map(r=>({...r,avatar:map[r.playerId]||{kind:'initials'}}))};
 }
 return async(req,res)=>{
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.setHeader('Vary','Origin, Authorization');res.setHeader('X-Content-Type-Options','nosniff');
  try{
   if(env.GOFIGURE_SOCIAL_ENABLED!=='true')fail('Friends is not available yet.',503);
   const origin=req.headers.origin,allowed=(env.SOCIAL_ALLOWED_ORIGINS||'').split(',').filter(Boolean);
   if(origin&&!allowed.includes(origin))fail('Request not allowed.',403);
   if(!['GET','POST','PATCH','DELETE'].includes(req.method))fail('Method not allowed.',405);
   const earlyQuery=new URL(req.url,'http://localhost').searchParams;
   if(earlyQuery.get('action')==='equipped-art'&&req.method==='GET'){
    if(!prize.enabled(env))fail('Not found.',404);
    // An absent RPC during rollout is indistinguishable from no equipped image.
    let png;
    try{png=prize.decode(await backend(env).prizePicture(null));}catch{}

    if(!png)fail('Not found.',404);
    res.setHeader('Content-Type','image/png');
    res.setHeader('Content-Length',png.length);res.end(png);return;
   }
   if(earlyQuery.get('action')==='world-leaderboard'&&req.method==='GET'){
    const game=earlyQuery.get('game')||'all',day=earlyQuery.get('day')||'today';if(!['today','yesterday'].includes(day)&&!(/^[0-7]$/.test(day)))fail('Invalid day.');if(!['all','country','pop','history','nature','nfl','mlb'].includes(game))fail('Invalid filter.');
    const start=performance.now();
    const api=backend(env),bearer=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];
    if(req.headers.authorization&&(!bearer||bearer.length>8192))fail('Please sign in.',401);
    const viewer=bearer?(await api.user(bearer)).id:null,today=games.pacificDate(now());
    const daysAgo=day==='today'?0:day==='yesterday'?1:Number(day),date=new Date(Date.parse(today+'T12:00:00Z')-daysAgo*86400000).toISOString().slice(0,10);
    const ready=performance.now();
    const trace={};
    const snapshot=daysAgo===0?await globalSnapshot(api,viewer,date,game,trace):null;
    const checked=performance.now();
    let board=snapshot?.board;
    if(!board){
     if(daysAgo===0&&game==='all')await api.primeToday?.(today,games.definitions);
     if(daysAgo===0)for(const definition of games.definitions){if(game!=='all'&&game!==definition.id)continue;await ensureRelease(api,definition.id,today);}
     board=await api.worldLeaderboard(viewer,date,game);
    }
    const ranked=performance.now();
    const result=await decorateBoard(api,viewer,board,snapshot?.avatars);
    const timings={setup:ready-start,snapshot:checked-ready,standard:ranked-checked,profiles:performance.now()-ranked};
    const phases=Object.entries(timings).map(([key,ms])=>key+';dur='+ms.toFixed(1));
    if(trace.path)phases.push('snapshot_path;desc="'+trace.path+'"');
    res.setHeader('Server-Timing',phases.join(', '));
    if(!viewer&&!result.rows?.some(row=>row.avatar?.prize))res.setHeader('Cache-Control','public, max-age=0, s-maxage=30, stale-while-revalidate=30');
    res.statusCode=200;res.end(JSON.stringify(result));return;
   }
   const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];if(!token||token.length>8192)fail('Please sign in.',401);
   const api=backend(env),user=await api.user(token);
   const bodyLimit=earlyQuery.get('action')==='avatar'&&req.method==='POST'?140000:16384;
   let data=req.body||{};
   if(typeof data==='string'){if(Buffer.byteLength(data)>bodyLimit)fail('Request too large.',413);try{data=JSON.parse(data);}catch{fail('Invalid request.');}}
   if(!data||Array.isArray(data)||typeof data!=='object'||Buffer.byteLength(JSON.stringify(data))>bodyLimit)fail('Invalid request.');
   const query=new URL(req.url,'http://localhost').searchParams,action=query.get('action'),today=games.pacificDate(now());
   let result;
   if(['avatar-store-notice','avatar-store-visit'].includes(action)){
    if(env.GOFIGURE_AVATAR_STORE_ENABLED!=='true')fail('The avatar store is not open yet.',404);
    if(action==='avatar-store-visit'?req.method!=='POST':!['GET','POST'].includes(req.method))fail('Method not allowed.',405);
    if(Object.keys(data).length)fail('Invalid store request.');
    result=action==='avatar-store-visit'?await api.avatarStoreVisit(user.id):await api.avatarStoreNotice(user.id,req.method==='POST');
   }else if(['avatar-game-start','avatar-game-claim'].includes(action)){
    if(env.GOFIGURE_AVATAR_STORE_ENABLED!=='true')fail('The avatar store is not open yet.',404);
    if(req.method!=='POST')fail('Method not allowed.',405);
    result=await require('../lib/social/mini-games').play(api,user.id,action,data);
   }else if(['avatar-store-start','avatar-store-claim'].includes(action)){
    if(env.GOFIGURE_AVATAR_STORE_ENABLED!=='true')fail('The avatar store is not open yet.',404);
    if(req.method!=='POST')fail('Method not allowed.',405);
    const claim=require('../lib/social/avatar-store').input(action==='avatar-store-start'?'start':'claim',data);
    result=await api.avatarStoreSpot(user.id,claim);
   }else if(action==='avatar-market'){
    if(env.GOFIGURE_AVATAR_STORE_ENABLED!=='true')fail('The avatar store is not open yet.',404);
    if(req.method!=='POST')fail('Method not allowed.',405);
    // A session change during token refresh must not replay another player's checkout.
    const {expectedAccount,...intent}=data;
    if(expectedAccount!==user.id)fail('Account changed. Reload the store.',403);
    result=await api.marketTrade(user.id,require('../lib/social/avatar-store').marketInput(intent));
   }else if(['avatar-store','avatar-store-quote','avatar-store-purchase','avatar-store-equip'].includes(action)){
    if(env.GOFIGURE_AVATAR_STORE_ENABLED!=='true')fail('The avatar store is not open yet.',404);
    const operation={'avatar-store':'state','avatar-store-quote':'quote','avatar-store-purchase':'purchase','avatar-store-equip':'equip'}[action];
    if(req.method!==(operation==='state'?'GET':'POST'))fail('Method not allowed.',405);
    const choice=operation==='state'?null:require('../lib/social/avatar-store').input(operation,data);
    if(operation==='equip'&&choice.id===prize.id&&!prize.enabled(env))fail('Not found.',404);
    // Refresh through the existing verified profile calculation, never browser XP.
    // A receipt retry can then return the old drop with the current wallet balance.
    const settings=await api.players(user.id,'settings');
    const raw=await api.players(user.id,'profile',{id:settings.playerId});
    await api.players(user.id,'experience',{id:settings.playerId,xp:players.experience(raw.stats,raw.earned).xp});
    result=operation==='state'?await api.avatarStoreState(user.id):operation==='quote'?await api.avatarStoreQuote(user.id,choice):operation==='purchase'?await api.avatarStorePurchase(user.id,choice):await api.saveStoreAvatar(user.id,choice);
    if((operation==='state'||operation==='purchase')&&api.marketState){
     // Staged rollout: an absent market RPC must never prevent ordinary play.
     const market=await api.marketState(user.id).catch(()=>null);
     if(market)result.market=market;
    }
    if(operation==='state'&&result.gifts?.includes(prize.id)){
     if(prize.enabled(env))result.privateGift=await prize.artwork(api,user.id);
     else result.gifts=result.gifts.filter(id=>id!==prize.id);
    }
   }else if(action==='avatar'&&['GET','POST'].includes(req.method)){
    result=req.method==='GET'?await api.avatarSettings(user.id):await api.saveAvatar(user.id,require('../lib/social/avatars').input(data));
   }else if(action==='avatar-notice'&&['GET','POST'].includes(req.method)){
    result=await api.avatarNotice(user.id,req.method==='POST',today);
   }else if(action==='daily-selection'&&['GET','POST'].includes(req.method)){
    const date=(req.method==='POST'?data.date:query.get('date'))||today;
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date||date>today||req.method==='POST'&&date!==today)fail('Invalid selection date.');
    const requested=req.method==='POST'?data.games:null;
    if(req.method==='POST'&&(!Array.isArray(requested)||requested.length!==4||new Set(requested).size!==4||!requested.every(id=>games.definitions.some(g=>g.id===id))))fail('Choose four different games.');
    if(date===today&&req.method==='GET')await api.primeToday?.(today,games.definitions);
    const available=[];
    for(const definition of games.definitions){if(await ensureRelease(api,definition.id,date))available.push(definition.id);}
    if(requested&&!requested.every(id=>available.includes(id)))fail('One of those games is not available today.');
    result=await api.dailySelection(user.id,date,requested);
   }else if(action==='player-settings'&&['GET','PATCH'].includes(req.method)){
    if(req.method==='PATCH'&&((data.sharing!==undefined&&typeof data.sharing!=='boolean')||(data.email!==undefined&&typeof data.email!=='boolean')))fail('Invalid preference.');
    result=await api.players(user.id,'settings',req.method==='PATCH'?{...data.sharing!==undefined&&{sharing:data.sharing},...data.email!==undefined&&{email:data.email}}:{});
   }else if(action==='player-search'&&req.method==='GET'){
    const q=(query.get('q')||'').trim();if(q.length<2||[...q].length>30)fail('Type at least 2 characters.');result=await api.players(user.id,'search',{q});
   }else if(action==='player-profile'&&req.method==='GET'){
    const id=query.get('id');if(!UUID.test(id||''))fail('Invalid player.');
    const raw=await api.players(user.id,'profile',{id});const calculated=players.experience(raw.stats,raw.earned);
    const saved=await api.players(user.id,'experience',{id,xp:calculated.xp});result=players.card(raw,saved.xp);
    await Promise.allSettled([
     (async()=>{if(result.sharing&&api.achievementRarity){const snapshot=await awardBatches(players.qualifiedIds(raw.stats,raw.earned),ids=>api.achievementRarity(user.id,id,ids));result.achievementRarity=players.raritySnapshot(snapshot,result.achievements);}})(),
     (async()=>{if(api.avatars)result.avatar=(await api.avatars(user.id,[id]))[id];})()
    ]); // Optional picture / rarity failures never block the profile.

   }else if(action==='friend-inbox'&&req.method==='GET'){
    result=await api.players(user.id,'inbox');if(result.emailPending&&api.deliverFriendMail)await api.deliverFriendMail(user.id).catch(()=>{});
   }else if(action==='friend-request'&&req.method==='POST'){
    if(!UUID.test(data.id||''))fail('Invalid player.');result=await api.players(user.id,'request',{id:data.id});
    if(result.emailPending&&api.deliverFriendMail)await api.deliverFriendMail(user.id).catch(()=>{});
   }else if(action==='friend-respond'&&req.method==='POST'){
    if(!UUID.test(data.id||'')||!['accept','decline','cancel'].includes(data.decision))fail('Invalid request.');result=await api.players(user.id,data.decision,{id:data.id});
   }else if(action==='achievements'&&req.method==='GET'){
    for(const definition of games.definitions){await ensureRelease(api,definition.id,today);}
    const stats=await api.achievements(user.id);
    const earned=achievements.unlockIds(stats);
    const [unseen,podiumRewards]=await Promise.all([
     awardBatches(earned.filter(id=>!achievements.lookup(id)?.silent),ids=>api.achievementNotices(user.id,ids,[])),
     api.podiumRewards?.(user.id).catch(()=>[]) // A rollout/outage must not hide achievement notices.
    ]);
    result={...stats,unseen,...podiumRewards&&{podiumRewards}};
    if(prize.enabled(env)&&api.privatePrize&&env.GOFIGURE_AVATAR_STORE_ENABLED==='true'){
     try{
      const notice=await api.privatePrize(user.id);
      if(notice?.id===prize.id&&typeof notice.heading==='string'&&notice.heading.trim()&&notice.heading.length<=100){
       result.privatePrize={heading:notice.heading,using:notice.using===true,version:notice.version,...await prize.artwork(api,user.id)};
      }
     }catch{/* Retry on the next visit without losing podium or achievement notices. */}
    }
    if(api.achievementRarity)try{const snapshot=await awardBatches(earned,ids=>api.achievementRarity(user.id,null,ids));result.rarity=players.raritySnapshot(snapshot,players.visibleIds(stats));}catch{/* Keep badges usable while rarity is unavailable. */}
   }else if(action==='achievement-activity'&&req.method==='POST'){
    if(!['score-revisit','leaderboard-check','answer-review'].includes(data.kind))fail('Invalid activity.');
    let releaseId=null;
    if(data.kind==='leaderboard-check'){
     if(data.game!==undefined||data.date!==undefined||data.round!==undefined)fail('Invalid activity.');
    }else{
     if(!games.definitions.some(g=>g.id===data.game)||typeof data.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Number.isFinite(Date.parse(data.date+'T12:00:00Z'))||new Date(data.date+'T12:00:00Z').toISOString().slice(0,10)!==data.date||data.date>today)fail('Invalid activity.');
     if(data.kind==='answer-review'?!Number.isInteger(data.round)||data.round<0||data.round>4:data.round!==undefined)fail('Invalid activity.');
     releaseId=data.game+':'+data.date;
    }
    result=await api.achievementActivity(user.id,data.kind,releaseId,data.round);
   }else if(action==='acknowledge-prize'&&req.method==='POST'){
    if(!prize.enabled(env))fail('Not found.',404);
    await api.privatePrize(user.id,true);
    result={ok:true};
   }else if(action==='achievement-notices'&&req.method==='PATCH'){
    if(!Array.isArray(data.ids)||data.ids.length>256||new Set(data.ids).size!==data.ids.length||!data.ids.every(id=>typeof id==='string'&&!!achievements.lookup(id)))fail('Invalid achievements.');
    if(data.podiumDays!==undefined&&(!Array.isArray(data.podiumDays)||data.podiumDays.length>20||!data.podiumDays.every(day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T12:00:00Z'))&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day&&day<today)))fail('Invalid reward dates.');
    result={unseen:await awardBatches(data.ids,ids=>api.achievementNotices(user.id,[],ids))};
    if(data.podiumDays?.length){
     if(!api.podiumRewards)fail('Podium rewards are not available yet.',503);
     result.podiumRewards=await api.podiumRewards(user.id,[...new Set(data.podiumDays)]);
    }
   }else if(action==='world-preference'&&['GET','PATCH'].includes(req.method)){
    if(req.method==='PATCH'&&typeof data.enabled!=='boolean')fail('Invalid preference.');
    result=await api.worldPreference(user.id,req.method==='PATCH'?data.enabled:null);
   }else if(action==='profile'&&['GET','PATCH'].includes(req.method)){
    if(req.method==='PATCH'&&(typeof data.displayName!=='string'||[...data.displayName.trim()].length<1||[...data.displayName.trim()].length>30||/[\x00-\x1f\x7f]/.test(data.displayName)))fail('Use a name with 1–30 characters.');
    if(req.method==='PATCH'&&data.worldVisible!==undefined){if(typeof data.worldVisible!=='boolean')fail('Invalid preference.');result=await api.setupProfile(user.id,data.displayName,data.worldVisible);}
    else result=await api.call(user.id,'profile',req.method==='PATCH'?{displayName:data.displayName}:{});
   }else if(action==='history'&&req.method==='GET'){
    const before=query.get('before'),beforeId=query.get('beforeId');
    if(before&&(!Number.isFinite(Date.parse(before))||typeof beforeId!=='string'||beforeId.length>100))fail('Invalid page.');
    const cursor=before?{before,beforeId}:{};
    const sync=query.get('sync')==='1';
    if(sync)cursor.sync=true;
    const batch=await api.call(user.id,'history_page',cursor);
    if(!Array.isArray(batch))fail('Invalid history page.',503);
    // Older databases ignore sync. An exact 100 may be their full first
    // page, so keep the legacy response and let the client continue.
    const legacy=batch.length===100&&Buffer.byteLength(JSON.stringify(batch))<=256*1024;
    result=sync&&!legacy?syncPage(batch):batch;
   }else if(action==='review'&&req.method==='GET'){
    const game=query.get('game');if(!games.definitions.some(g=>g.id===game))fail('Invalid game.');
    const releaseId=game+':'+today;
    result=await api.call(user.id,'review',{release:releaseId});
    if(result){
     result={...result,releaseId,game,date:today,edition:null};
     if(api.snapshot){const saved=await api.snapshot(releaseId);result.contentHash=saved?.hash;if(saved?.id===releaseId&&saved.game===game&&saved.date===today&&typeof saved.edition==='string')result.edition=saved.edition;}
    }
   }else if(action==='blocks'&&req.method==='GET')result=await api.call(user.id,'blocks');
   else if(action==='imports'&&req.method==='GET')result=await api.call(user.id,'imports');
   else if(action==='imports'&&req.method==='POST'){
    if(!Array.isArray(data.records)||data.records.length>1000||!data.records.every(r=>games.definitions.some(g=>g.id===r.game)&&typeof r.edition==='string'&&r.edition.length<=100&&Number.isInteger(r.score)&&r.score>=0&&r.score<=15))fail('Invalid history.');
    result=await api.call(user.id,'import',{records:data.records.map(({game,edition,score})=>({game,edition,score}))});
   }else if(action==='account'&&req.method==='DELETE'){
    if(data.confirm!=='DELETE')fail('Type DELETE to confirm.');
    if(!user.last_sign_in_at||now()-new Date(user.last_sign_in_at)>10*60*1000)fail('Please sign out and sign in again before deleting your account.',401);
    await api.deleteAccount(user.id,token);result={deleted:true};
   }else if(action==='leaderboard'&&req.method==='GET'){
    const game=query.get('game')||'all',period=query.get('period')||'today';
    if(!['all','country','pop','history','nature','nfl','mlb'].includes(game)||!['today','week'].includes(period))fail('Invalid filter.');
    const start=period==='week'?new Date(Date.parse(today+'T12:00:00Z')-6*86400000).toISOString().slice(0,10):today;
    if(game==='all'){
     if(period==='week')await api.primeWeek?.(today,games.definitions);
     else await api.primeToday?.(today,games.definitions);
    }
    // Resolve only releases actually published in the shared calendars.
    for(let day=start;day<=today;day=new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10)){
     for(const definition of games.definitions){if(game!=='all'&&game!==definition.id)continue;await ensureRelease(api,definition.id,day);}
    }
    const raw=await api.call(user.id,action,{start,end:today,game});
    if(api.players){const links=await api.players(user.id,'links',{ids:raw.people.map(p=>p.id)});raw.people=raw.people.map(p=>({...p,playerId:links[p.id]}));}
    result=await decorateBoard(api,user.id,{...build({...raw,start,end:today,game}),viewer:user.id,start,end:today});
   }else if(action==='invites'&&req.method==='POST'){
    const token=crypto.randomBytes(32).toString('base64url');await api.call(user.id,'invite_create',{hash:sha(token)});result={token,expiresInDays:7};
   }else if(action==='invites'&&req.method==='GET')result=await api.call(user.id,'invites');
   else if(action==='invites'&&req.method==='DELETE'){
    if(!/^[a-f0-9]{64}$/.test(data.id||''))fail('Invalid invitation.');result=await api.call(user.id,'invite_revoke',{hash:data.id});
   }else if(['invite-preview','invite-accept'].includes(action)&&req.method==='POST'){
    if(!/^[A-Za-z0-9_-]{43}$/.test(data.token||''))fail('Invalid invitation.');result=await api.call(user.id,action==='invite-preview'?'invite_preview':'invite_accept',{hash:sha(data.token)});
   }else if(['remove','block','unblock'].includes(action)&&req.method==='POST'){
    if(!UUID.test(data.id||'')||data.id===user.id)fail('Invalid player.');result=await api.call(user.id,action==='remove'?'friend_remove':action,{id:data.id});
   }else if(action==='results'&&req.method==='POST'){
    if(!games.definitions.some(g=>g.id===data.game)||typeof data.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Number.isFinite(Date.parse(data.date+'T12:00:00Z'))||new Date(data.date+'T12:00:00Z').toISOString().slice(0,10)!==data.date||data.date>today||Date.parse(today+'T12:00:00Z')-Date.parse(data.date+'T12:00:00Z')>7*86400000)fail('This game is closed for the friends leaderboard.');
    const r=await api.snapshot?.(data.game+':'+data.date)||catalog(data.game,data.date);if(data.edition!==r.edition||data.contentHash!==r.hash)fail('Game version changed. Please reload.',409);
    const checked=grade(data.game,r.payload,data.transcript);
    for(const definition of games.definitions){await ensureRelease(api,definition.id,today);}
    await api.publish(r);
    if(data.date<today){const existing=await api.call(user.id,'review',{release:r.id});if(existing){if(!require('node:util').isDeepStrictEqual(existing.transcript,checked.transcript))fail('Your first score is already saved.',409);result={status:'existing',points:existing.points};}else{await api.call(user.id,'import',{records:[{game:r.game,edition:r.edition,score:checked.points}]});result={status:'private',points:checked.points};}}else result=await api.call(user.id,'result',{release:r.id,roundPoints:checked.roundPoints,hash:checked.hash,transcript:checked.transcript});
   }else if(action==='release'&&req.method==='GET'){
    const r=catalog(query.get('game'),today);result={id:r.id,edition:r.edition,date:r.date,contentHash:r.hash};
   }else fail('Not found.',404);
   res.statusCode=200;res.end(JSON.stringify(result));
  }catch(error){res.statusCode=error.status||503;res.end(JSON.stringify({error:error.status?error.message:'Could not connect. Try again.',...(/^(?:store_[a-z_]+|market_[a-z_]+|game_invalid|game_replaced|avatar_locked)$/.test(error.code||'')?{code:error.code}:{})}));}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
