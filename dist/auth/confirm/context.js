// Fragments stay out of HTTP requests. Scrub them before analytics initializes.
(()=>{
 const params=new URLSearchParams(location.hash.slice(1));
 const tokenHash=params.get('token_hash'),invite=params.get('invite');
 history.replaceState(null,'',location.pathname);
 window.GoFigureEmailLinkContext={tokenHash:typeof tokenHash==='string'&&/^[A-Za-z0-9_-]{20,1024}$/.test(tokenHash)?tokenHash:null};
 if(/^[A-Za-z0-9_-]{43}$/.test(invite||'')){try{sessionStorage.setItem('gf-invite',invite);}catch{}}
})();
