const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
// From the candidate checkout run node tools/benchmark-save-scans.cjs /path/to/base.
// All requests are fulfilled locally or aborted. No live service or user profile.
if (!process.argv[2]) throw Error('Pass the baseline checkout path');
const baseline = path.resolve(process.argv[2]);
const origin='http://localhost',uid='10000000-0000-4000-8000-000000000001',date='2026-12-23';
(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
try{
for(const [n,rate,lag] of [[20,1,0],[1200,1,0],[600,4,120],[2400,1,0]]){
 let base=false;
 // Alternate order. Discard one warmup for each build.
 const stats=[{nav:[],retry:[]},{nav:[],retry:[]}];
 const p=await browser.newPage({serviceWorkers:'block'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(t=>{window.Date=class extends Date {constructor(...args){super(...(args.length?args:[t]))}static now(){return t}}},Date.parse(date+'T20:00:00Z'));
 let dropped=true,attempts=0;
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),f=u.pathname;
  if(u.origin!==origin)return r.abort();
  if(f==='/blank')return r.fulfill({contentType:'text/html',body:'<!doctype html>'});
  if(f==='/social-config.js')return r.fulfill({contentType:'text/javascript',body:"window.GoFigureSocialConfig={enabled:true,url:'http://localhost/fake',publishableKey:'fixture'}"});
  if(f.startsWith('/analytics'))return r.fulfill({contentType:'text/javascript',body:''});
  if(f==='/api/social'){
   const action=u.searchParams.get('action');
   if(action==='results'){attempts++;if(dropped)return r.abort('connectionreset')}
   if(lag)await new Promise(res=>setTimeout(res,lag));
   return r.fulfill({json:action==='daily-selection'?{date,games:['country','pop','nfl','mlb'],locked:true}:action==='profile'?{id:uid,name:'Fixture',needsName:false}:action==='results'?{status:'saved'}:['history','imports','blocks'].includes(action)?[]:{rows:[]}});
  }
  if(f.startsWith('/fake'))return r.fulfill({json:{id:uid}});
  if(lag&&f.endsWith('.json'))await new Promise(res=>setTimeout(res,lag));
  return r.fulfill({path:path.join(base?baseline:process.cwd(),'dist',f==='/'?'index.html':f)});
 });
 await p.goto(origin+'/blank');
 await p.evaluate(({n,uid,date})=>{
  const user={id:uid,email:'fixture@example.invalid',role:'authenticated',aud:'authenticated'},exp=Math.floor(Date.now()/1000)+3600;
  localStorage.setItem('gf-auth-session-v1',JSON.stringify({access_token:'e30.'+btoa(JSON.stringify({sub:uid,exp}))+'.fixture',refresh_token:'fixture',expires_at:exp,expires_in:3600,token_type:'bearer',user}));
  const raw=JSON.stringify({index:5,scoringVersion:2,rounds:[2,2,2,4,5].map(score=>({guesses:[],score}))});
  for(let i=0;i<n;i++)localStorage.setItem('gf-account:'+uid+':go-figure-football-v1-NFL-'+(10000+i),raw);
 },{n,uid,date});
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate});
 await p.addInitScript(()=>{
  const observer=new MutationObserver(()=>{
   if(document.querySelectorAll('#daily-games a.game-action[data-progress=new]').length===6){
    window.readyTime=performance.now();observer.disconnect();
   }
  });
  observer.observe(document,{childList:true,subtree:true});
 });

 for(let i=0;i<8;i++)for(const flag of (i%2?[0,1]:[1,0])){
  base=flag===1;
  const {nav,retry}=stats[flag];
  await p.goto(origin+'/');
  await p.waitForFunction(()=>window.readyTime,undefined,{timeout:10000});
  const [elapsed,scan,len]=await p.evaluate(async()=>{
   const start=performance.now();await GoFigureSocial.retry();
   return [readyTime,performance.now()-start,Object.keys(GoFigureHistory.read(GoFigureStorage).records).length];
  });
  assert.equal(len,n);
  if(i){nav.push(+elapsed.toFixed(1));retry.push(+scan.toFixed(1))}
 }
 // Drop the first results request. Only a successful retry may clear it.
 base=false;
 await p.goto(origin+'/');
 await p.waitForFunction(()=>window.readyTime);
 const pending=async add=>p.evaluate(async({add,uid,date})=>{
  const key='social-pending:nfl:'+date;
  if(add)GoFigureStorage.setItem(key,JSON.stringify({owner:uid,game:'nfl',date}));
  await GoFigureSocial.retry();return !!GoFigureStorage.getItem(key);
 },{add,uid,date});
 assert.equal(await pending(true),true);dropped=false;assert.equal(await pending(false),false);assert.equal(attempts,2);
 console.log(JSON.stringify({n,rate,lag,before:stats[1],after:stats[0],attempts,errors}));assert.deepEqual(errors,[]);await p.close();
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
