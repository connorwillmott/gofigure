const {createClient}=require('@supabase/supabase-js');
const {scopedStorage}=require('./storage');
const google=require('./google-auth'),{safeReturnTo,safeClaimDate}=google;
let googleStarting=false;
const config=window.GoFigureSocialConfig||{},enabled=config.enabled===true;
let user=null,generation=0,sdk=null,inflight=null,accountResults={},authTransition=false;
let historySync=null,identityUncertain=false,claimJob=null;
const hasCachedAuth=()=>{try{return !!localStorage.getItem('gf-auth-session-v1');}catch{return false;}};
const listeners=new Set();
const track=(name,properties={})=>{try{window.GoFigureAnalytics?.track(name,properties);}catch{}};
const authFailure=error=>error?.status===429?'rate_limited':error?.name==='AuthRetryableFetchError'||error?.name==='TypeError'?'network':'service';
const requestFailures=new Map();
async function observedRequest(action,run,details={}){
 const operations={history:'account_history',imports:'account_imports',results:'score_sync','world-leaderboard':'global_leaderboard',leaderboard:'friends_leaderboard','daily-selection':'daily_selection'};
 const operation=operations[action];if(!operation)return run();
 const gen=generation,key=gen+':'+action+':'+(details.game_id||'')+':'+(details.day||''),failed=requestFailures.get(key)||0,start=Date.now();
 if(failed)track('service_request_retried',{operation,retry_number:failed,...details});
 try{const result=await run();if(gen!==generation)return result;if(failed)track('service_request_recovered',{operation,retries:failed,duration_ms:Date.now()-start,...details});else if(Date.now()-start>=2500)track('service_request_slow',{operation,duration_ms:Date.now()-start,...details});requestFailures.delete(key);return result;}
 catch(error){if(gen===generation){if(![400,401,409].includes(error?.status))requestFailures.set(key,failed+1);else requestFailures.delete(key);const reason=error?.status===429?'rate_limited':error?.status===401?'authentication':[400,409].includes(error?.status)?'rejected':error?.name==='TimeoutError'?'timeout':error?.name==='TypeError'?'network':'service';track('service_request_failed',{operation,reason,retryable:![400,401,409].includes(error?.status),duration_ms:Date.now()-start,...details});}throw error;}
}
const emit=detail=>listeners.forEach(fn=>fn(detail));
const safeStorage=()=>{try{return scopedStorage(localStorage,user?.id);}catch{return null;}};
window.GoFigureStorage=safeStorage();
const api=async(action,{method='GET',data,query={}}={})=>observedRequest(action,async()=>{
 if(!enabled||!sdk)throw Error('Friends is not available yet.');
 const gen=generation,{data:sessionData,error}=await sdk.auth.getSession();
 if(error||!sessionData.session||!user)throw Error('Please sign in.');
 if(sessionData.session.user.id!==user.id)throw Error('Account changed. Please reload.');
 const response=await fetch('/api/social?'+new URLSearchParams({action,...query}),{method,headers:{Authorization:'Bearer '+sessionData.session.access_token,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
 const result=await response.json();
 if(gen!==generation)throw Error('Account changed. Please try again.');
 if(!response.ok)throw Object.assign(Error(result.error||'Could not connect.'),{status:response.status,...(typeof result.code==='string'?{code:result.code}:{})});return result;
},data?.game&&['country','pop','history','nature','nfl','mlb'].includes(data.game)?{game_id:data.game}:{});
function transcript(state){
 if(state?.scoringVersion!==2||!Array.isArray(state.rounds)||state.rounds.length!==5||!state.rounds.every(r=>r&&Number.isInteger(r.score)))return null;
 const rounds=[];
 for(let i=0;i<5;i++){
  const r=state.rounds[i],gaveUp=r.outcome==='Gave up';
  if(i<3){if(!gaveUp&&!Array.isArray(r.choiceAttempts))return null;rounds.push({attempts:r.choiceAttempts||[],gaveUp});}
  else if(i===3){const order=gaveUp?[]:r.submittedOrder||r.order;if(!Array.isArray(order))return null;rounds.push({order,gaveUp});}
  else{if(!Array.isArray(r.socialGuesses)&&!(gaveUp&&Array.isArray(r.guesses)&&r.guesses.length===0))return null;rounds.push({guesses:r.socialGuesses||[],gaveUp});}
 }
 return {version:2,rounds};
}
async function submit(game,date,edition,state,payload){
 if(!user||!enabled)return {status:'device'};
 const answers=transcript(state);if(!answers||!Array.isArray(state.rounds[4].guesses)||state.rounds[4].guesses.length!==answers.rounds[4].guesses.length)return {status:'unsupported'};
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
 const keys=(storage?.snapshotKeys()||[]).filter(key=>key.startsWith('social-pending:'));
 inflight=(async()=>{for(const key of keys){let item;try{item=JSON.parse(storage.getItem(key));}catch{continue;}if(gen!==generation)break;try{await sendPending(key,item);}catch{}}})().finally(()=>{inflight=null;});return inflight;
}
async function payloadHash(payload,game){const copy={...payload};if(['nfl','mlb'].includes(game))delete copy.guessNames;const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(copy)));return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');}
const ready=(async()=>{
 if(!enabled)return;
 sdk=createClient(config.url,config.publishableKey,{auth:{storageKey:'gf-auth-session-v1',detectSessionInUrl:false,flowType:'pkce'},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(10000)})}});
 const {data,error}=await Promise.race([sdk.auth.getSession(),new Promise(resolve=>setTimeout(()=>resolve({data:{},error:true}),2500))]);
 if(error&&hasCachedAuth())identityUncertain=true;
 if(!error&&data.session){if(!data.session.user?.is_anonymous)user=data.session.user;}
 window.GoFigureStorage=safeStorage();
 sdk.auth.onAuthStateChange((event,session)=>{if(identityUncertain&&!authTransition&&(event==='SIGNED_OUT'||['INITIAL_SESSION','SIGNED_IN','TOKEN_REFRESHED'].includes(event)&&session?.user&&session.expires_at*1000>Date.now())){identityUncertain=false;location.reload();return;}if(event==='TOKEN_REFRESHED')return;if(event==='SIGNED_IN'&&user&&session?.user.id!==user.id&&!authTransition){generation++;location.reload();return;}if(event==='SIGNED_OUT'&&user){user=null;accountResults={};generation++;window.GoFigureStorage=safeStorage();location.reload();}});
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
  // A legacy API ignores the opt-in and returns the original 100-row array.
  let query={sync:'1'},rows=[];
  while(rows.length<10000){
   let page;
   try{page=await api('history',{query});}
   catch(error){
    guard();
    // A very slow link may not fit a larger page within the request timeout.
    // Retry this cursor once using the smaller legacy pages for the rest.
    if(!query.sync||error?.name!=='TimeoutError')throw error;
    delete query.sync;
    continue;
   }
   guard();
   const legacy=Array.isArray(page),batch=legacy?page:page.rows;
   if(!legacy&&(!Array.isArray(batch)||typeof page.more!=='boolean'||page.more&&!batch.length))throw Error('Invalid history page.');
   rows.push(...batch.slice(0,10000-rows.length));
   if(legacy?batch.length<100:!page.more)break;
   const last=batch.at(-1);
   query={...(legacy?{}:{sync:'1'}),before:last.acceptedAt,beforeId:last.id};
  }
  guard();const saved=readSaved();
  for(const r of rows){delete saved.records[r.game+':'+r.edition];saved.records[r.id]={game:r.game,edition:r.edition,score:r.points,date:r.date,completedAt:r.acceptedAt,release:r.id};}
  // Accepted scores are useful immediately. Older undated imports are optional
  // enrichment and must not hold today's completion UI behind another request.
  persist(saved);accountResults=Object.fromEntries(rows.map(r=>[r.id,{score:r.points,edition:r.edition}]));
  emit({type:'history_updated',owner});
  const imports=await api('imports');guard();const latest=readSaved();
  // Accepted results are keyed by release date, imports by edition. Index
  // the latest saved pairs once, only if a direct lookup misses. Keep the
  // two fields separate so malformed local values cannot collide by coercion.
  let editions;
  for(const r of imports){
   const id=r.game+':'+r.edition;
   if(latest.records[id])continue;
   if(!editions){
    editions=new Map();
    for(const saved of Object.values(latest.records)){
     if(!saved)continue;
     if(!editions.has(saved.game))editions.set(saved.game,new Set());
     editions.get(saved.game).add(saved.edition);
    }
   }
   // A second occurrence of this import will hit the direct lookup above.
   if(!editions.get(r.game)?.has(r.edition))latest.records[id]={...r,completedAt:null,imported:true,saveRank:0};
  }
  persist(latest);
 })().finally(()=>{if(historySync===job)historySync=null;});
 return job.promise;
}
async function guestGamesToday(date){
 const found=[],unavailable=[],skipped=[];
 if(!user||!window.GoFigureGames)return {games:found,unavailable,skipped};
 for(const game of await window.GoFigureGames.loadDailyGames()){
  if(game.date!==date)continue;
  if(game.status==='error'){unavailable.push(game.id);continue;}
  if(game.status!=='available')continue;
  let state,owner;try{state=JSON.parse(localStorage.getItem(game.storageKey));owner=localStorage.getItem('gf-guest-claim:'+game.id+':'+game.date);}catch{continue;}
  if(!state||state.historyEligible===false||!Array.isArray(state.rounds)||state.rounds.length!==5||!state.rounds.every(r=>r&&Number.isInteger(r.score)))continue;
  if(owner&&owner!==user.id){skipped.push(game.id);continue;}
  const puzzle=game.payload.questions[game.id==='country'?3:4],round=state.rounds[4];
  if(!round.socialGuesses&&Array.isArray(round.guesses)){
   const normalize=window.GoFigureText?.normalize,canonical=window.GoFigureText?.canonicalCountry;
   if(normalize&&canonical)round.socialGuesses=round.guesses.map((guess,j)=>{
    const index=puzzle.rows.findIndex(row=>{
     if(game.id==='country'&&/^iso:[A-Z]{2}$/.test(guess)){const flag=[...row[0]];return flag.length===2&&String.fromCharCode(...flag.map(c=>c.codePointAt(0)-127397))===guess.slice(4);}
     return (game.id==='country'?canonical(row[1]):normalize(row[1]))===guess;
    });return index<0?`miss-${j}`:index;
   });
  }
  found.push({...game,state});
 }
 return {games:found,unavailable,skipped};
}
async function claimableToday(){return (await guestGamesToday(window.GoFigureGames?.pacificDate())).games;}
async function claimToday({date:requestedDate}={}){
 await ready;
 if(!user)throw Error('Please sign in.');
 if(!window.GoFigureGames?.pacificDate||!window.GoFigureGames?.loadDailyGames)throw Error('Could not check your saved games. Reload and try again.');
 const owner=user.id,gen=generation,date=requestedDate||window.GoFigureGames?.pacificDate();
 if(claimJob?.owner===owner&&claimJob.generation===gen&&claimJob.date===date)return claimJob.promise;
 const job={owner,generation:gen,date};claimJob=job;
 job.promise=(async()=>{
  const report={date,status:'empty',results:[],saved:0,kept:0,pending:0,conflicts:0,unsupported:0,unavailable:0,skipped:0,syncPending:false,selectionChanged:false,selection:null};
  const guard=()=>{if(user?.id!==owner||generation!==gen)throw Object.assign(Error('Account changed. Please try again.'),{code:'account_changed'});};
  const sameDay=()=>date===window.GoFigureGames?.pacificDate();
  const record=(game,status,details={})=>report.results.push({game:game.id,date:game.date||date,status,...details});
  if(!sameDay()){report.status='day_changed';return report;}
  // Signing in is independent of choosing games. Only supported guest completions need a lock.
  const found=await guestGamesToday(date);guard();if(!sameDay()){report.status='day_changed';return report;}
  for(const id of found.skipped)record({id},'skipped',{reason:'another_account',message:'This browser’s score is linked to another account.'});
  if(date>='2026-12-14'&&found.games.some(game=>transcript(game.state))){
   let remote;
   if(window.GoFigureDailySelection)remote=await window.GoFigureDailySelection.load(date,{force:true});
   else{
    remote=await api('daily-selection',{query:{date}});guard();
    if(!remote.locked){let guest,claimed;try{guest=JSON.parse(localStorage.getItem('gofigure-daily-four-v1:'+date));claimed=localStorage.getItem('gf-guest-selection-owner:'+date);}catch{}
     if(guest?.locked&&(!claimed||claimed===owner)&&Array.isArray(guest.games)&&guest.games.length===4)remote=await api('daily-selection',{method:'POST',data:{date,games:guest.games}});
     else throw Error('Choose your four games on the home page first.');
    }
   }
   guard();if(!sameDay()){report.status='day_changed';return report;}
   if(!remote?.locked)throw Error('Choose your four games on the home page first.');
   report.selection={games:[...remote.games],locked:true};
   try{const guest=JSON.parse(localStorage.getItem('gofigure-daily-four-v1:'+date));report.selectionChanged=!!guest?.locked&&JSON.stringify([...guest.games].sort())!==JSON.stringify([...remote.games].sort());}catch{}
  }
  for(const id of found.unavailable)record({id},'unavailable',{message:'Could not check this game. Try again.'});
  for(const game of found.games){
   guard();if(!sameDay()){report.status='day_changed';break;}
   if(!transcript(game.state)){record(game,'unsupported',{message:'This saved game cannot be added to the leaderboard.'});continue;}
   try{
    // Reserve browser progress for this verified owner before queuing a write.
    localStorage.setItem('gf-guest-claim:'+game.id+':'+game.date,owner);
    if(!localStorage.getItem('gf-guest-history-claimed'))localStorage.setItem('gf-guest-history-claimed',owner);
    const result=await submit(game.id,game.date,game.edition,game.state,game.payload);guard();
    if(['accepted','existing','private'].includes(result.status))record(game,result.status,{points:result.points,competitive:result.competitive===true,forFun:result.forFun===true});
    else record(game,'unsupported',{message:'This saved game cannot be added to the leaderboard.'});
   }catch(error){
    guard();
    if(error.status===409){
     // A content-version conflict is not proof a score exists. Check the authenticated first result.
     try{
      if(!sameDay()){record(game,'conflict',{message:error.message});continue;}
      const saved=await api('review',{query:{game:game.id}});guard();
      if(!sameDay()){report.status='day_changed';record(game,'conflict',{message:'The day changed before this score could be checked.'});continue;}
      if(saved?.releaseId===game.id+':'+date&&saved.game===game.id&&saved.date===date&&saved.edition===game.edition&&saved?.transcript?.version===2&&Array.isArray(saved.transcript.rounds)&&saved.transcript.rounds.length===5&&Number.isInteger(saved.points)&&saved.points>=0&&saved.points<=15){
       const competitive=date<'2026-12-14'||report.selection?.games.includes(game.id)===true;
       record(game,'existing_score',{points:saved.points,competitive,forFun:!competitive,message:'Your earlier score is already saved.'});
      }else record(game,'conflict',{message:error.message});
     }catch(reviewError){guard();record(game,'pending',{message:'Could not check your earlier score. Try again.'});}
    }else record(game,error.status>=400&&error.status<500&&![401,429].includes(error.status)?'conflict':'pending',{message:error.message||'Could not save this game. Try again.'});
   }
  }
  guard();
  try{await syncHistory();guard();}catch(error){guard();report.syncPending=true;}
  for(const result of report.results){
   if(['accepted','existing','private'].includes(result.status))report.saved++;
   else if(result.status==='existing_score')report.kept++;
   else if(result.status==='conflict')report.conflicts++;
   else if(result.status==='unsupported')report.unsupported++;
   else if(result.status==='unavailable')report.unavailable++;
   else if(result.status==='skipped')report.skipped++;
   else report.pending++;
  }
  const incomplete=report.pending||report.conflicts||report.unsupported||report.unavailable||report.syncPending;
  if(report.status!=='day_changed')report.status=incomplete?'partial':report.saved||report.kept?'saved':'empty';
  if(!incomplete&&report.status!=='day_changed')try{sessionStorage.removeItem('gf-claim-finished');}catch{}
  return report;
 })().finally(()=>{if(claimJob===job)claimJob=null;});
 return job.promise;
}
window.GoFigureSocial={enabled,ready,api,get identityUncertain(){return identityUncertain;},subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},get user(){return user;},get results(){return accountResults;},
 async recordActivity(kind,details={}){await ready;if(!enabled||!user||window.GoFigureUrlContext?.reviewMode)return;try{const result=await api('achievement-activity',{method:'POST',data:{kind,...details}});if(result.recorded)emit({type:'achievement_activity'});}catch{/* Optional private badges must never interrupt play. */}},
 async worldLeaderboard(game='all',day='today'){return observedRequest('world-leaderboard',async()=>{await ready;const headers={};if(user){const {data}=await sdk.auth.getSession();if(data.session)headers.Authorization='Bearer '+data.session.access_token;}const response=await fetch('/api/social?'+new URLSearchParams({action:'world-leaderboard',game,day}),{headers,signal:AbortSignal.timeout(15000)});const result=await response.json();if(!response.ok)throw Object.assign(Error(result.error||'Could not load scores.'),{status:response.status});return result;},{game_id:game,day});},
 get googleEnabled(){return enabled&&config.googleEnabled===true;},
 googleSignInContext(){return google.read(sessionStorage);},
 googleSignInDestination:google.destination,
 cancelGoogleSignIn(){google.clear(sessionStorage);track('sign_in_failed',{method:'google',reason:'cancelled_or_incomplete'});},
 async requestGoogleSignIn(options={}){
  await ready;if(!enabled||!sdk||config.googleEnabled!==true)throw Error('Google sign-in is not available. Please use email.');if(googleStarting)return;
  googleStarting=true;track('sign_in_requested',{method:'google'});
  try{google.start(sessionStorage,options);const {data,error}=await sdk.auth.signInWithOAuth({provider:'google',options:{redirectTo:google.callback,skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}});if(error||!data?.url)throw error||Error('Missing sign-in destination');const target=google.authorizationUrl(data.url,config.url);sessionStorage.removeItem('gf-sign-in-draft-v1');location.assign(target);}
  catch(error){google.clear(sessionStorage);track('sign_in_failed',{method:'google',reason:authFailure(error)});throw Error('Could not open Google sign-in. Try again or use email.');}finally{googleStarting=false;}
 },
 async verifyGoogleCode(code){
  await ready;const pending=google.read(sessionStorage);if(!pending||typeof code!=='string'||code.length<8||code.length>4096)throw Error('That sign-in attempt expired. Please try again.');
  authTransition=true;
  try{const {data,error}=await sdk.auth.exchangeCodeForSession(code);if(error||!data?.user||data.user.is_anonymous||!data.session||data.session.user?.id!==data.user.id)throw error||Error('Invalid session');user=data.user;identityUncertain=false;accountResults={};generation++;window.GoFigureStorage=safeStorage();sessionStorage.setItem('gf-claim-finished','1');google.clear(sessionStorage);track('sign_in_succeeded',{method:'google'});emit();return google.destination(pending);}
  catch(error){google.clear(sessionStorage);track('sign_in_failed',{method:'google',reason:authFailure(error)});throw Error('Could not finish Google sign-in. Please try again or use email.');}finally{authTransition=false;}
 },
 async requestCode(email,{resend=false,returnTo,date}={}){track('sign_in_code_requested',{resend});let result;try{const target=new URL('https://www.playgofigure.com/auth/confirm/');const params=new URLSearchParams({flow:'email'});const destination=safeReturnTo(returnTo);if(destination){params.set('returnTo',destination);const day=safeClaimDate(date);if(day)params.set('date',day);}let invite;try{invite=sessionStorage.getItem('gf-invite');}catch{}if(/^[A-Za-z0-9_-]{43}$/.test(invite||''))params.set('invite',invite);target.hash=params.toString();result=await sdk.auth.signInWithOtp({email,options:{emailRedirectTo:target.href}});if(result.error)throw result.error;}catch(error){track('sign_in_code_request_failed',{resend,reason:authFailure(error)});throw Error('Could not send a code. Please try again shortly.');}track('sign_in_code_accepted',{resend});},
 async verifyCode(email,token){track('sign_in_code_submitted');let data;try{const result=await sdk.auth.verifyOtp({email,token,type:'email'});if(result.error||!result.data.user)throw result.error||Error('Missing user');data=result.data;}catch(error){track('sign_in_failed',{reason:error?.code==='otp_expired'?'invalid_or_expired':authFailure(error)});throw Error('That code didn’t work. Check it or request a new one.');}user=data.user;identityUncertain=false;accountResults={};generation++;window.GoFigureStorage=safeStorage();try{sessionStorage.setItem('gf-claim-finished','1');}catch{}track('sign_in_succeeded');try{const profile=await api('profile');if(!profile.needsName)track('account_setup_completed',{firstTime:false});}catch(error){track('account_setup_failed',{stage:'profile'});throw error;}emit();},
 async verifyEmailLink(tokenHash){track('sign_in_link_opened');authTransition=true;try{const {data,error}=await sdk.auth.verifyOtp({token_hash:tokenHash,type:'email'});if(error||!data?.user){track('sign_in_failed',{method:'magic_link',reason:error?.code==='otp_expired'?'invalid_or_expired':authFailure(error)});throw Error('This sign-in link has expired or is invalid. Request a new email or use its code.');}user=data.user;identityUncertain=false;accountResults={};generation++;window.GoFigureStorage=safeStorage();try{sessionStorage.setItem('gf-claim-finished','1');}catch{}track('sign_in_succeeded',{method:'magic_link'});emit();}finally{authTransition=false;}},
 async signOut(){generation++;const old=user;user=null;window.GoFigureStorage=safeStorage();emit();const {error}=await sdk.auth.signOut({scope:'global'});if(error){user=old;window.GoFigureStorage=safeStorage();throw Error('Could not sign out. Please reconnect and try again.');}location.href='/';},
 async clearDeletedAccount(){generation++;user=null;window.GoFigureStorage=safeStorage();await sdk.auth.signOut({scope:'local'});location.href='/';},
 async review(game){if(user)await retry();return user?api('review',{query:{game}}):null;},
 syncHistory,
 claimableToday,claimToday,safeReturnTo,
 fingerprint:payloadHash,submit,retry,transcript
};
window.addEventListener('online',retry);
ready.then(()=>{if(!enabled||window.GoFigureEmailLinkContext||window.GoFigureOAuthContext)return;document.querySelectorAll('[data-friends-link]').forEach(x=>x.hidden=false);document.querySelectorAll('[data-profile-link]').forEach(x=>x.hidden=!user);retry();});
