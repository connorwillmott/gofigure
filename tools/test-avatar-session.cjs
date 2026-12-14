// Isolated, repeatable upload/crop/delete checks. Never uses hosted Auth or Storage.
const {spawn}=require('node:child_process'),path=require('node:path');
const cwd=path.resolve(__dirname,'..'),port=4282;
(async()=>{
 const server=spawn(process.execPath,['tools/friends-server.js','--demo','--port='+port],{cwd,stdio:['ignore','pipe','inherit']});
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Avatar test server did not start.')),15000);server.once('error',reject);server.once('exit',code=>{clearTimeout(timer);reject(Error('Avatar test server exited: '+code));});server.stdout.on('data',b=>{if(String(b).includes('Friends review:')){clearTimeout(timer);resolve();}});});
  const code=await new Promise((resolve,reject)=>{const test=spawn(process.execPath,['tools/test-avatar-browser.cjs'],{cwd,stdio:'inherit',env:{...process.env,AVATAR_BROWSER:process.env.AVATAR_BROWSER||'chromium',AVATAR_DEMO_URL:'http://127.0.0.1:'+port,AVATAR_IMAGE_FALLBACK:'1',AVATAR_DELETE_TEST:'1'}});test.once('error',reject);test.once('exit',resolve);});
  if(code!==0)throw Error('Avatar browser checks failed: '+code);
 }finally{server.kill('SIGTERM');}
})().catch(error=>{console.error(error);process.exitCode=1;});
