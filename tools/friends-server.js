// Local-only review server. --demo uses fixtures and never contacts Supabase.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
try{process.loadEnvFile(path.resolve(__dirname,'../.env.local'));}catch(error){if(error.code!=='ENOENT')throw error;}
const demo=process.argv.includes('--demo'),root=path.resolve(__dirname,'../dist');
const {createHandler}=require('../api/social');
const env={...process.env,GOFIGURE_SOCIAL_ENABLED:'true',SUPABASE_URL:'https://aqjekzbyzlfxpvmsjvnx.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_T4mCR-tTLZT1_x8D51xZ2A_r_aooXeK',SOCIAL_ALLOWED_ORIGINS:'http://localhost:4186,http://127.0.0.1:4186'};
const setup=demo?require('./friends-demo-backend.cjs').demoBackend():Promise.resolve(null);
let handle=createHandler({env});
setup.then(d=>{if(d)handle=createHandler({env,backend:d.backend});});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
  if(demo&&req.url.startsWith('/demo-supabase/auth/v1/')){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16384){res.statusCode=413;res.end('{}');return;}}const backend=await setup;return backend.auth(req,res,raw?JSON.parse(raw):{});}
  if(req.url.startsWith('/api/social')){
   await setup;
   let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384){res.statusCode=413;res.end('{}');return;}chunks.push(chunk);}req.body=Buffer.concat(chunks).toString()||undefined;return handle(req,res);
  }
  let url=new URL(req.url,'http://localhost');
  if(url.pathname==='/social-config.js'){
   res.setHeader('Content-Type','text/javascript');res.setHeader('Cache-Control','no-store');res.end('window.GoFigureSocialConfig='+JSON.stringify({enabled:true,demo,url:demo?'http://127.0.0.1:4186/demo-supabase':env.SUPABASE_URL,publishableKey:demo?'local-demo-publishable':env.SUPABASE_PUBLISHABLE_KEY})+';');return;
  }
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep)){res.statusCode=403;res.end();return;}
  const stat=fs.statSync(file);if(!stat.isFile()){res.statusCode=404;res.end();return;}
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
 }catch{res.statusCode=404;res.end('Not found');}
});
server.listen(4186,'127.0.0.1',()=>console.log('Friends review: http://127.0.0.1:4186/friends/ · '+(demo?'sample data · sign in as alex@example.invalid with code 123456 · no emails sent':'real backend; no email sent until requested')));
