const {chromium,webkit}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:4186';
const uid='10000000-0000-4000-8000-000000000001';
const other='10000000-0000-4000-8000-000000000002';
const user={id:uid,email:'test@example.invalid',email_confirmed_at:new Date().toISOString(),last_sign_in_at:new Date().toISOString(),aud:'authenticated',role:'authenticated',is_anonymous:false};
const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,session_id:'20000000-0000-4000-8000-000000000001'})).toString('base64url')+'.fixture';
const session={access_token:token,refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
const board={possible:60,available:4,viewer:uid,rows:[{id:other,name:'Sam',points:48,played:4,days:1,rank:1},{id:uid,name:'Alex',points:32,played:3,days:1,rank:2}]};
async function fixture(context,{signedIn=true}={}){
 const calls=[];
 await context.addInitScript(({session,signedIn})=>{localStorage.setItem('go-figure-instructions-v5','seen');if(signedIn)localStorage.setItem('gf-auth-session-v1',JSON.stringify(session));},{session,signedIn});
 await context.route(/\/auth\/v1\//,async route=>{const url=new URL(route.request().url());if(url.pathname.endsWith('/otp'))return route.fulfill({json:{}});if(url.pathname.endsWith('/verify'))return route.fulfill({json:session});if(url.pathname.endsWith('/logout'))return route.fulfill({json:{}});if(url.pathname.endsWith('/user'))return route.fulfill({json:user});throw Error('Unexpected Supabase request '+url.pathname);});
 await context.route('**/api/social?*',async route=>{const req=route.request(),q=new URL(req.url()).searchParams,action=q.get('action'),data=req.postDataJSON();calls.push({action,data,query:Object.fromEntries(q),method:req.method()});let result={};
  if(action==='profile')result={id:uid,name:data?.displayName||'Alex'};
  if(action==='leaderboard')result=board;
  if(['history','imports','blocks','invites'].includes(action))result=[];
  if(action==='review')result=null;
  if(action==='invites'&&req.method()==='POST')result={token:'a'.repeat(43),expiresInDays:7};
  if(action==='invite-preview')result={name:'Sam'};
  if(action==='invite-accept')result={accepted:true};
  if(action==='results')result={status:'accepted',points:15};
  return route.fulfill({json:result});
 });
 await context.route('**/*posthog*/**',r=>r.abort());
 return calls;
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const outputs=[];
 for(const viewport of [{width:390,height:844},{width:320,height:700},{width:1280,height:900}]){
  const context=await browser.newContext({viewport}),calls=await fixture(context),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/friends/');await page.getByRole('table').waitFor();assert.equal(await page.getByLabel('Game',{exact:true}).inputValue(),'all');assert.equal(await page.getByLabel('When',{exact:true}).inputValue(),'today');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const shot='/tmp/friends-'+viewport.width+'.png';await page.screenshot({path:shot,fullPage:true});outputs.push(shot);
  await page.getByLabel('When',{exact:true}).selectOption('week');await page.waitForFunction(()=>document.querySelector('.friends-board caption')?.textContent.includes('Last 7 days'));assert.equal(calls.at(-1).query.period,'week');
  await page.getByLabel('Game',{exact:true}).selectOption('nfl');await page.waitForFunction(()=>document.querySelector('.friends-board caption')?.textContent.includes('NFL'));
  await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByLabel('Display name').fill('New name');await page.getByRole('button',{name:'Save name'}).click();await page.waitForFunction(()=>!document.querySelector('#account-dialog').open);
  assert(calls.some(c=>c.action==='profile'&&c.data?.displayName==='New name'));
  await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Manage Sam',exact:true}).click();await page.getByRole('button',{name:'Remove',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('#confirm-dialog').open);assert(calls.some(c=>c.action==='remove'&&c.data.id===other));
  await page.getByRole('button',{name:'Invite a friend',exact:true}).click();await page.getByRole('button',{name:'Share invite',exact:true}).waitFor();assert.match(await page.locator('#invite-text').inputValue(),/\/friends\/#invite=/);
  assert.deepEqual(errors,[]);await context.close();
 }
 // Real SDK sign-in UI with intercepted Auth responses. No email is sent.
 const login=await browser.newContext({viewport:{width:390,height:844}});await fixture(login,{signedIn:false});const page=await login.newPage();await page.goto(base+'/friends/#invite='+'b'.repeat(43));await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();await page.getByLabel('Sign-in code').fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('button',{name:'Accept invite'}).waitFor();assert.equal(new URL(page.url()).hash,'');await page.getByRole('button',{name:'Accept invite'}).click();await page.getByRole('table').waitFor();await login.close();
 await browser.close();console.log(JSON.stringify({passed:true,screenshots:outputs,checks:'mobile/desktop, default totals, week/game filters, name, remove, invite generation, email-code flow, explicit invite accept, no horizontal overflow, no page errors'}));
})().catch(e=>{console.error(e);process.exit(1);});
