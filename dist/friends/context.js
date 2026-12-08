// Capture private invitation fragments before the analytics SDK is initialized.
(()=>{
 const token=new URLSearchParams(location.hash.slice(1)).get('invite');
 if(token===null)return;
 if(/^[A-Za-z0-9_-]{43}$/.test(token)){try{sessionStorage.setItem('gf-invite',token);}catch{}}
 history.replaceState(null,'',location.pathname+location.search);
})();
