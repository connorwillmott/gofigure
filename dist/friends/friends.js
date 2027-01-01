// The standalone page and inline board use the same controls and account flow.
window.GoFigureFriends={mount:async function({root=window.document,query=location.search,inline=false,initialLoad,onClose,onAccountChange,authOnly=false,authContext={},returnTo,scoreExpanded=new Set()}={}){
 const document=root===window.document?root:{querySelector:selector=>root.querySelector(selector),createElement:tag=>window.document.createElement(tag),addEventListener:(...args)=>root.addEventListener(...args),body:root.querySelector('.friends-inline-body')};
 const profileView=root===window.document&&location.pathname.replace(/\/$/,'')==='/profile';
 if(profileView)document.querySelector('.account-profile-link')?.remove();
 const social=window.GoFigureSocial,content=document.querySelector('#friends-content'),status=document.querySelector('#friends-status');
 // Capture before any analytics or navigation. An invite GET never accepts it.
 let invite=new URLSearchParams(location.hash.slice(1)).get('invite');
 if(invite){history.replaceState(null,'',location.pathname);if(/^[A-Za-z0-9_-]{43}$/.test(invite))sessionStorage.setItem('gf-invite',invite);else invite=null;}
 invite=invite||sessionStorage.getItem('gf-invite');
 const scoreDetails=window.GoFigureLeaderboardScores;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const options=new URLSearchParams(query),embedded=inline||options.get('embedded')==='1'&&window.parent!==window;
 if(embedded)document.body.classList.add('friends-embedded');
 authOnly=authOnly||options.get('auth')==='save';returnTo=(social.safeReturnTo||window.GoFigureGuestScores?.safeReturnTo||((path)=>['/','/world/','/pop/','/nfl/','/mlb/','/history/','/nature/'].includes(path)?path:'/'))(returnTo||options.get('returnTo')||'/');authContext={...authContext,intent:authContext.intent||(options.get('intent')==='signin'?'signin':undefined),date:authContext.date||options.get('date')||window.GoFigureGames?.pacificDate()};
 if(authOnly)document.body.classList.add('friends-auth-only');
 const remembered=window.GoFigureLeaderboardState.read();
 let game=['all','country','pop','history','nature','nfl','mlb'].includes(options.get('game'))?options.get('game'):remembered.game,scope=['friends','world'].includes(options.get('scope'))?options.get('scope'):remembered.scope,period=options.get('period')==='week'?'week':options.get('period')==='today'?'today':remembered.period,globalDay=options.has('globalDay')?window.GoFigureLeaderboardState.normalizeDay(options.get('globalDay')):remembered.globalDay,sequence=0,email='',profile,claimed=false;
 const remember=()=>window.GoFigureLeaderboardState.save({scope,game,period,globalDay});
 let boardVisitRecorded=false;
 const recordBoardVisit=()=>{if(!profileView&&!boardVisitRecorded){boardVisitRecorded=true;social.recordActivity?.('leaderboard-check');}};
 if(!authOnly)remember();
 const scopeNav=()=>'<nav class="friends-scope" aria-label="Leaderboard"><button type="button" data-scope="friends" aria-pressed="'+(scope==='friends')+'">Friends</button><button type="button" data-scope="world" aria-pressed="'+(scope==='world')+'">Global</button></nav>';
 const playerName=(r,you=false)=>'<div class="leaderboard-player">'+(window.GoFigureAvatars?.render(r.avatar,r.name)||'')+'<div>'+(r.playerId?'<button type="button" class="player-link" data-player-id="'+esc(r.playerId)+'">'+esc(r.name)+'</button>':esc(r.name))+(you?' (you)':'')+(r.experience?'<small class="player-level">'+esc(r.experience.xp.toLocaleString())+' XP</small>':'')+'</div></div>';
 const gameNames=[['all','All games'],['country','World'],['pop','Pop Culture'],['history','History'],['nature','Nature & Science'],['nfl','NFL'],['mlb','MLB']];
 const filterControls=(withPeriod=true)=>'<div class="leaderboard-filters'+(withPeriod?'':' leaderboard-global-filter')+'"><div><label for="leaderboard-game">Game</label><select id="leaderboard-game">'+gameNames.map(([id,name])=>'<option value="'+id+'"'+(id===game?' selected':'')+'>'+name+'</option>').join('')+'</select></div>'+(withPeriod?'<div><label for="leaderboard-period">When</label><select id="leaderboard-period"><option value="today"'+(period==='today'?' selected':'')+'>Today</option><option value="week"'+(period==='week'?' selected':'')+'>Last 7 days</option></select></div>':'')+'</div>';
 const bindFilters=()=>{content.querySelectorAll('[data-global-day]').forEach(button=>button.onclick=()=>{const direction=button.dataset.dayDirection;globalDay=button.dataset.globalDay;remember();window.GoFigureAnalytics?.track('leaderboard_day_selected',{day:globalDay,presentation:'expanded'});worldBoard({navigation:true}).then(()=>(content.querySelector('[data-day-direction="'+direction+'"]:not(:disabled)')||content.querySelector('.leaderboard-day-heading'))?.focus({preventScroll:true}));});content.querySelector('#leaderboard-game').onchange=event=>{game=event.target.value;remember();board();};const when=content.querySelector('#leaderboard-period');if(when)when.onchange=event=>{period=event.target.value;remember();board();};};
 const bindScope=()=>content.querySelectorAll('[data-scope]').forEach(button=>button.onclick=()=>{scope=button.dataset.scope;remember();if(scope==='friends'&&!social.user)signedOut();else board();});
 const notifyAccount=()=>{if(embedded&&initialUser!==(social.user?.id||null)){if(inline)onAccountChange?.();else parent.postMessage({type:'gf-leaderboard-account'},location.origin);}};
 if(embedded)document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.querySelector('dialog[open]')){if(inline)onClose?.();else parent.postMessage({type:'gf-leaderboard-close'},location.origin);}});
 const draftKey='gf-sign-in-draft-v1';
 let signInDraft=null;
 try{const saved=JSON.parse(sessionStorage.getItem(draftKey));if(saved&&typeof saved.email==='string'&&saved.email.length<=254&&saved.expiresAt>Date.now()&&Number.isFinite(saved.resendAt))signInDraft=saved;else sessionStorage.removeItem(draftKey);}catch{}
 const saveDraft=()=>{signInDraft={email,returnTo,date:authContext.date,resendAt:Date.now()+60000,expiresAt:Date.now()+15*60000};try{sessionStorage.setItem(draftKey,JSON.stringify(signInDraft));}catch{}};
 const clearDraft=()=>{signInDraft=null;try{sessionStorage.removeItem(draftKey);}catch{}};
 const message=s=>{status.classList.remove('friends-refresh-status');status.textContent=s;};
 // Refresh scores in place; keep filters and the user's keyboard position steady.
 function beginBoardLoading(){message('Loading scores…');status.classList.toggle('friends-refresh-status',!!content.querySelector('.friends-board'));content.classList.add('friends-loading');content.setAttribute('aria-busy','true');}
 function finishBoardLoading(current){if(current===sequence){content.classList.remove('friends-loading');content.removeAttribute('aria-busy');}}
 function renderBoard(html){const focused=root===window.document?window.document.activeElement:root.activeElement;const previous=focused&&content.contains(focused)?focused:null;const id=previous?.id,selected=previous?.dataset.scope,key=previous?.dataset.scoreKey;content.innerHTML=html;window.GoFigureAvatars?.bind(content);scoreDetails.bind(content,scoreExpanded);window.GoFigurePlayers?.mountTools(content);window.GoFigurePlayers?.mountOwn(content);if(key)[...content.querySelectorAll('[data-score-key]')].find(b=>b.dataset.scoreKey===key)?.focus({preventScroll:true});else if(id)content.querySelector('#'+id)?.focus({preventScroll:true});else if(selected)content.querySelector('[data-scope="'+selected+'"]')?.focus({preventScroll:true});}
 function scoreParts(r,data,i){return scoreDetails.score(r,{possible:data.possible,prefix:'full-board',index:i,enabled:game==='all',expanded:scoreExpanded,view:scoreDetails.viewKey(scope,game,scope==='world'?globalDay:period,data)});}


 const formError=(node,error)=>{node.textContent=error.message||'Could not connect. Try again.';};
 await social.ready;
 const initialUser=social.user?.id||null;
 const track=(name,properties={})=>{try{window.GoFigureAnalytics?.track(name,properties);}catch{}};
 if(social.enabled)track('friends_opened',{state:social.user?'signed_in':'signed_out'});
 if(!social.enabled){message('Friends is coming soon. Your daily games are ready to play.');content.innerHTML='<a href="/">Play today’s games →</a>';return;}
 const demo=window.GoFigureSocialConfig?.demo;
 if(demo){const note=document.createElement('p');note.className='friends-note';note.textContent='Sample mode · No emails sent. Use alex@example.invalid or sam@example.invalid with code 123456.';document.querySelector('.friends-heading').after(note);}
 async function signedOut(){
  message('');document.querySelector('#account-button').hidden=true;
  content.innerHTML=`<section class="friends-panel">${authOnly?'':scopeNav()}<h2>${authOnly?(authContext.intent==='signin'?'Sign in':'Save your score'):'Play with your friends'}</h2><p class="friends-copy">${authOnly?(social.googleEnabled?'Sign in or create an account.':'Sign in or create an account with your email.'):'Compare today’s total across all games, or choose one game. Sign in to save finished scores across devices.'}</p>${invite?'<p>A friend invited you. Sign in to see who.</p>':''}${social.googleEnabled?'<button type="button" class="google-sign-in" id="google-sign-in" aria-label="Sign in with Google"><img src="/brand/google-sign-in.png" alt="" width="180" height="40"></button><p id="google-status" role="status"></p><p class="auth-method-separator">or use email</p>':''}<form id="email-form"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required maxlength="254"><button type="submit">Send a code</button><p id="login-status" role="status"></p></form>${authOnly?'':'<p class="friends-note">You can keep playing without an account.</p>'}<p class="friends-note auth-help"><a href="/privacy/" target="_blank" rel="noopener">Privacy</a> · <a href="mailto:support@playgofigure.com">Help</a></p></section>`;
  if(authOnly)addGuestExit();else bindScope();
  const googleButton=content.querySelector('#google-sign-in');if(googleButton)googleButton.onclick=async()=>{const note=content.querySelector('#google-status');googleButton.disabled=true;note.textContent='Opening Google…';try{await social.requestGoogleSignIn(authOnly?{returnTo,date:authContext.date,intent:authContext.intent==='signin'?'signin':'save'}:{after:profileView?'/profile/':'/friends/'});}catch(error){formError(note,error);googleButton.disabled=false;}};

  document.querySelector('#email-form').onsubmit=async event=>{event.preventDefault();const button=event.target.querySelector('button'),note=document.querySelector('#login-status');email=event.target.email.value.trim();button.disabled=true;note.textContent='Sending…';try{await social.requestCode(email,authOnly?{returnTo,date:authContext.date}:{});saveDraft();codeEntry();}catch(error){formError(note,error);button.disabled=false;}};
 }
 function codeEntry(){
  content.innerHTML=`<section class="friends-panel"><h2>Check your email</h2><p>Tap Sign in in the email sent to ${esc(email)}, or enter its code here.</p><form id="code-form"><label for="code">Sign-in code</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8" required><button type="submit">Sign in</button><p id="code-status" role="status"></p></form><button class="plain" id="change-email" type="button">Use another email</button><button class="plain" id="resend" type="button" disabled>Resend code</button></section>`;
  if(authOnly)addGuestExit();
  document.querySelector('#code').focus();const resend=document.querySelector('#resend');
  function updateResend(){if(!resend.isConnected)return;const seconds=Math.max(0,Math.ceil(((signInDraft?.resendAt||0)-Date.now())/1000));resend.disabled=seconds>0;resend.textContent=seconds?`Resend in ${seconds}s`:'Resend code';if(seconds)setTimeout(updateResend,500);}
  updateResend();
  resend.onclick=async()=>{saveDraft();updateResend();try{await social.requestCode(email,{resend:true,...authOnly&&{returnTo,date:authContext.date}});document.querySelector('#code-status').textContent='New code sent.';}catch(error){formError(document.querySelector('#code-status'),error);}};
  document.querySelector('#change-email').onclick=()=>{clearDraft();signedOut();};
  document.querySelector('#code-form').onsubmit=async event=>{event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;try{await social.verifyCode(email,event.target.code.value.trim());clearDraft();await initialize();}catch(error){formError(document.querySelector('#code-status'),error);button.disabled=false;}};
 }
 async function initialize(){
  const first=initialLoad;
  initialLoad=null;
  try{
   if(first){
    const result=await first.profile;
    if(result.error)throw result.error;
    if(first.owner!==social.user?.id||!content.isConnected)return;
    profile=result.value;
   }else profile=await social.api('profile');
   document.querySelector('#account-button').hidden=false;
   document.querySelector('#display-name').value=profile.name;
   if(profile.needsName){chooseName();return;}
   await afterSignIn(first);
  }catch(error){
   if(error.status===401){await signedOut();message('Please sign in again.');return;}
   message(error.message);content.innerHTML='<button id="retry" type="button">Try again</button>';
   document.querySelector('#retry').onclick=initialize;
  }
 }
 async function initialScores(first){
  const result=await first.scores;
  if(first.owner!==social.user?.id||!content.isConnected)throw Error('Account changed. Please reload.');
  if(first.date!==window.GoFigureGames?.pacificDate()){
   return scope==='world'?social.worldLeaderboard(game,globalDay):social.api('leaderboard',{query:{game,period}});
  }
  if(result.error)throw result.error;
  return result.value;
 }
 function chooseName(){
  document.querySelector('#account-button').hidden=true;message('');content.innerHTML='<section class="friends-panel"><h2>Choose a display name</h2><p>Use your name or a nickname. This is what other players see.</p><form id="name-form"><label for="new-name">Display name</label><input id="new-name" autocomplete="nickname" maxlength="30" required><label class="global-signup-choice"><input id="global-opt-in" type="checkbox" checked><span>Show me on the Global leaderboard<small>Your display name and finished scores will be public.</small></span></label><button type="submit">Continue</button><p id="name-status" role="status"></p></form></section>';
  if(authOnly)addGuestExit();
  document.querySelector('#new-name').focus();document.querySelector('#name-form').onsubmit=async event=>{event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;try{profile=await social.api('profile',{method:'PATCH',data:{displayName:document.querySelector('#new-name').value,worldVisible:document.querySelector('#global-opt-in').checked}});track('account_setup_completed',{firstTime:true});document.querySelector('#account-button').hidden=false;document.querySelector('#display-name').value=profile.name;await afterSignIn();}catch(error){formError(document.querySelector('#name-status'),error);button.disabled=false;}};
 }
 async function invitation(){
  try{const inviter=await social.api('invite-preview',{method:'POST',data:{token:invite}});message('');content.innerHTML=`<section class="friends-panel"><h2>Connect with ${esc(inviter.name)}?</h2><p>You’ll both see each other’s daily scores.</p><button type="button" id="accept">Accept invite</button> <button type="button" class="plain" id="decline">Not now</button></section>`;document.querySelector('#accept').onclick=async event=>{event.target.disabled=true;try{await social.api('invite-accept',{method:'POST',data:{token:invite}});invite=null;sessionStorage.removeItem('gf-invite');await board();}catch(error){message(error.message);event.target.disabled=false;}};document.querySelector('#decline').onclick=()=>{invite=null;sessionStorage.removeItem('gf-invite');board();};}catch(error){if(!error.status||error.status>=500){message('Could not check this invite. Please try again.');content.innerHTML='<button id="retry-invite" type="button">Try again</button>';document.querySelector('#retry-invite').onclick=invitation;return;}invite=null;sessionStorage.removeItem('gf-invite');await board();message('That invite is no longer available. Ask your friend for a new one.');}
 }
 function exitAuth(){if(onClose)onClose();else location.assign(returnTo);}
 function addGuestExit(){const button=document.createElement('button');button.type='button';button.className='plain auth-guest-exit';button.textContent=social.user?'Finish later':'Play without an account';button.onclick=exitAuth;content.querySelector('.friends-panel').append(button);}
 async function afterSignIn(first){
  const outcome=await claimFinished();
  if(authOnly){authOutcome(outcome);return;}
  if(invite)await invitation();else if(profileView){await achievements();if(options.get('account')==='1'){options.delete('account');document.querySelector('#account-button').click();}}else{
   const reuse=first&&!outcome&&!sequence;
   await board({first:reuse?first:null});
  }
  if(outcome&&(outcome.pending||outcome.conflicts||outcome.syncPending||outcome.unsupported||outcome.unavailable))message(window.GoFigureGuestScores.claimNotice(outcome).copy);
 }
 function authOutcome(outcome){
  const notice=window.GoFigureGuestScores.claimNotice(outcome||{}, {saveIntent:authContext.intent!=='signin'});message('');content.innerHTML='<section class="friends-panel"><h2 tabindex="-1">'+esc(notice.title)+'</h2><p class="auth-status-copy">'+esc(notice.copy)+'</p><div class="auth-outcome-actions">'+(notice.canRetry?'<button type="button" id="retry-guest-save">Try again</button>':'')+'<button type="button" class="'+(notice.canRetry?'plain':'')+'" id="auth-continue">'+(notice.canRetry?'Keep playing':'Continue playing')+'</button></div></section>';
  content.querySelector('#auth-continue').onclick=exitAuth;content.querySelector('h2').focus({preventScroll:true});
  const retry=content.querySelector('#retry-guest-save');if(retry)retry.onclick=async()=>{retry.disabled=true;claimed=false;try{authOutcome(await claimFinished(true));}catch(error){message(error.message);retry.disabled=false;}};
 }
 async function claimFinished(force=false){let pending=false;try{pending=sessionStorage.getItem('gf-claim-finished')==='1';}catch{}let outcome;
  if(!claimed&&(pending||force)){try{outcome=await social.claimToday({date:authOnly?authContext.date:undefined});const issues=(outcome?.pending||0)+(outcome?.conflicts||0)+(outcome?.unsupported||0)+(outcome?.unavailable||0)+(outcome?.syncPending?1:0);claimed=!issues;if(claimed)sessionStorage.removeItem('gf-claim-finished');}catch(error){claimed=false;if(authOnly)throw error;message('Signed in. Your scores are still on this device. Try again.');}}
  notifyAccount();return outcome;
 }
 async function worldBoard({navigation=false,first}={}){
  const current=++sequence;
  if(navigation){const dateControl=content.querySelector('.leaderboard-day');if(dateControl){dateControl.outerHTML=window.GoFigureLeaderboardState.controls(globalDay);bindFilters();}content.classList.add('friends-day-loading');window.GoFigureLeaderboardState.showSkeleton(content);const table=content.querySelector('.friends-board');if(table)table.inert=true;content.querySelector('.world-join')?.setAttribute('inert','');}
  beginBoardLoading();
  try{
   const data=first?await initialScores(first):await(navigation&&window.GoFigureLeaderboardUI?.globalScores?window.GoFigureLeaderboardUI.globalScores(game,globalDay):social.worldLeaderboard(game,globalDay));if(current!==sequence)return;
   const games=[['all','All games'],['country','World'],['pop','Pop Culture'],['history','History'],['nature','Nature & Science'],['nfl','NFL'],['mlb','MLB']];
   renderBoard('<section class="friends-panel">'+scopeNav()+window.GoFigureLeaderboardState.controls(globalDay,data.start)+filterControls(false)+'<table class="friends-board"><caption>'+games.find(([id])=>id===game)[1]+' · '+window.GoFigureLeaderboardState.label(globalDay,data.start)+(globalDay!=='today'?' · Final scores':'')+'</caption><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Points</th></tr></thead><tbody>'+data.rows.map((r,i)=>{const part=scoreParts(r,data,i);return '<tr class="'+(r.isYou?'mine':'')+'"><td>'+scoreDetails.rank(r,{scope,day:globalDay,data})+'</td><td><div class="friend-name">'+playerName(r,r.isYou)+'</div></td><td>'+part.value+'<small>'+esc(r.played)+'/'+esc(data.available)+' played</small></td></tr>'+part.details;}).join('')+'</tbody></table>'+(!data.rows.length?'<p>'+(globalDay!=='today'?'No Global scores for this day.':'No Global scores yet today.')+'</p>':'')+'<p class="friends-note">Top 20'+(globalDay==='today'?' today':' for this day')+(data.totalPlayers?' · '+esc(data.totalPlayers)+' players':'')+'</p><div class="world-join">'+(!social.user?'<button type="button" id="join-world">Sign in to join Global</button>':data.joined?'<button type="button" class="plain" id="leave-world">Leave Global leaderboard</button>':'<p>Your display name and scores will be public.</p><button type="button" id="join-world">Join Global leaderboard</button>')+'<p id="world-status" role="status"></p></div></section>');
   if(navigation&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)content.querySelector('.friends-board')?.animate?.([{opacity:.4},{opacity:1}],{duration:140,easing:'ease-out'});recordBoardVisit();bindScope();bindFilters();
   const join=content.querySelector('#join-world'),leave=content.querySelector('#leave-world');
   if(join)join.onclick=async()=>{if(!social.user){signedOut();return;}join.disabled=true;try{await social.api('world-preference',{method:'PATCH',data:{enabled:true}});await worldBoard();}catch(error){content.querySelector('#world-status').textContent=error.message;join.disabled=false;}};
   if(leave)leave.onclick=async()=>{leave.disabled=true;try{await social.api('world-preference',{method:'PATCH',data:{enabled:false}});await worldBoard();}catch(error){content.querySelector('#world-status').textContent=error.message;leave.disabled=false;}};
   message('');
  }catch(error){if(current===sequence){message('');renderBoard('<section class="friends-panel">'+scopeNav()+window.GoFigureLeaderboardState.controls(globalDay)+filterControls(false)+'<p role="status">Couldn’t load scores for this day.</p><button type="button" id="retry-world">Try again</button></section>');bindScope();bindFilters();content.querySelector('#retry-world').onclick=()=>worldBoard({navigation:true});}}finally{if(current===sequence)content.classList.remove('friends-day-loading');finishBoardLoading(current);}
 }
 async function board({first}={}){
  if(scope==='world')return worldBoard({first});
  const current=++sequence;beginBoardLoading();
  try{const data=first?await initialScores(first):await social.api('leaderboard',{query:{game,period}});if(current!==sequence)return;
   const games=[['all','All games'],['country','World'],['pop','Pop Culture'],['history','History'],['nature','Nature & Science'],['nfl','NFL'],['mlb','MLB']];
   renderBoard(`<section class="friends-panel">${scopeNav()}${filterControls()}<table class="friends-board"><caption>${games.find(([id])=>id===game)[1]} · ${period==='today'?'Today':'Last 7 days'}</caption><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Points</th></tr></thead><tbody>${data.rows.map((r,i)=>{const part=scoreParts(r,data,i);return `<tr class="${r.id===data.viewer?'mine':''}"><td>${r.rank??'—'}</td><td><div class="friend-name">${playerName(r,r.id===data.viewer)}</div></td><td>${r.played?`${part.value}<small>${r.played}/${data.available} played${period==='week'?` · ${r.days} days`:''}</small>`:'Not played'}</td></tr>${part.details}`;}).join('')}</tbody></table>${data.rows.length===1?'<p class="friends-empty">Invite a friend to compare scores.</p>':''}<div class="friends-toolbar"><button type="button" id="invite">Invite a friend</button><button type="button" id="refresh" class="plain">Refresh</button></div><p id="invite-status" role="status"></p><textarea id="invite-text" aria-label="Invitation link" readonly hidden></textarea></section>`);
   message('');recordBoardVisit();bindScope();bindFilters();document.querySelector('#refresh').onclick=()=>{boardVisitRecorded=false;board();};
   const inviteButton=document.querySelector('#invite'),inviteField=document.querySelector('#invite-text'),inviteNote=document.querySelector('#invite-status');
   const cacheKey='gf-account:'+social.user.id+':invite-share';
   let shareInvite=null;
   try{const cached=JSON.parse(localStorage.getItem(cacheKey));if(cached?.owner===social.user.id&&/^[A-Za-z0-9_-]{43}$/.test(cached.token)&&cached.expiresAt>Date.now())shareInvite=cached;}catch{}
   if(shareInvite)inviteButton.textContent='Share invite';
   const shareCurrent=()=>{const url=new URL('/friends/',demo?location.origin:'https://www.playgofigure.com');url.hash='invite='+shareInvite.token;const text=`Play Go Figure with me. Compare our daily scores!\n${url}`;inviteField.value=text;return window.GoFigureShare.shareText({text,status:inviteNote,field:inviteField,label:'Invite'});};
   inviteButton.onclick=async()=>{
    if(shareInvite&&shareInvite.expiresAt>Date.now()){await shareCurrent();return;}
    inviteButton.disabled=true;
    try{const result=await social.api('invites',{method:'POST'});shareInvite={owner:social.user.id,token:result.token,expiresAt:Date.now()+(result.expiresInDays||7)*86400000};try{localStorage.setItem(cacheKey,JSON.stringify(shareInvite));}catch{}inviteButton.textContent='Share invite';await shareCurrent();}
    catch(error){formError(inviteNote,error);}finally{inviteButton.disabled=false;}
   };

  }catch(error){if(current!==sequence)return;message(error.message);if(!content.children.length)content.innerHTML='<button id="load-retry" type="button">Try again</button>';const retry=content.querySelector('#load-retry');if(retry)retry.onclick=board;}finally{finishBoardLoading(current);}
 }
 function confirmPerson(id,onRemoved){const dialog=document.querySelector('#confirm-dialog');dialog.querySelector('p').innerHTML='Removing needs a new invite to reconnect. Blocking also prevents new invites.<br><label><input type="checkbox" id="also-block"> Block this player</label>';dialog.showModal();document.querySelector('#cancel-action').onclick=()=>dialog.close();document.querySelector('#confirm-action').onclick=async event=>{event.target.disabled=true;try{await social.api(dialog.querySelector('#also-block').checked?'block':'remove',{method:'POST',data:{id}});dialog.close();await board();onRemoved?.();}catch(error){message(error.message);}finally{event.target.disabled=false;}};}
 async function achievements(){
  message('');content.innerHTML='<section class="friends-panel"><div class="profile-identity"><div><h1>'+esc(profile.name)+'</h1><p>Your profile</p></div></div><nav class="profile-nav" aria-label="Your profile"><button type="button" class="is-selected" aria-current="page">Achievements</button><button type="button" id="profile-settings">Account settings</button></nav><div id="achievement-content" aria-live="polite" class="achievement-load"><p role="status">Loading achievements…</p></div></section>';
  document.querySelector('#profile-settings').onclick=()=>document.querySelector('#account-button').click();
  const host=document.querySelector('#achievement-content');
  try{const stats=await social.api('achievements');host.classList.remove('achievement-load');host.innerHTML=window.GoFigureAchievements.render(stats);window.GoFigurePlayers?.mountOwn(host);}
  catch(error){host.replaceChildren();const note=document.createElement('p'),retry=document.createElement('button');note.setAttribute('role','status');note.textContent=error.message;retry.type='button';retry.textContent='Try again';retry.onclick=achievements;host.append(note,retry);}
 }
 const account=document.querySelector('#account-dialog');document.querySelector('#account-button').onclick=async()=>{account.showModal();try{const [blocked,standings]=await Promise.all([social.api('blocks'),social.api('leaderboard')]);const friends=document.querySelector('#account-friends');friends.replaceChildren();for(const person of standings.rows.filter(r=>r.id!==standings.viewer)){const line=document.createElement('p'),name=document.createElement('span'),button=document.createElement('button');name.textContent=person.name;button.type='button';button.className='plain';button.textContent='Manage';button.setAttribute('aria-label','Manage '+person.name);button.onclick=()=>confirmPerson(person.id,()=>{line.remove();if(!friends.children.length)friends.textContent='No friends added yet.';});line.append(name,button);friends.append(line);}if(!friends.children.length)friends.textContent='No friends added yet.';const host=document.querySelector('#blocked-players');host.replaceChildren();for(const person of blocked){const line=document.createElement('p'),button=document.createElement('button');line.textContent=person.name+' ';button.type='button';button.className='plain';button.textContent='Unblock';button.onclick=async()=>{await social.api('unblock',{method:'POST',data:{id:person.id}});line.remove();};line.append(button);host.append(line);}if(!blocked.length)host.textContent='No blocked players.';}catch(error){formError(document.querySelector('#profile-status'),error);}};document.querySelector('#close-account').onclick=()=>account.close();document.querySelector('#dismiss-account').onclick=()=>account.close();let accountOutside=false;const outsideAccount=event=>{const r=account.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;};account.addEventListener('pointerdown',event=>{accountOutside=event.target===account&&outsideAccount(event);});account.addEventListener('click',event=>{if(accountOutside&&event.target===account&&outsideAccount(event))account.close();accountOutside=false;});
 document.querySelector('#profile-form').onsubmit=async event=>{event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;try{profile=await social.api('profile',{method:'PATCH',data:{displayName:document.querySelector('#display-name').value}});account.close();if(profileView)await achievements();else await board();}catch(error){formError(document.querySelector('#profile-status'),error);}finally{button.disabled=false;}};
 document.querySelector('#sign-out').onclick=async event=>{event.target.disabled=true;try{await social.signOut();}catch(error){formError(document.querySelector('#profile-status'),error);event.target.disabled=false;}};
 document.querySelector('#preview-import').onclick=()=>{
  const host=document.querySelector('#import-preview'),claimed=localStorage.getItem('gf-guest-history-claimed');host.hidden=false;
  if(claimed&&claimed!==social.user.id){host.textContent='This browser’s past scores belong to another account.';return;}
  window.GoFigureHistory.importSavedCompletions(localStorage);
  const records=Object.values(window.GoFigureHistory.read(localStorage).records).map(({game,edition,score})=>({game,edition,score}));
  host.replaceChildren();const note=document.createElement('p');note.textContent=records.length?`${records.length} past scores. Dates stay unknown; leaderboard totals won’t change.`:'No past scores to add.';host.append(note);if(!records.length)return;
  const button=document.createElement('button');button.type='button';button.textContent='Add to my private history';button.onclick=async()=>{button.disabled=true;try{localStorage.setItem('gf-guest-history-claimed',social.user.id);for(let i=0;i<records.length;i+=100)await social.api('imports',{method:'POST',data:{records:records.slice(i,i+100)}});await social.syncHistory();note.textContent='Past scores added to your private history.';button.remove();}catch(error){formError(note,error);button.disabled=false;}};host.append(button);
 };
 document.querySelector('#delete-account').onclick=async event=>{if(document.querySelector('#delete-confirm').value!=='DELETE'){document.querySelector('#profile-status').textContent='Type DELETE to confirm.';return;}event.target.disabled=true;try{await social.api('account',{method:'DELETE',data:{confirm:'DELETE'}});await social.clearDeletedAccount();}catch(error){formError(document.querySelector('#profile-status'),error);event.target.disabled=false;}};
 function refreshConnections(){if(!content.isConnected){window.removeEventListener('gf-friend-requests-updated',refreshConnections);window.removeEventListener('gf-avatar-changed',refreshConnections);return;}if(social.user&&!profileView){
   // A connection change during setup invalidates the early read. Never
   // bypass the account check to redraw a panel that isn't ready yet.
   if(!profile||profile.needsName){sequence++;return;}
   board();
  }
 }
 window.addEventListener('gf-friend-requests-updated',refreshConnections);window.addEventListener('gf-avatar-changed',refreshConnections);
 if(social.user){clearDraft();await initialize();}else if(signInDraft){email=signInDraft.email;if(authOnly){returnTo=(social.safeReturnTo||window.GoFigureGuestScores?.safeReturnTo||((path)=>['/','/world/','/pop/','/nfl/','/mlb/','/history/','/nature/'].includes(path)?path:'/'))(signInDraft.returnTo||returnTo);authContext.date=signInDraft.date||authContext.date;}codeEntry();}else if(!authOnly&&scope==='world'&&!profileView)await worldBoard();else await signedOut();
}};
if(document.querySelector('#friends-content'))window.GoFigureFriends.mount();
