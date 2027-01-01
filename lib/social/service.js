const {createClient}=require('@supabase/supabase-js');
function rpcTimeout(url){
 if(url.includes('/rpc/gf_published_week'))return 500;
 if(url.includes('/rpc/gf_global_board_snapshot'))return 3000;
 return url.includes('/storage/v1/object/sign/')||url.includes('/rpc/gf_achievement_rarity')?1500:10000;
}
const published=new Set();
const pendingWeeks=new Map();

function rankingError(){
 return Object.assign(Error('Could not load Global scores. Try again.'),{status:503});
}
async function readRanking(admin,actor,date,game,signal){
 const request=admin.rpc('gf_world_leaderboard',{p_actor:actor,p_date:date,p_game:game});
 if(signal)request.abortSignal(signal);
 const {data,error}=await request;
 if(error)throw rankingError();
 return data;
}

// A rare slow snapshot can get one extra read. Limit that to one per worker
// per 30s even under load. Never share results or race any writes.
let nextBackup=0;
async function readGlobalSnapshot(admin,args,verified,trace){
 const controller=new AbortController();
 const signal=controller.signal;
 const snapshot=async source=>{
  const {data,error}=await admin.rpc('gf_global_board_snapshot',args).abortSignal(signal).retry(false);
  if(error)throw error;
  // Null is an authoritative mismatch, not a reason to wait for another read.
  return {source,data};
 };
 let delay,deadline,startedStandard=false;
 try{
  const fallbackTime=new Promise(resolve=>{deadline=setTimeout(resolve,1500);});
  const primary=snapshot('primary');
  const backupTime=new Promise(resolve=>{delay=setTimeout(resolve,850);});
  let result=await Promise.race([primary,backupTime]);
  if(result)return result;

  let pending=primary;
  if(performance.now()>=nextBackup){
   nextBackup=performance.now()+30000;
   pending=Promise.any([primary,snapshot('backup')]);
  }
  result=await Promise.race([pending,fallbackTime]);
  if(!result){
   trace.path='timeout';
   // Cold or changed releases still take the ordered publication path.
   if(!verified())return null;
   // The usual read starts on time. A late snapshot can still beat it.
   const {p_actor,p_date,p_game}=args;
   startedStandard=true;
   const standard=readRanking(admin,p_actor,p_date,p_game,signal)
    .then(data=>({source:'standard',data}));
   result=await Promise.any([pending,standard]);
  }
  trace.path=result.source;
  return result;
 }catch{
  if(startedStandard)throw rankingError();
  trace.path='error';
  return null;
 }finally{
  clearTimeout(delay);
  clearTimeout(deadline);
  controller.abort();
 }
}

async function readPublishedWeek(admin,publicationKey,end,definitions){
 const {data,error}=await admin.rpc('gf_published_week',{p_end:end});
 if(error||!Array.isArray(data)||data.length>7*definitions.length)return;
 const expected=new Set();
 const day=new Date(end+'T12:00:00Z');
 for(let i=0;i<7;i++){
  const date=day.toISOString().slice(0,10);
  for(const game of definitions)expected.add(game.id+':'+date);
  day.setUTCDate(day.getUTCDate()-1);
 }
 for(const row of data){
  if(!expected.delete(row?.id)||typeof row.hash!=='string'||!/^[a-f0-9]{64}$/.test(row.hash))return;
 }
 return new Set(data.map(({id,hash})=>publicationKey(id,hash)));
}

function service(env=process.env){
 const url=env.SUPABASE_URL,key=env.SUPABASE_SECRET_KEY,publishable=env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!publishable)throw Object.assign(Error('Friends is not configured yet.'),{status:503});
 const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,init)=>{
  const timeout=AbortSignal.timeout(rpcTimeout(String(url)));
  const signal=init?.signal?AbortSignal.any([init.signal,timeout]):timeout;
  return fetch(url,{...init,signal});
 }}};
 const publicationKey=(id,hash)=>url+':'+id+':'+hash;
 let week;
 // One in-flight read can serve both scopes. A completed day check never
 // counts as having checked the other six days for a weekly request.
 async function prime(end,definitions,scope){
   // This marker only suppresses duplicate probes. Missing releases still
   // take the normal publish path, which checks the exact local hash.
   const lookup=url+':'+end,probe=scope+':'+lookup;
   week=undefined;
   let task=pendingWeeks.get(lookup);
   if(!task&&published.has(probe))return;
   if(published.size>1000)published.clear();
   published.add(probe);
   if(!task){
    task=readPublishedWeek(admin,publicationKey,end,definitions)
     .catch(()=>{/* Older schemas and failed reads fall back to normal publication. */})
     .finally(()=>pendingWeeks.delete(lookup));
    pendingWeeks.set(lookup,task);
   }
   // Only share the read. Each request must reach an exact release in its
   // ordered publication loop before it can warm the process-wide cache.
   week={probe,confirmed:await task};
 }

 const admin=createClient(url,key,options),auth=createClient(url,publishable,options);
 const avatar=require('./avatars').avatarService({rpc:(name,args)=>admin.rpc(name,args),storage:admin.storage,maintenanceKey:url,allowPrivateArt:env.VERCEL_ENV==='production'});
 return {
  ...avatar,
  primeWeek:(end,definitions)=>prime(end,definitions,'week'),
  primeToday:(end,definitions)=>prime(end,definitions,'today'),
  async privatePrize(actor,ack=false){
   const {data,error}=await admin.rpc('gf_private_prize',{p_actor:actor,p_ack:ack});
   if(error)throw Error('Prize unavailable');
   return data;
  },
  async prizeMetadata(actor){
   const {data,error}=await admin.rpc('gf_prize_metadata',{p_actor:actor});
   if(error)throw Error('Picture unavailable');
   return data;
  },
  async prizePicture(actor){
   const {data,error}=await admin.rpc('gf_prize_picture',{p_actor:actor});
   if(error)throw Error('Picture unavailable');
   return data;
  },
  ...require('./avatar-store').avatarStoreService({rpc:(name,args)=>admin.rpc(name,args)}),
  async user(token){const {data,error}=await auth.auth.getUser(token);if(error||!data.user?.email_confirmed_at||data.user.is_anonymous)throw Object.assign(Error('Please sign in again.'),{status:401});const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());const {data:active,error:sessionError}=await admin.rpc('gf_session_active',{p_actor:data.user.id,p_session:claims.session_id});if(sessionError)throw Object.assign(Error('Could not verify your session.'),{status:503});if(!active)throw Object.assign(Error('Please sign in again.'),{status:401});const {data:limited,error:limitError}=await admin.rpc('gf_rate_limit',{p_actor:data.user.id});if(limitError)throw Object.assign(Error('Could not connect.'),{status:503});if(!limited)throw Object.assign(Error('Too many requests. Try again in a minute.'),{status:429});return data.user;},
  async call(actor,action,data={}){const {data:result,error}=await admin.rpc('gf_social',{p_actor:actor,p_action:action,p_data:data});if(error){const message=error.message||'';const known=['invite_limit','invite_unavailable','self_invite','friend_limit','result_conflict','release_closed','release_unavailable','invalid_name','profile_required','selection_required'];const code=known.find(x=>message.includes(x));const messages={invite_limit:'You have 10 active invite links. Revoke one in Account to make another.',invite_unavailable:'That invite is no longer available.',self_invite:'That is your own invite.',friend_limit:'The friends list is full.',result_conflict:'Your first score is already saved.',release_closed:'This day’s leaderboard is closed.',release_unavailable:'This game is not available.',invalid_name:'Use a name with 1–30 characters.',profile_required:'Please open Friends and finish signing in.',selection_required:'Choose your four games before playing.'};throw Object.assign(Error(messages[code]||'Could not save. Try again.'),{status:code==='result_conflict'?409:code?400:503});}return result;},
  async dailySelection(actor,date,games=null){const {data,error}=await admin.rpc('gf_daily_selection',{p_actor:actor,p_date:date,p_games:games});if(error){const message=error.message||'';const known=/invalid_selection|selection_already_started|invalid_selection_date/.test(message);throw Object.assign(Error(known?'Your daily selection could not be changed. Reload to check your four.':'Could not load your four games. Try again.'),{status:known?409:503});}return data;},
  async setupProfile(actor,name,globalVisible){const {data,error}=await admin.rpc('gf_profile_setup',{p_actor:actor,p_name:name,p_global:globalVisible});if(error)throw Object.assign(Error('Could not save your profile. Try again.'),{status:400});return data;},
  async globalSnapshot(actor,date,game,hashes,trace={}){
   const verified=()=>Object.entries(hashes).every(([id,hash])=>published.has(publicationKey(id,hash)));
   const result=await readGlobalSnapshot(admin,{p_actor:actor,p_date:date,p_game:game,p_expected:hashes},verified,trace);
   if(!result)return null;
   if(result.source==='standard')return verified()?{board:result.data}:null;
   const {data}=result;
   if(published.size>1000)published.clear();
   const ready=Array.isArray(data?.board?.rows);
   // A restored database can be missing a previously verified snapshot.
   for(const [id,hash] of Object.entries(hashes)){
    const key=publicationKey(id,hash);
    if(ready)published.add(key);else published.delete(key);
   }
   const probe='today:'+url+':'+date;
   if(!ready){trace.path='unverified';published.delete(probe);return null;}
   if(game==='all')published.add(probe);
   // Never put raw storage paths on the board sent to the browser.
   return {board:data.board,avatars:()=>data.pictures?avatar.presentAvatars(data.pictures):null};
  },
  worldLeaderboard:(actor,date,game)=>readRanking(admin,actor,date,game),
  async achievementNotices(actor,earned,ack){const {data,error}=await admin.rpc('gf_achievement_notices',{p_actor:actor,p_earned:earned,p_ack:ack});if(error)throw Object.assign(Error('Could not save achievement notices. Try again.'),{status:503});return data;},
  async podiumRewards(actor,ack=[]){const {data,error}=await admin.rpc('gf_podium_rewards',{p_actor:actor,p_ack:ack});if(error)throw Object.assign(Error('Could not load podium rewards. Try again.'),{status:503});return data;},
  async achievementRarity(actor,player,earned){const {data,error}=await admin.rpc('gf_achievement_rarity',{p_actor:actor,p_player:player,p_earned:earned});if(error)throw Error('Could not load rarity.');return data;},
  async achievements(actor){const {data,error}=await admin.rpc('gf_achievement_stats',{p_actor:actor});if(error)throw Object.assign(Error('Could not load achievements. Try again.'),{status:503});return data;},
  async achievementActivity(actor,kind,release,round){const {data,error}=await admin.rpc('gf_achievement_activity',{p_actor:actor,p_kind:kind,p_release:release??null,p_round:round??null});if(error)throw Object.assign(Error('Could not save activity.'),{status:400});return data;},
  async players(actor,action,payload={}){const {data,error}=await admin.rpc('gf_players',{p_actor:actor,p_action:action,p_data:payload});if(error){const codes={request_wait:'Please wait a week before sending another request.',request_limit:'Too many pending requests. Try again later.',friend_limit:'The friends list is full.',player_unavailable:'This player is not available.',request_unavailable:'This request is no longer available.',profile_required:'Finish setting up your account first.'};const message=Object.keys(codes).find(k=>error.message.includes(k));throw Object.assign(Error(codes[message]||'Could not update players. Try again.'),{status:message==='player_unavailable'?404:400});}return data;},
  async deliverFriendMail(actor){return require('./friend-email').deliver({actor,env,mail:async(owner,action,payload={})=>{const {data,error}=await admin.rpc('gf_friend_mail',{p_actor:owner,p_action:action,p_data:payload});if(error)throw Error('mail_unavailable');return data;},signInLink:async(user,requestId)=>{const {data,error}=await admin.auth.admin.generateLink({type:'magiclink',email:user.email,options:{redirectTo:'https://www.playgofigure.com/auth/confirm/'}});if(error||data?.user?.id!==user.id||!data?.properties?.hashed_token)throw Error('link_unavailable');return 'https://www.playgofigure.com/auth/confirm/#'+new URLSearchParams({flow:'friend-request',request:requestId,token_hash:data.properties.hashed_token});},recipient:async id=>{const {data,error}=await admin.auth.admin.getUserById(id);if(error)throw Error('recipient_unavailable');return data.user;}});},
  async worldPreference(actor,enabled){const {data,error}=await admin.rpc('gf_world_preference',{p_actor:actor,p_enabled:enabled});if(error)throw Object.assign(Error('Choose a display name before joining Global.'),{status:400});return data;},
  async deleteAccount(id,token){
   const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
   const {data:recent,error:recentError}=await admin.rpc('gf_session_recent',{p_actor:id,p_session:claims.session_id});
   if(recentError)throw Object.assign(Error('Could not verify your session.'),{status:503});
   if(!recent)throw Object.assign(Error('Please sign out and sign in again before deleting your account.'),{status:401});
   const locked=await avatar.beginAvatarDelete(id);let deleted=false;
   try{
    if(locked)await avatar.clearAvatarFiles(locked.playerId);
    const {error:signoutError}=await admin.auth.admin.signOut(token,'global');if(signoutError)throw Object.assign(Error('Could not revoke sessions.'),{status:503});
    const {error}=await admin.auth.admin.deleteUser(id);if(error)throw Object.assign(Error('Could not delete account. Try again.'),{status:503});deleted=true;
   }finally{if(!deleted&&locked)await avatar.cancelAvatarDelete(id).catch(()=>{});}
  },
  async snapshot(id){const {data,error}=await admin.rpc('gf_release_snapshot',{p_id:id});if(error)throw Object.assign(Error('Could not load the saved game.'),{status:503});return data;},
  isPublished(id,hash){return published.has(publicationKey(id,hash));},
  async publish(r){
   const cacheKey=publicationKey(r.id,r.hash);
   if(published.has(cacheKey))return;
   if(!week?.confirmed?.has(cacheKey)){
    const {error}=await admin.rpc('gf_publish_release',{p_data:r});
    if(error){
     if(week){published.delete(week.probe);week=undefined;}
     throw Object.assign(Error('Game version changed. Please reload.'),{status:409});
    }
   }
   if(published.size>1000)published.clear();
   published.add(cacheKey);
  }

 };
}
module.exports={service};
