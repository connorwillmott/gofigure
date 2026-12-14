/* Browser-local display preferences; no account data or scores. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureLeaderboardState=api;})(typeof window==='undefined'?null:window,function(root){
 const key='gofigure-leaderboard-view-v1';let current={scope:'friends',game:'all',period:'today'};
 function valid(value){return {scope:['friends','world'].includes(value?.scope)?value.scope:'friends',game:['all','country','pop','history','nature','nfl','mlb'].includes(value?.game)?value.game:'all',period:value?.period==='week'?'week':'today'};}
 function read(){try{const saved=root?.localStorage.getItem(key);if(saved)current=valid(JSON.parse(saved));}catch{}return {...current};}
 function save(change){current=valid({...read(),...change});try{root?.localStorage.setItem(key,JSON.stringify(current));}catch{}root?.dispatchEvent(new CustomEvent('gf-leaderboard-selection',{detail:{...current}}));return {...current};}
 root?.addEventListener('storage',event=>{if(event.key===key){current=valid(null);root.dispatchEvent(new CustomEvent('gf-leaderboard-selection',{detail:read()}));}});
 return {read,save};
});
