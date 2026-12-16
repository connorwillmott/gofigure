// Scrub provider parameters before analytics or the shared client can inspect URL.
(()=>{
 const q=new URLSearchParams(location.search),code=q.get('code');
 history.replaceState(null,'',location.pathname);
 window.GoFigureOAuthContext={active:true,code:typeof code==='string'&&code.length>=8&&code.length<=4096&&!/[\s<>\\]/.test(code)?code:null,error:q.has('error')?(q.get('error')==='access_denied'?'cancelled':'provider'):null};
})();
