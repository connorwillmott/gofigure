// Fragments stay out of HTTP requests. Scrub them before analytics initializes.
(()=>{
 const params=new URLSearchParams(location.hash.slice(1));
 const tokenHash=params.get('token_hash'),invite=params.get('invite'),request=params.get('request'),path=params.get('returnTo'),day=params.get('date');
 const returnTo=params.get('flow')!=='friend-request'&&(path==='/'||/^\/(world|country|pop|nfl|mlb|history|nature)\/?$/.test(path||''))?(path==='/'?'/':path.replace(/\/$/,'')+'/'):null;
 let date=null;try{if(returnTo&&/^\d{4}-\d{2}-\d{2}$/.test(day||'')&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day)date=day;}catch{}
 history.replaceState(null,'',location.pathname);
 window.GoFigureEmailLinkContext={returnTo,date,tokenHash:typeof tokenHash==='string'&&/^[A-Za-z0-9_-]{20,1024}$/.test(tokenHash)?tokenHash:null};
 if(params.get('flow')==='friend-request'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request||'')){try{sessionStorage.setItem('gf-player-intent','request:'+request);}catch{}}
 if(/^[A-Za-z0-9_-]{43}$/.test(invite||'')){try{sessionStorage.setItem('gf-invite',invite);}catch{}}
})();
