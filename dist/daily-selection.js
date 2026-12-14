(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureDailySelection=api;})(typeof globalThis==='undefined'?this:globalThis,function(root){
 const LAUNCH='2026-12-14',ORIGINAL=['country','pop','nfl','mlb'],IDS=[...ORIGINAL,'history','nature'];
 const key=date=>'gofigure-daily-four-v1:'+date,listeners=new Set(),cache=new Map(),jobs=new Map();
 const owner=()=>root.GoFigureSocial?.user?.id||'guest';
 const token=date=>owner()+':'+date;
 const dateValid=d=>{try{return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;}catch{return false;}};
 const valid=games=>Array.isArray(games)&&games.length===4&&new Set(games).size===4&&games.every(id=>IDS.includes(id));
 function clean(value,date){if(!value||value.date!==date||typeof value.locked!=='boolean')throw Error('Could not load your games.');const implicit=!!value.implicit&&Array.isArray(value.games)&&value.games.length>=1&&value.games.length<=4&&value.required===value.games.length&&new Set(value.games).size===value.games.length&&value.games.every(id=>IDS.includes(id));if(value.locked&&!valid(value.games)&&!implicit)throw Error('Could not load your games.');return {date,games:value.locked?[...value.games]:[],locked:value.locked,legacy:!!value.legacy,conflict:!!value.conflict,implicit,required:value.locked?value.games.length:4};}
 function storage(){try{return root.GoFigureStorage||root.localStorage;}catch{return null;}}
 function saved(date,store=storage()){try{return clean(JSON.parse(store?.getItem(key(date))||'null'),date);}catch{return null;}}
 function persist(selection,store=storage()){if(!store)throw Error('Your browser could not save your four. Allow site storage and try again.');store.setItem(key(selection.date),JSON.stringify(selection));if(!saved(selection.date,store)?.locked)throw Error('Your browser could not save your four.');}
 function publish(value,identity){cache.set(identity,value);for(const fn of listeners)fn(value);return value;}
 function read(date){return date<LAUNCH?{date,games:[...ORIGINAL],locked:true,legacy:true}:cache.get(token(date))||null;}
 function hasGuestProgress(){try{return Array.from({length:root.localStorage.length},(_,i)=>root.localStorage.key(i)).some(k=>/^go-figure-(country|football|pop|mlb|history|nature)-v/.test(k||''));}catch{return false;}}
 async function adoptGuestProgress(date){
  const user=root.GoFigureSocial?.user;if(!user||!hasGuestProgress()||!root.GoFigureGames?.loadDailyGames||date!==root.GoFigureGames.pacificDate())return;
  let games;try{games=await root.GoFigureGames.loadDailyGames();}catch{return;}
  const identity=token(date),target=storage();
  for(const game of games){if(identity!==token(date))throw Error('Account changed. Please reload.');if(game.date!==date||game.status!=='available'||!game.storageKey)continue;
   try{if(target?.getItem(game.storageKey))continue;const previous=root.localStorage.getItem('gf-guest-claim:'+game.id+':'+date);if(previous&&previous!==user.id)continue;const raw=root.localStorage.getItem(game.storageKey),progress=root.GoFigureGames.progress(raw);if(!['started','played'].includes(progress.status))continue;const state=JSON.parse(raw);if(state.historyEligible===false)continue;state.socialAccepted=false;target.setItem(game.storageKey,JSON.stringify(state));root.localStorage.setItem('gf-guest-claim:'+game.id+':'+date,user.id);}catch{/* Personal progress migration must not override the authoritative selection. */}
  }
 }
 async function legacyGuest(date){
  if(date!==LAUNCH||!hasGuestProgress()||!root.GoFigureGames?.loadDailyGames)return null;
  let games;try{games=await root.GoFigureGames.loadDailyGames();}catch{return null;}
  for(const game of games){if(!ORIGINAL.includes(game.id)||game.date!==date||!game.storageKey)continue;try{const raw=root.localStorage.getItem(game.storageKey),state=JSON.parse(raw||'null');if(state?.historyEligible!==false&&['started','played'].includes(root.GoFigureGames.progress(raw).status)){const choice={date,games:[...ORIGINAL],locked:true,legacy:false};persist(choice,root.localStorage);return choice;}}catch{}}
  return null;
 }
 async function legacyAccount(date){
  if(date!==LAUNCH||owner()==='guest'||!root.GoFigureGames?.loadDailyGames)return null;const store=storage();let has=false;try{has=Array.from({length:store?.length||0},(_,i)=>store.key(i)).some(k=>/^go-figure-(country|football|pop|mlb)-v/.test(k||''));}catch{}if(!has)return null;
  const identity=token(date);let games;try{games=await root.GoFigureGames.loadDailyGames();}catch{return null;}if(identity!==token(date))throw Error('Account changed. Please reload.');
  for(const game of games){if(!ORIGINAL.includes(game.id)||game.date!==date||!game.storageKey)continue;let seen=false;try{const raw=store.getItem(game.storageKey),state=JSON.parse(raw||'null');seen=state?.historyEligible!==false&&['started','played'].includes(root.GoFigureGames.progress(raw).status);}catch{}if(seen)return clean(await root.GoFigureSocial.api('daily-selection',{method:'POST',data:{date,games:[...ORIGINAL]}}),date);}
  return null;
 }
 async function implicitChoice(date){
  if(!root.GoFigureGames?.loadDailyGames||date!==root.GoFigureGames.pacificDate())return null;let games;try{games=await root.GoFigureGames.loadDailyGames();}catch{return null;}
  if(games.some(g=>!['available','unavailable'].includes(g.status)))return null;const available=games.filter(g=>g.status==='available');
  return available.length>=1&&available.length<=4?{date,games:available.map(g=>g.id),locked:true,legacy:false,implicit:true,required:available.length}:null;
 }
 async function load(date,{force=false}={}){
  if(!dateValid(date))throw Error('Invalid day.');await root.GoFigureSocial?.ready;
  if(date<LAUNCH)return read(date);if(root.GoFigureSocial?.identityUncertain)throw Error('Reconnect to confirm your account before choosing games.');const identity=token(date);if(!force&&cache.has(identity))return cache.get(identity);if(jobs.has(identity))return jobs.get(identity);
  const job=(async()=>{let value;if(owner()==='guest'){value=saved(date)||await legacyGuest(date)||await implicitChoice(date)||{date,games:[],locked:false};}
   else{value=clean(await root.GoFigureSocial.api('daily-selection',{query:{date}}),date);if(identity!==token(date))throw Error('Account changed. Please reload.');
    // An existing account lock always wins. Only an empty account may inherit this browser's lock.
    if(!value.locked){const previous=await legacyAccount(date);if(previous)value=previous;if(identity!==token(date))throw Error('Account changed. Please reload.');}
    if(!value.locked){let guest;try{guest=saved(date,root.localStorage)||await legacyGuest(date);}catch{}let claimed;try{claimed=root.localStorage.getItem('gf-guest-selection-owner:'+date);}catch{}if(guest?.locked&&(!claimed||claimed===root.GoFigureSocial.user.id)){value=clean(await root.GoFigureSocial.api('daily-selection',{method:'POST',data:{date,games:guest.games}}),date);if(identity!==token(date))throw Error('Account changed. Please reload.');try{root.localStorage.setItem('gf-guest-selection-owner:'+date,root.GoFigureSocial.user.id);}catch{}}}
   }
   value=clean(value,date);if(value.locked){if(owner()==='guest')persist(value);else try{persist(value);}catch{}}if(value.locked&&owner()!=='guest'){try{if(saved(date,root.localStorage)&&!root.localStorage.getItem('gf-guest-selection-owner:'+date))root.localStorage.setItem('gf-guest-selection-owner:'+date,root.GoFigureSocial.user.id);}catch{}await adoptGuestProgress(date);}return publish(value,identity);
  })().finally(()=>jobs.delete(identity));jobs.set(identity,job);return job;
 }
 async function lock(date,games){if(!dateValid(date)||!valid(games))throw Error('Choose four different games.');await root.GoFigureSocial?.ready;if(root.GoFigureSocial?.identityUncertain)throw Error('Reconnect to confirm your account before choosing games.');if(root.GoFigureGames?.pacificDate&&date!==root.GoFigureGames.pacificDate())throw Error('A new day has started. Choose your four for today.');const identity=token(date);
  const operation=async()=>{let value;
   if(owner()!=='guest'){value=clean(await root.GoFigureSocial.api('daily-selection',{method:'POST',data:{date,games}}),date);if(identity!==token(date))throw Error('Account changed. Please reload.');}
   else{const previous=saved(date);value=previous?.locked?{...previous,conflict:JSON.stringify([...previous.games].sort())!==JSON.stringify([...games].sort())}:{date,games:[...games],locked:true,legacy:false};persist(value);}
   if(value.locked){if(owner()==='guest')persist(value);else try{persist(value);}catch{}}return publish(value,identity);
  };
  try{return owner()==='guest'&&root.navigator?.locks?await root.navigator.locks.request(key(date),operation):await operation();}
  catch(error){if(owner()!=='guest'){try{const remote=await load(date,{force:true});if(remote.locked)return {...remote,conflict:true};}catch{}}throw error;}
 }
 function isScored(game,date){const choice=read(date);return !!choice?.locked&&choice.games.includes(game);}
 async function ensure(date,{game}={}){if(root.GoFigureUrlContext?.reviewMode||!date)return true;try{const choice=await load(date,{force:owner()!=='guest'});if(choice.locked)return true;root.location.replace('/?'+new URLSearchParams({choose:game||''}));return false;}catch{const host=root.document?.querySelector('#game');if(host){host.innerHTML='<section class="welcome"><h2>Couldn’t load your four games</h2><p>Reconnect and try again before starting.</p><button class="primary" id="retry-daily-selection">Try again</button></section>';host.querySelector('button').onclick=()=>root.location.reload();}return false;}}
 if(root.addEventListener)root.addEventListener('storage',event=>{if(event.key?.includes('gofigure-daily-four-v1:')){cache.clear();for(const fn of listeners)fn(null);}});
 return {LAUNCH,ORIGINAL,IDS,key,valid,clean,read,load,lock,isScored,ensure,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},ready:Promise.resolve()};
});
