/* Home account navigation keeps one fixed slot while identity loads. */
(()=>{
 const header=document.querySelector('.home-mast');if(!header)return;
 const toggle=header.querySelector('[data-home-account-toggle]'),menu=header.querySelector('[data-home-account-menu]'),picture=toggle.querySelector('[data-home-avatar]'),name=menu.querySelector('[data-home-account-name]'),badge=toggle.querySelector('[data-home-request-count]');
 const social=window.GoFigureSocial;let generation=0,identity=null,count=0;
 const person='<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="18"/><circle cx="19" cy="14" r="5"/><path d="M9 30v-3a10 10 0 0 1 20 0v3"/></svg>';
 function close(restore=false){menu.hidden=true;toggle.setAttribute('aria-expanded','false');if(restore)toggle.focus({preventScroll:true});}
 function setRequests(value,owner){if(owner!==social?.user?.id)return;count=Number.isSafeInteger(value)&&value>0?value:0;badge.hidden=!count;badge.textContent=count>9?'9+':count;toggle.setAttribute('aria-label','Account menu'+(count?', '+count+' friend request'+(count===1?'':'s'):''));}
 function showPicture(p){picture.classList.remove('home-avatar-loading');picture.innerHTML=p&&window.GoFigureAvatars?window.GoFigureAvatars.render(p.avatar,p.name):person;window.GoFigureAvatars?.bind(picture);name.textContent=p?.name||'Your account';}
 function ready(){
  const signedIn=!!social?.enabled&&!!social.user&&!social.identityUncertain;
  identity=signedIn?social.user.id:null;toggle.disabled=!social?.enabled||!!social.identityUncertain;toggle.removeAttribute('aria-busy');picture.classList.remove('home-avatar-loading');
  menu.querySelectorAll('[data-home-signed-in]').forEach(el=>el.hidden=!signedIn);menu.querySelector('[data-home-sign-in]').hidden=signedIn;
  const store=menu.querySelector('[data-home-store]');if(store)store.hidden=!signedIn||window.GoFigureSocialConfig?.avatarStoreEnabled!==true;
  showPicture(null);if(signedIn){picture.replaceChildren();picture.classList.add('home-avatar-loading');}setRequests(0,social?.user?.id);return signedIn;
 }
 async function refresh(){
  const version=++generation;close();if(!ready())return;
  const owner=identity;
  try{const p=await social.api('avatar');if(version===generation&&owner===social.user?.id&&!social.identityUncertain)showPicture(p?.name?p:null);}catch{if(version===generation&&owner===social.user?.id)showPicture(null);/* Keep a usable account button when the picture is unavailable. */}
 }
 toggle.addEventListener('click',()=>{if(toggle.disabled)return;const open=menu.hidden;menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));});
 document.addEventListener('pointerdown',event=>{if(!header.querySelector('.home-account').contains(event.target))close();});
 document.addEventListener('focusin',event=>{if(!header.querySelector('.home-account').contains(event.target))close();});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){event.preventDefault();close(true);}});
 menu.addEventListener('click',event=>{if(event.target.closest('a,button'))close(true);},{capture:true});
 menu.querySelector('[data-home-sign-in]').onclick=()=>window.GoFigureLeaderboardUI?.openSignIn({from:'home-account',returnTo:'/',context:{intent:'signin'}});
 window.addEventListener('gf-avatar-changed',event=>{if(identity&&identity===social?.user?.id)showPicture(event.detail);});
 social?.subscribe(event=>{if(!event||identity!==(social.user?.id||null))refresh();});
 window.GoFigureHomeHeader={setRequests};
 Promise.resolve(social?.ready).then(refresh).catch(()=>{generation++;ready();});
})();
