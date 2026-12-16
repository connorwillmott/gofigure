(async()=>{
 const context=window.GoFigureOAuthContext||{};window.GoFigureOAuthContext={active:true};
 const social=window.GoFigureSocial,heading=document.querySelector('#confirm-title'),status=document.querySelector('#confirm-status'),retry=document.querySelector('#retry-sign-in');
 try{
  await social.ready;const pending=social.googleSignInContext();retry.href=pending?social.googleSignInDestination(pending):'/friends/';
  if(context.error){social.cancelGoogleSignIn();throw Error(context.error==='cancelled'?'Google sign-in was cancelled. Try again or use email.':'Google could not sign you in. Try again or use email.');}
  if(!context.code){social.cancelGoogleSignIn();throw Error('This sign-in link is incomplete. Please try again.');}
  const next=await social.verifyGoogleCode(context.code);location.replace(next);
 }catch(error){heading.textContent='Couldn’t sign in';status.textContent=error.message||'Please try again or use email.';retry.hidden=false;retry.focus();}
})();
