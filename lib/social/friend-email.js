const {fontFamily,brandStyle,buttonStyle}=require('./email-style');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function message({to,name,from='Go Figure <hello@mail.playgofigure.com>',url='https://www.playgofigure.com/friends/?requests=1'}){
 return {from,to:[to],subject:`${name} sent you a friend request on Go Figure`,text:`${name} wants to add you on Go Figure.\n\nAccept request:\n${url}\n\nThis link signs you in. Confirm the request on Go Figure.\n\nYou can turn off friend-request emails in your Go Figure account.`,html:`<div style="background:#fff8e7;color:#2339bd;font-family:${fontFamily};font-size:16px;font-weight:500;line-height:1.5;padding:28px;max-width:480px;margin:auto"><h1 style="${brandStyle}">Go Figure</h1><h2 style="font-size:22px;font-weight:800;line-height:1.25">${esc(name)} sent you a friend request</h2><p>Accept to compare your daily scores.</p><p><a style="${buttonStyle}" href="${esc(url)}">Accept request</a></p><p>This link signs you in. Confirm the request on Go Figure.</p><p style="font-size:13px">You can turn off friend-request emails in your Go Figure account.</p></div>`};
}
async function deliver({actor,env,mail,recipient,signInLink,fetcher=fetch}){
 if(!env.RESEND_API_KEY)return {status:'not_configured'};
 let job;try{
  job=await mail(actor,'claim');if(!job)return {status:'idle'};
  const user=await recipient(job.recipient);
  if(!user?.email||!user.email_confirmed_at||user.is_anonymous){await mail(actor,'settle',{id:job.id,lease:job.lease,outcome:'cancelled'});return {status:'cancelled'};}
  const envelope=job.payload||message({to:user.email,name:job.senderName,from:env.FRIEND_EMAIL_FROM||undefined,url:await signInLink(user,job.id)});
  const payload=await mail(actor,'prepare',{id:job.id,lease:job.lease,payload:envelope});
  if(!payload)return {status:'cancelled'};
  if(payload.to?.[0]!==user.email){await mail(actor,'settle',{id:job.id,lease:job.lease,outcome:'cancelled'});return {status:'cancelled'};}
  const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'gf-friend-request/'+job.id},body:JSON.stringify(payload),signal:AbortSignal.timeout(3000)});
  if(!response.ok)throw Error('provider_rejected');
  await mail(actor,'settle',{id:job.id,lease:job.lease,outcome:'sent'});return {status:'sent'};
 }catch{
  if(job)await mail(actor,'settle',{id:job.id,lease:job.lease,outcome:'retry'}).catch(()=>{});
  return {status:'queued'};
 }
}
module.exports={message,deliver};
