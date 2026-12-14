(async()=>{
 const context=window.GoFigureEmailLinkContext||{},tokenHash=context.tokenHash;
 window.GoFigureEmailLinkContext={active:true};
 const status=document.querySelector('#confirm-status'),heading=document.querySelector('#confirm-title');
 if(!tokenHash){heading.textContent='Open your sign-in email';status.textContent='Use the Sign in button in your email, or enter its code on Friends.';return;}
 try{
  await window.GoFigureSocial.ready;
  await window.GoFigureSocial.verifyEmailLink(tokenHash);
  const returnTo=window.GoFigureSocial.safeReturnTo(context.returnTo);
  const query=returnTo?new URLSearchParams({auth:'save',returnTo}):null;
  if(query&&context.date)query.set('date',context.date);
  location.replace(query?'/friends/?'+query:'/friends/');
 }catch(error){heading.textContent='Couldn’t sign in';status.textContent=error.message||'Please request a new email and try again.';}
})();
