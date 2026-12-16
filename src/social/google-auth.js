// Google uses the existing Supabase session; this contains no provider secrets.
const pendingKey='gf-google-sign-in-v1',callback='https://www.playgofigure.com/auth/google/',ttl=15*60*1000;
function safeReturnTo(value){if(value==='/')return '/';return typeof value==='string'&&/^\/(world|country|pop|nfl|mlb|history|nature)\/?$/.test(value)?value.replace(/\/$/,'')+'/':null;}
function safeClaimDate(value){try{return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value?value:null;}catch{return null;}}
function start(storage,{returnTo,date,intent,after}={},now=Date.now()){
 const value={version:1,at:now,returnTo:safeReturnTo(returnTo),date:safeClaimDate(date),intent:intent==='save'?'save':'signin',after:after==='/profile/'?'/profile/':'/friends/'};
 storage.setItem(pendingKey,JSON.stringify(value));if(!read(storage,now))throw Error('Could not keep sign-in context.');return value;
}
function read(storage,now=Date.now()){
 try{const raw=storage.getItem(pendingKey);if(!raw||raw.length>2048)return null;const p=JSON.parse(raw);if(p?.version!==1||!Number.isFinite(p.at)||p.at>now||now-p.at>=ttl)return null;return {version:1,at:p.at,returnTo:safeReturnTo(p.returnTo),date:safeClaimDate(p.date),intent:p.intent==='save'?'save':'signin',after:p.after==='/profile/'?'/profile/':'/friends/'};}catch{return null;}
}
function clear(storage){try{storage.removeItem(pendingKey);}catch{}}
function destination(p){const returnTo=safeReturnTo(p?.returnTo),date=safeClaimDate(p?.date);if(returnTo){const q=new URLSearchParams({auth:'save',intent:p.intent==='save'?'save':'signin',returnTo});if(date)q.set('date',date);return '/friends/?'+q;}return p?.after==='/profile/'?'/profile/':'/friends/';}
function authorizationUrl(value,base){const u=new URL(value),b=new URL(base);if(u.origin!==b.origin||u.pathname!=='/auth/v1/authorize'||u.searchParams.get('provider')!=='google'||u.searchParams.get('redirect_to')!==callback||u.searchParams.get('code_challenge_method')!=='s256'||!u.searchParams.get('code_challenge'))throw Error('Invalid Google sign-in destination.');return u.href;}
module.exports={pendingKey,callback,ttl,safeReturnTo,safeClaimDate,start,read,clear,destination,authorizationUrl};
