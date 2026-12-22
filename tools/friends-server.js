// Local-only review server. --demo uses fixtures and never contacts Supabase.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
try{process.loadEnvFile(path.resolve(__dirname,'../.env.local'));}catch(error){if(error.code!=='ENOENT')throw error;}
const demo=process.argv.includes('--demo'),root=path.resolve(__dirname,'../dist');
const avatarStore=process.argv.includes('--avatar-store');
if(avatarStore&&!demo)throw Error('Avatar-store review requires isolated --demo mode.');
const hosted=process.argv.includes('--hosted-api');
const port=Number(process.argv.find(a=>a.startsWith('--port='))?.split('=')[1]||4186);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port.');
const origins=['http://localhost:'+port,'http://127.0.0.1:'+port];
if(demo&&hosted)throw Error('Choose sample mode or hosted API mode, not both.');
const {createHandler}=require('../api/social');
const env={...process.env,GOFIGURE_SOCIAL_ENABLED:'true',SUPABASE_URL:'https://aqjekzbyzlfxpvmsjvnx.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_T4mCR-tTLZT1_x8D51xZ2A_r_aooXeK',SOCIAL_ALLOWED_ORIGINS:origins.join(',')};
if(avatarStore)env.GOFIGURE_AVATAR_STORE_ENABLED='true';
const setup=demo?require('./friends-demo-backend.cjs').demoBackend({avatarStore}):Promise.resolve(null);
let handle=createHandler({env});
setup.then(d=>{if(d)handle=createHandler({env,backend:d.backend});});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
  if(demo&&req.url.startsWith('/demo-avatars/')){const key=new URL(req.url,'http://localhost').pathname.slice('/demo-avatars/'.length),photo=(await setup).photo(key);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');if(!photo){res.statusCode=404;res.end();return;}res.setHeader('Content-Type','image/jpeg');res.end(photo);return;}
  if(demo&&req.url.startsWith('/demo-supabase/auth/v1/')){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16384){res.statusCode=413;res.end('{}');return;}}const backend=await setup;return backend.auth(req,res,raw?JSON.parse(raw):{});}
  if(req.url.startsWith('/api/social')){
   await setup;
   let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>(new URL(req.url,'http://localhost').searchParams.get('action')==='avatar'&&req.method==='POST'?140000:16384)){res.statusCode=413;res.end('{}');return;}chunks.push(chunk);}req.body=Buffer.concat(chunks).toString()||undefined;
   if(hosted){
    if(req.headers.origin&&!origins.includes(req.headers.origin)){res.statusCode=403;res.end('{}');return;}
    if(!/^\/api\/social(?:\?|$)/.test(req.url)){res.statusCode=404;res.end('{}');return;}
    // Fixed destination: never send a player's session to a configurable host.
    const remote=await fetch('https://www.playgofigure.com'+req.url,{method:req.method,headers:{'Content-Type':'application/json',Origin:'https://www.playgofigure.com',...(req.headers.authorization?{Authorization:req.headers.authorization}:{})},...(!['GET','HEAD'].includes(req.method)?{body:req.body}:{}),redirect:'error',signal:AbortSignal.timeout(30000)});
    res.statusCode=remote.status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','private, no-store');res.end(await remote.text());return;
   }
   return handle(req,res);
  }
  let url=new URL(req.url,'http://localhost');
  if(demo&&url.pathname==='/analytics.js'){res.setHeader('Content-Type','text/javascript');res.end('window.GoFigureAnalytics={track(){},getFeatureFlag(){return null}};');return;}
  if(url.pathname==='/social-config.js'){
   res.setHeader('Content-Type','text/javascript');res.setHeader('Cache-Control','no-store');res.end('window.GoFigureSocialConfig='+JSON.stringify({enabled:true,demo,avatarStoreEnabled:avatarStore,url:demo?'http://127.0.0.1:'+port+'/demo-supabase':env.SUPABASE_URL,publishableKey:demo?'local-demo-publishable':env.SUPABASE_PUBLISHABLE_KEY})+';');return;
  }
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep)){res.statusCode=403;res.end();return;}
  const stat=fs.statSync(file);if(!stat.isFile()){res.statusCode=404;res.end();return;}
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
 }catch{res.statusCode=404;res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log('Friends review: http://127.0.0.1:'+port+'/ · '+(demo?'sample data · sign in as alex@example.invalid with code 123456 · no emails sent':hosted?'live backend · real account changes':'real backend; no email sent until requested')));
