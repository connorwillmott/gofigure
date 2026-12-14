const {createClient}=require('@supabase/supabase-js');
const {scopedStorage}=require('./storage');
const config=window.GoFigureSocialConfig||{},enabled=config.enabled===true;
let user=null,generation=0,sdk=null,inflight=null,accountResults={},authTransition=false;
let historySync=null,identityUncertain=false;
const hasCachedAuth=()=>{try{return !!localStorage.getItem('gf-auth-session-v1');}catch{return false;}};
const listeners=new Set();
const track=(name,properties={})=>{try{window.GoFigureAnalytics?.track(name,properties);}catch{}};
const authFailure=error=>error?.status===429?'rate_limited':error?.name==='AuthRetryableFetchError'||error?.name==='TypeError'?'network':'service';
const emit=detail=>listeners.forEach(fn=>fn(detail));
const safeStorage=()=>{try{return scopedStorage(localStorage,user?.id);}catch{return null;}};
window.GoFigureStorage=safeStorage();
const api=async(action,{method='GET',data,query={}}={})=>{
 if(!enabled||!sdk)throw Error('Friends is not available yet.');
 const gen=generation,{data:sessionData,error}=await sdk.auth.getSession();
 if(error||!sessionData.session||!user)throw Error('Please sign in.');
 if(sessionData.session.user.id!==user.id)throw Error('Account changed. Please reload.');
 const response=await fetch('/api/social?'+new URLSearchParams({action,...query}),{method,headers:{Authorization:'Bearer '+sessionData.session.access_token,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
 const result=await response.json();
 if(gen!==generation)throw Error('Account changed. Please try again.');
 if(!response.ok)throw Object.assign(Error(result.error||'Could not connect.'),{status:response.status});return result;
};
function transcript(state){
 if(state?.scoringVersion!==2||!state.rounds?.every(r=>Number.isInteger(r.score)))return null;
 return {version:2,rounds:state.rounds.map((r,i)=>i<3?{attempts:r.choiceAttempts||[],gaveUp:r.outcome==='Gave up'}:i===3?{order:r.outcome==='Gave up'?[]:r.submittedOrder||r.order,gaveUp:r.outcome==='Gave up'}:{guesses:r.socialGuesses||[],gaveUp:r.outcome==='Gave up'})};
}
async function submit(game,date,edition,state,payload){
 if(!user||!enabled)return {status:'device'};
 const answers=transcript(state);if(!answers||state.rounds[4].guesses.length!==answers.rounds[4].guesses.length)return {status:'unsupported'};
 const key=`social-pending:${game}:${date}`,storage=safeStorage(),item={owner:user.id,game,date,edition,transcript:answers,contentHash:await payloadHash(payload,game)};
 try{storage?.setItem(key,JSON.stringify(item));}catch{}
 return sendPending(key,item);
}
async function sendPending(key,item){
 if(!user||item.owner!==user.id)throw Error('Account changed.');
 let result;try{result=await api('results',{method:'POST',data:item});}catch(error){if([400,409].includes(error.status))safeStorage()?.removeItem(key);throw error;}
 safeStorage()?.removeItem(key);emit({type:'result_saved',game:item.game,date:item.date,status:result.status,owner:item.owner});return result;
}
async function retry(){
 if(!user)return;if(inflight)return inflight;const storage=safeStorage(),gen=generation;
 // Sending removes keys; snapshot first so index shifts cannot skip a result.
 const keys=Array.from({length:storage?.length||0},(_,i)=>storage.key(i)).filter(key=>key?.startsWith('social-pending:'));
 inflight=(async()=>{for(const key of keys){let item;try{item=JSON.parse(storage.getItem(key));}catch{continue;}if(gen!==generation)break;try{await sendPending(key,item);}catch{}}})().finally(()=>{inflight=null;});return inflight;
}
async function payloadHash(payload,game){const copy={...payload};if(['nfl','mlb'].includes(game))delete copy.guessNames;const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(copy)));return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');}
const ready=(async()=>{
 if(!enabled)return;
 sdk=createClient(config.url,config.publishableKey,{auth:{storageKey:'gf-auth-session-v1',detectSessionInUrl:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(10000)})}});
 const {data,error}=await Promise.race([sdk.auth.getSession(),new Promise(resolve=>setTimeout(()=>resolve({data:{},error:true}),2500))]);
 if(error&&hasCachedAuth())identityUncertain=true;
 if(!error&&data.session){if(!data.session.user?.is_anonymous)user=data.session.user;}
 window.GoFigureStorage=safeStorage();
 sdk.auth.onAuthStateChange((event,session)=>{if(identityUncertain&&(event==='SIGNED_OUT'||['INITIAL_SESSION','SIGNED_IN','TOKEN_REFRESHED'].includes(event)&&session?.user&&session.expires_at*1000>Date.now())){identityUncertain=false;location.reload();return;}if(event==='TOKEN_REFRESHED')return;if(event==='SIGNED_IN'&&user&&session?.user.id!==user.id&&!authTransition){generation++;location.reload();return;}if(event==='SIGNED_OUT'&&user){user=null;accountResults={};generation++;window.GoFigureStorage=safeStorage();location.reload();}});
})().catch(()=>{identityUncertain=hasCachedAuth();});
async function syncHistory(){
 if(!user||!window.GoFigureHistory)return;
 const owner=user.id,gen=generation;
 if(historySync?.owner===owner&&historySync.generation===gen)return historySync.promise;
 const job={owner,generation:gen};historySync=job;
 job.promise=(async()=>{
  const storage=safeStorage();
  const guard=()=>{if(generation!==gen||user?.id!==owner)throw Error('Account changed. Please try again.');};
  const readSaved=()=>{try{const saved=JSON.parse(storage?.getItem('go-figure-history-v1'));if(saved?.version===1&&saved.records&&typeof saved.records==='object'&&!Array.isArray(saved.records))return saved;}catch{}return {version:1,records:{}};};
  const persist=saved=>{try{storage?.setItem('go-figure-history-v1',JSON.stringify(saved));}catch{}};
  let query={},rows=[];
  for(let page=0;page<100;page++){
   const batch=await api('history',{query});guard();rows.push(...batch);
   if(batch.length<100)break;const last=batch.at(-1);query={before:last.acceptedAt,beforeId:last.id};
  }
  guard();const saved=readSaved();
  for(const r of rows){delete saved.records[r.game+':'+r.edition];saved.records[r.id]={game:r.game,edition:r.edition,score:r.points,date:r.date,completedAt:r.acceptedAt,release:r.id};}
  // Accepted scores are useful immediately. Older undated imports are optional
  // enrichment and must not hold today's completion UI behind another request.
  persist(saved);accountResults=Object.fromEntries(rows.map(r=>[r.id,{score:r.points,edition:r.edition}]));
  emit({type:'history_updated',owner});
  const imports=await api('imports');guard();const latest=readSaved();
  for(const r of imports){const id=r.game+':'+r.edition;if(!latest.records[id]&&!Object.values(latest.records).some(x=>x.game===r.game&&x.edition===r.edition))latest.records[id]={...r,completedAt:null,imported:true,saveRank:0};}
  persist(latest);
 })().finally(()=>{if(historySync===job)historySync=null;});
 return job.promise;
}
async function claimableToday(){
 if(!user||!window.GoFigureGames)return [];
 const found=[];
 for(const game of await window.GoFigureGames.loadDailyGames()){
  if(game.status!=='available')continue;
  let state,owner;try{state=JSON.parse(localStorage.getItem(game.storageKey));owner=localStorage.getItem('gf-guest-claim:'+game.id+':'+game.date);}catch{continue;}
  if(owner&&owner!==user.id||!state||state.scoringVersion!==2||state.historyEligible===false||!state.rounds?.every(r=>Number.isInteger(r.score)))continue;
  const puzzle=game.payload.questions[game.id==='country'?3:4],round=state.rounds[4];
  if(!round.socialGuesses){
   const normalize=window.GoFigureText?.normalize,canonical=window.GoFigureText?.canonicalCountry;if(!normalize||!canonical)continue;
   round.socialGuesses=round.guesses.map((guess,j)=>{
    const index=puzzle.rows.findIndex(row=>{
     if(game.id==='country'&&/^iso:[A-Z]{2}$/.test(guess)){const flag=[...row[0]];return flag.length===2&&String.fromCharCode(...flag.map(c=>c.codePointAt(0)-127397))===guess.slice(4);}
     return (game.id==='country'?canonical(row[1]):normalize(row[1]))===guess;
    });return index<0?`miss-${j}`:index;
   });
  }
  found.push({...game,state});
 }
 return found;
}
window.GoFigureSocial={enabled,ready,api,get identityUncertain(){return identityUncertain;},subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},get user(){return user;},get results(){return accountResults;},
 async recordActivity(kind,details={}){await ready;if(!enabled||!user||window.GoFigureUrlContext?.reviewMode)return;try{const result=await api('achievement-activity',{method:'POST',data:{kind,...details}});if(result.recorded)emit({type:'achievement_activity'});}catch{/* Optional private badges must never interrupt play. */}},
 async worldLeaderboard(game='all'){await ready;const headers={};if(user){const {data}=await sdk.auth.getSession();if(data.session)headers.Authorization='Bearer '+data.session.access_token;}const response=await fetch('/api/social?'+new URLSearchParams({action:'world-leaderboard',game}),{headers,signal:AbortSignal.timeout(15000)});const result=await response.json();if(!response.ok)throw Error(result.error||'Could not load scores.');return result;},
 async requestCode(email,{resend=false}={}){track('sign_in_code_requested',{resend});let result;try{const target=new URL('https://www.playgofigure.com/auth/confirm/');const params=new URLSearchParams({flow:'email'});let invite;try{invite=sessionStorage.getItem('gf-invite');}catch{}if(/^[A-Za-z0-9_-]{43}$/.test(invite||''))params.set('invite',invite);target.hash=params.toString();result=await sdk.auth.signInWithOtp({email,options:{emailRedirectTo:target.href}});if(result.error)throw result.error;}catch(error){track('sign_in_code_request_failed',{resend,reason:authFailure(error)});throw Error('Could not send a code. Please try again shortly.');}track('sign_in_code_accepted',{resend});},
 async verifyCode(email,token){track('sign_in_code_submitted');let data;try{const result=await sdk.auth.verifyOtp({email,token,type:'email'});if(result.error||!result.data.user)throw result.error||Error('Missing user');data=result.data;}catch(error){track('sign_in_failed',{reason:error?.code==='otp_expired'?'invalid_or_expired':authFailure(error)});throw Error('That code didn’t work. Check it or request a new one.');}user=data.user;identityUncertain=false;accountResults={};generation++;window.GoFigureStorage=safeStorage();try{sessionStorage.setItem('gf-claim-finished','1');}catch{}track('sign_in_succeeded');try{const profile=await api('profile');if(!profile.needsName)track('account_setup_completed',{firstTime:false});}catch(error){track('account_setup_failed',{stage:'profile'});throw error;}emit();},
 async verifyEmailLink(tokenHash){track('sign_in_link_opened');authTransition=true;try{const {data,error}=await sdk.auth.verifyOtp({token_hash:tokenHash,type:'email'});if(error||!data?.user){track('sign_in_failed',{method:'magic_link',reason:error?.code==='otp_expired'?'invalid_or_expired':authFailure(error)});throw Error('This sign-in link has expired or is invalid. Request a new email or use its code.');}user=data.user;identityUncertain=false;accountResults={};generation++;window.GoFigureStorage=safeStorage();try{sessionStorage.setItem('gf-claim-finished','1');}catch{}track('sign_in_succeeded',{method:'magic_link'});emit();}finally{authTransition=false;}},
 async signOut(){generation++;const old=user;user=null;window.GoFigureStorage=safeStorage();emit();const {error}=await sdk.auth.signOut({scope:'global'});if(error){user=old;window.GoFigureStorage=safeStorage();throw Error('Could not sign out. Please reconnect and try again.');}location.href='/';},
 async clearDeletedAccount(){generation++;user=null;window.GoFigureStorage=safeStorage();await sdk.auth.signOut({scope:'local'});location.href='/';},
 async review(game){if(user)await retry();return user?api('review',{query:{game}}):null;},
 syncHistory,
 claimableToday,async claimToday(){const date=window.GoFigureGames?.pacificDate();if(date&&date>='2026-12-14'){if(window.GoFigureDailySelection)await window.GoFigureDailySelection.load(date,{force:true});else{const remote=await api('daily-selection',{query:{date}});if(!remote.locked){let guest;try{guest=JSON.parse(localStorage.getItem('gofigure-daily-four-v1:'+date));}catch{}let claimed;try{claimed=localStorage.getItem('gf-guest-selection-owner:'+date);}catch{}if(guest?.locked&&(!claimed||claimed===user.id)&&Array.isArray(guest.games)&&guest.games.length===4)await api('daily-selection',{method:'POST',data:{date,games:guest.games}});else throw Error('Choose your four games on the home page first.');}}}for(const game of await claimableToday()){localStorage.setItem("gf-guest-claim:"+game.id+":"+game.date,user.id);if(!localStorage.getItem("gf-guest-history-claimed"))localStorage.setItem("gf-guest-history-claimed",user.id);await submit(game.id,game.date,game.edition,game.state,game.payload);}await window.GoFigureSocial.syncHistory();},
 fingerprint:payloadHash,submit,retry,transcript
};
window.addEventListener('online',retry);
ready.then(()=>{if(!enabled||window.GoFigureEmailLinkContext)return;document.querySelectorAll('[data-friends-link]').forEach(x=>x.hidden=false);document.querySelectorAll('[data-profile-link]').forEach(x=>x.hidden=!user);retry();});
