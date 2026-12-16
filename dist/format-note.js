(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureFormatNote=api;})(typeof globalThis==='undefined'?this:globalThis,function(root){
 const LAUNCH='2026-12-14',KEY='gofigure-four-format-note-v1';
 let state=null,dialog=null,waitingOn=null;
 function read(){try{return root.localStorage?.getItem(KEY)||state;}catch{return state;}}
 function remember(value){state=value;try{root.localStorage?.setItem(KEY,value);}catch{}}
 function priorPlay(store){
  try{if(!store)return false;for(let i=0;i<store.length;i++){const key=store.key(i);if(/^go-figure-(country|football|pop|mlb)-v/.test(key||'')){const saved=JSON.parse(store.getItem(key)||'null');if(saved&&Array.isArray(saved.rounds))return true;}}}catch{}
  return false;
 }
 function priorInstructions(){try{return ['gofigure-how-to-play-seen-v1',...['country-games','football','pop-culture','baseball'].map(s=>'gofigure-how-to-play-seen-v1-'+s)].some(k=>root.localStorage?.getItem(k)==='seen');}catch{return false;}}
 function playedHistory(){try{return Object.values(root.GoFigureHistory?.read(root.GoFigureStorage||root.localStorage).records||{});}catch{return [];}}
 function hasPlayed(){return playedHistory().length>0||!!root.GoFigureSocial?.user&&Object.keys(root.GoFigureSocial.results||{}).length>0;}
 function earlierHistory(){return playedHistory().some(r=>r.date&&r.date<LAUNCH);}
 function initialize(date){
  if(date<LAUNCH||read())return;
  // Capture the old instructions marker before a new player's first game writes it.
  remember(priorInstructions()||priorPlay(root.GoFigureStorage||root.localStorage)||earlierHistory()?'pending':'new');
 }
 function consider({date,historyPending=false,historyFailed=false,available=0}={}){
  if(!date||date<LAUNCH||root.GoFigureUrlContext?.reviewMode)return;
  initialize(date);
  if(read()==='done'||historyPending||historyFailed||root.GoFigureSocial?.identityUncertain)return;
  // Playing the new format is stronger evidence than an empty device marker.
  if(playedHistory().some(r=>r.date&&r.date>=LAUNCH&&r.date<=date)){remember('done');return;}
  // Account history can identify a returning player on a fresh device.
  if(read()==='new'&&earlierHistory())remember('pending');
  const doc=root.document;
  if(read()!=='pending'||available<=4||!doc||doc.hidden||dialog)return;
  const open=doc.querySelector('dialog[open]')||[...doc.querySelectorAll('.leaderboard-component')].map(el=>el.shadowRoot?.querySelector('dialog[open]')).find(Boolean);
  if(open){if(waitingOn!==open){waitingOn=open;open.addEventListener('close',()=>{waitingOn=null;consider({date,available});},{once:true});}return;}
  if(doc.querySelector('.leaderboard-expanded'))return;
  const previous=doc.activeElement,d=doc.createElement('dialog');dialog=d;
  d.className='format-note';d.setAttribute('aria-labelledby','format-note-title');d.setAttribute('aria-describedby','format-note-copy');
  d.innerHTML='<h2 id="format-note-title" tabindex="-1">New!</h2><div id="format-note-copy"><p>Same Go Figure you love, with more options.</p><p><strong>Select any 4 games to count for the leaderboard each day.</strong></p><p>Play the others for fun.</p></div><button type="button">Got it</button>';
  d.querySelector('button').onclick=()=>d.close();
  d.addEventListener('click',event=>{if(event.target!==d)return;const b=d.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)d.close();});
  d.addEventListener('close',()=>{remember('done');d.remove();dialog=null;if(previous?.isConnected)previous.focus({preventScroll:true});});
  doc.body.append(d);d.showModal();d.querySelector('h2').focus({preventScroll:true});
 }
 if(root.addEventListener)root.addEventListener('storage',event=>{if(event.key===KEY&&event.newValue==='done')dialog?.close();});
 // All game entry pages run this before their ordinary first-visit instructions.
 if(root.document){try{initialize(root.GoFigureGames?.pacificDate()||'');}catch{}}
 return {LAUNCH,KEY,initialize,consider,hasPlayed};
});
