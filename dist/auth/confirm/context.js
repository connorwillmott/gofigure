// Fragments stay out of HTTP requests. Scrub them before analytics initializes.
(()=>{
 const params=new URLSearchParams(location.hash.slice(1));
 const tokenHash=params.get('token_hash'),invite=params.get('invite'),request=params.get('request');
 history.replaceState(null,'',location.pathname);
 window.GoFigureEmailLinkContext={tokenHash:typeof tokenHash==='string'&&/^[A-Za-z0-9_-]{20,1024}$/.test(tokenHash)?tokenHash:null};
 if(params.get('flow')==='friend-request'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request||'')){try{sessionStorage.setItem('gf-player-intent','request:'+request);}catch{}}
 if(/^[A-Za-z0-9_-]{43}$/.test(invite||'')){try{sessionStorage.setItem('gf-invite',invite);}catch{}}
})();
