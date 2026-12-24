const {test,expect}=require('@playwright/test');
test.skip(({baseURL})=>!String(baseURL).endsWith(':8771'),'Use the isolated avatar-store browser config.');
const owner='70000000-0000-4000-8000-000000000001',day='2026-12-22';
async function fixture(page,{width=390,catalogVersion=1,backend={shown:false,visited:false},busy=false,signedIn=true,enabled=true}={}){
 const calls=[];await page.setViewportSize({width,height:844});await page.route('https://**/*',r=>r.abort());
 await page.addInitScript(({day})=>{const D=Date;window.Date=class extends D{constructor(...args){super(...args.length?args:[day+'T20:00:00Z']);}static now(){return D.parse(day+'T20:00:00Z');}};localStorage.setItem('gofigure-four-format-note-v1','done');}, {day});
 await page.exposeFunction('__storeNoticeAPI',async(action,options={})=>{calls.push({action,method:options.method||'GET'});
  if(action==='avatar-store-notice'){
   if(backend.fail){backend.fail=false;throw Error('offline');}const eligible=!backend.shown&&!backend.visited;
   if(options.method==='POST'&&eligible)backend.shown=true;
   return {eligible,claimed:options.method==='POST'&&eligible,shown:backend.shown,visited:backend.visited};
  }
  if(action==='avatar-store-visit'){backend.visited=true;return {visited:true};}
  if(action==='avatar-store')return {catalogVersion,purchasesEnabled:true,wallet:{earned:1080,spent:0,available:1080,level:11},name:'Connor',avatar:{kind:'initials'},avatarVersion:0,owned:[],singles:[],lastReceipt:null,offers:['common','rare','legendary'].map((pack,i)=>({pack,cost:[80,200,500][i],count:3,slots:['Common','Common','Wildcard'],complete:false}))};
  if(action==='daily-selection')return {date:day,games:['country','pop','nfl','mlb'],locked:true};
  if(action==='profile')return {id:owner,name:'Connor',needsName:false};if(action==='friend-inbox')return {incoming:[],outgoing:[]};if(action==='player-settings')return {playerId:owner,sharing:true,email:true};
  if(action==='player-profile')return {playerId:owner,name:'Connor',relationship:'self',sharing:true,achievements:[],experience:{xp:1080,level:11},avatar:{kind:'initials'}};
  if(action==='achievements')return {unseen:[]};if(action==='leaderboard')return {rows:[],viewer:owner,available:6,possible:60};return [];
 });
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:`window.GoFigureSocialConfig={enabled:true,demo:true,avatarStoreEnabled:${enabled}};`}));
 await page.route('**/social.js*',r=>r.fulfill({contentType:'text/javascript',body:`window.__storeSubscribers=[];window.GoFigureSocial={enabled:true,user:${signedIn?JSON.stringify({id:owner}):'null'},ready:Promise.resolve(),results:{},subscribe:fn=>__storeSubscribers.push(fn),syncHistory:async()=>{},recordActivity(){},worldLeaderboard:async()=>({rows:[],available:6,possible:60}),api:(action,options)=>__storeNoticeAPI(action,options)};`}));
 await page.route('**/achievement-notices.js*',r=>r.fulfill({contentType:'text/javascript',body:`window.__awardsBusy=${busy};window.GoFigureAchievementNotices={get busy(){return __awardsBusy;}};`}));
 return {backend,calls,noticeCalls:()=>calls.filter(c=>c.action==='avatar-store-notice')};
}
for(const width of [320,390,1280])test(`store invitation is clear and fits at ${width}px`,async({page})=>{
 const f=await fixture(page,{width});await page.goto('/');const d=page.getByRole('dialog',{name:'Meet the avatar store'});await expect(d).toBeVisible();await expect(d).toContainText('Over 40 new avatars, plus a chance of a shiny!');await expect(d).toContainText('Spend XP earned by playing to open packs.');await expect(d.locator('h2')).toBeFocused();await expect(d.getByRole('link',{name:'Visit store'})).toHaveAttribute('href','/profile/store/');
 expect(await d.evaluate(n=>n.scrollWidth<=n.clientWidth&&n.scrollHeight<=n.clientHeight)).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(f.noticeCalls().map(c=>c.method)).toEqual(['GET','POST']);
 if(width!==320)await page.screenshot({path:'outputs/avatar-store/store-announcement-'+width+'.png'});
 await d.getByRole('button',{name:'Not now'}).click();await expect(d).toHaveCount(0);await page.reload();await expect(page.locator('#daily-games')).toHaveAttribute('aria-busy','false');await page.waitForTimeout(2100);await expect(d).toHaveCount(0);expect(f.noticeCalls()).toHaveLength(2);
});
test('an earlier store visit suppresses the popup, including on a fresh device',async({page})=>{
 const f=await fixture(page,{backend:{shown:false,visited:true}});await page.goto('/');await expect.poll(()=>f.noticeCalls().length).toBe(1);await expect(page.locator('.store-announcement')).toHaveCount(0);expect(f.noticeCalls()[0].method).toBe('GET');
});
test('a dismissed invitation does not repeat on another device',async({page,browser})=>{
 const backend={shown:false,visited:false};await fixture(page,{backend});await page.goto('/');await page.getByRole('dialog',{name:'Meet the avatar store'}).getByRole('button',{name:'Not now'}).click();
 const context=await browser.newContext(),other=await context.newPage(),f=await fixture(other,{backend});await other.goto(new URL(page.url()).origin+'/');await expect.poll(()=>f.noticeCalls().length).toBe(1);await expect(other.locator('.store-announcement')).toHaveCount(0);expect(f.noticeCalls()[0].method).toBe('GET');await context.close();
});
test('Visit store reaches the shop and records an actual page visit',async({page})=>{
 const f=await fixture(page);await page.goto('/');await page.getByRole('dialog',{name:'Meet the avatar store'}).getByRole('link',{name:'Visit store'}).click();await expect(page).toHaveURL(/\/profile\/store\/$/);await expect(page.locator('[data-pack=rare]')).toBeVisible();await expect.poll(()=>f.backend.visited).toBe(true);expect(f.calls.filter(c=>c.action==='avatar-store-visit').map(c=>c.method)).toEqual(['POST']);
});
test('achievements and other dialogs finish first; Escape restores focus',async({page})=>{
 const f=await fixture(page,{busy:true});await page.goto('/');await expect(page.locator('#daily-games')).toHaveAttribute('aria-busy','false');await page.waitForTimeout(2100);expect(f.noticeCalls()).toEqual([]);
 await page.evaluate(()=>{const d=document.createElement('dialog');d.id='other-notice';d.innerHTML='<button>Close other</button>';d.querySelector('button').onclick=()=>{d.close();d.remove();document.querySelector('#share-day')?.focus();};document.body.append(d);d.showModal();window.__awardsBusy=false;});await page.waitForTimeout(2100);expect(f.noticeCalls()).toEqual([]);
 await page.getByRole('button',{name:'Close other'}).click();const d=page.getByRole('dialog',{name:'Meet the avatar store'});await expect(d).toBeVisible();await page.keyboard.press('Escape');await expect(d).toHaveCount(0);expect(f.noticeCalls().filter(c=>c.method==='POST')).toHaveLength(1);
});
for(const options of [{signedIn:false},{enabled:false}])test(`no invitation for unavailable store or guest ${JSON.stringify(options)}`,async({page})=>{
 const f=await fixture(page,options);await page.goto('/');await expect(page.locator('#daily-games')).toHaveAttribute('aria-busy','false');await page.waitForTimeout(2100);await expect(page.locator('.store-announcement')).toHaveCount(0);expect(f.noticeCalls()).toEqual([]);
});
test('a network failure is quiet and retries on reconnect; sign-out closes the popup',async({page})=>{
 const f=await fixture(page,{backend:{shown:false,visited:false,fail:true}});await page.goto('/');await expect.poll(()=>f.noticeCalls().length).toBe(1);await expect(page.locator('.store-announcement')).toHaveCount(0);await expect(page.getByRole('link',{name:'Play World',exact:true})).toBeVisible();await page.evaluate(()=>window.dispatchEvent(new Event('online')));await expect(page.locator('.store-announcement')).toBeVisible();
 await page.evaluate(()=>{GoFigureSocial.user=null;__storeSubscribers.forEach(fn=>fn());});await expect(page.locator('.store-announcement')).toHaveCount(0);
});
test('the invitation waits for the round to end and can appear on a scorecard',async({page})=>{
 const f=await fixture(page,{busy:true});await page.goto('/');await expect(page.locator('#daily-games')).toHaveAttribute('aria-busy','false');
 await page.evaluate(day=>{document.querySelector('#daily-games').remove();const game=document.createElement('main');game.id='game';game.innerHTML='<section class="round"><h2>Guess the metric</h2></section>';document.body.append(game);window.__awardsBusy=false;GoFigureAvatarNotice.consider({date:day,complete:false,checking:false});},day);await page.waitForTimeout(2100);expect(f.noticeCalls()).toEqual([]);
 await page.evaluate(day=>{document.querySelector('#game').innerHTML='<section class="results"><h2>12 / 15</h2></section>';GoFigureAvatarNotice.consider({date:day,complete:false,checking:false});},day);await expect(page.getByRole('dialog',{name:'Meet the avatar store'})).toBeVisible();
});

for(const catalogVersion of [1,2,3,4,5])test('collection during catalog rollout v'+catalogVersion,async({page})=>{
 await fixture(page,{width:375,catalogVersion});
 await page.goto('/profile/store/#collection');
 await expect(page.locator('.store-tile')).toHaveCount([0,62,72,72,103,103][catalogVersion]);
 const additions=require('../../dist/avatars').packPresets.slice(42);
 expect(additions).toHaveLength(41);
 for(const [index,item] of additions.entries()){
  const tile=page.locator('[data-equip="'+item.id+'"]');
  if(catalogVersion===1||(catalogVersion<4&&index>=10))await expect(tile).toHaveCount(0);
  else{
   await expect(tile).toBeDisabled();
   await expect(tile).toHaveAccessibleName(item.name);
   await expect(tile.locator('svg')).toBeVisible();
  }
 }
});
