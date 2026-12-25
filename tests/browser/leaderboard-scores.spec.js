const {test,expect}=require('@playwright/test');
const DAY='2026-12-14',uid='70000000-0000-4000-8000-000000000001',pid='71000000-0000-4000-8000-000000000001';
const detail=(game,points)=>({game,points,played:1,possible:15});
const rows=[{id:'a',playerId:'71000000-0000-4000-8000-000000000002',name:'Andrew',points:55,played:4,rank:1,experience:{xp:849,level:9},games:[detail('country',12),detail('pop',14),detail('nature',14),detail('nfl',15)]},{id:uid,playerId:pid,name:'Connor',points:54,played:4,rank:2,isYou:true,experience:{xp:1214,level:13},games:[detail('country',15),detail('history',13),detail('nfl',12),detail('mlb',14)]},{id:'c',playerId:'71000000-0000-4000-8000-000000000003',name:'Alex',points:49,played:4,rank:3,experience:{xp:299,level:3},games:[detail('country',10),detail('pop',13),detail('nfl',14),detail('mlb',12)]}];
async function fixture(page,{guest=false,scope='world',width=390,currentDay=DAY}={}){
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({day,uid,scope,guest})=>{const Real=Date,instant=day+'T20:00:00Z';window.Date=class extends Real{constructor(...a){super(...(a.length?a:[instant]));}static now(){return new Real(instant).getTime();}};localStorage.setItem('gofigure-four-format-note-v1','new');localStorage.setItem('gofigure-how-to-play-seen-v1','seen');localStorage.setItem('gofigure-leaderboard-view-v1',JSON.stringify({scope,game:'all',period:'today'}));localStorage.setItem('gofigure-daily-four-v1:'+day,JSON.stringify({date:day,games:['country','pop','nfl','mlb'],locked:true}));if(!guest){const user={id:uid,email:'fixture@example.invalid',role:'authenticated',aud:'authenticated',email_confirmed_at:instant};localStorage.setItem('gf-auth-session-v1',JSON.stringify({access_token:btoa('{}')+'.'+btoa(JSON.stringify({sub:uid,exp:9999999999}))+'.fixture',refresh_token:'fixture',expires_at:9999999999,expires_in:3600,token_type:'bearer',user}));}},{day:currentDay,uid,scope,guest});
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:"window.GoFigureSocialConfig={enabled:true,url:location.origin+'/mock-auth',publishableKey:'fixture'};"}));await page.route('**/mock-auth/auth/v1/**',r=>r.fulfill({json:{id:uid,email_confirmed_at:DAY+'T20:00:00Z'}}));await page.route('**/analytics.js',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track(){}};'}));
 await page.route('**/api/social?*',r=>{const q=new URL(r.request().url()).searchParams,action=q.get('action'),game=q.get('game')||'all',week=q.get('period')==='week';let result={};if(['leaderboard','world-leaderboard'].includes(action)){const current=game==='all'?rows:rows.filter(row=>row.games.some(g=>g.game===game)).map(row=>{const g=row.games.find(g=>g.game===game);return {...row,points:g.points,played:1,games:[g]};});result={scope:action==='world-leaderboard'?'world':'friends',viewer:uid,start:week?'2026-12-08':DAY,end:DAY,possible:game==='all'?(week?420:60):15,available:game==='all'?(week?28:4):1,totalPlayers:current.length,joined:true,rows:current};}else if(action==='daily-selection')result={date:DAY,games:['country','pop','nfl','mlb'],locked:true};else if(action==='profile')result={id:uid,name:'Connor',needsName:false};else if(['history','imports','blocks','achievement-notices'].includes(action))result=[];else if(action==='friend-inbox')result={incoming:[],outgoing:[]};else if(action==='player-settings')result={playerId:pid,sharing:true,email:false};else if(action==='player-profile')result={playerId:pid,name:'Connor',relationship:'self',sharing:true,experience:{xp:1214,level:13},achievements:[]};return r.fulfill({json:result});});
}
for(const width of [320,390,1280])test(`Global score caret expands inline and compares different choices at ${width}px`,async({page})=>{
 await fixture(page,{guest:true,width});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');const host=page.locator('#home-leaderboard'),andrew=host.getByRole('button',{name:'Game scores for Andrew'});await expect(andrew).toHaveAttribute('aria-expanded','false');await andrew.click();await expect(andrew).toHaveAttribute('aria-expanded','true');const a=host.getByRole('list',{name:'Games counted for Andrew'});await expect(a).toHaveCount(1);await expect(a.locator('li')).toHaveCount(4);await expect(a.locator('.leaderboard-game-icon')).toHaveText(['🌍','🎬','🌿','🏈']);await expect(a.locator('.leaderboard-game-icon').first()).toHaveAttribute('aria-hidden','true');await expect(a).toContainText('Nature & Science');await expect(a).toContainText('12/15');await expect(a).not.toContainText('History');await host.getByRole('button',{name:'Game scores for Connor'}).click();await expect(host.getByRole('list',{name:'Games counted for Connor'})).toContainText('History');await expect(page.locator('dialog[open]')).toHaveCount(0);expect(new URL(page.url()).pathname).toBe('/');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await host.screenshot({path:`outputs/leaderboard-score-details/home-${width}.png`});await andrew.click();await expect(a).toBeHidden();expect(errors).toEqual([]);
});
test('expanded board reuses the compact disclosures and preserves them on collapse',async({page})=>{
 await fixture(page);await page.goto('/');const preview=page.locator('#home-leaderboard');await preview.getByRole('button',{name:'Game scores for Andrew'}).click();await preview.getByRole('button',{name:'Filters',exact:true}).click();const full=page.locator('.leaderboard-expanded');await expect(full.getByRole('button',{name:'Game scores for Andrew'})).toHaveAttribute('aria-expanded','true');await full.getByRole('button',{name:'Game scores for Connor'}).click();await expect(full.getByRole('list',{name:'Games counted for Connor'})).toContainText('MLB');await full.screenshot({path:'outputs/leaderboard-score-details/expanded-390.png'});await full.getByRole('button',{name:'Collapse leaderboard'}).click();await expect(preview.getByRole('button',{name:'Game scores for Connor'})).toHaveAttribute('aria-expanded','true');await expect(preview.getByRole('list',{name:'Games counted for Connor'})).toBeVisible();
});
test('Friends disclosures work with keyboard, survive refresh, and clear from a single-game filter',async({page})=>{
 await fixture(page,{scope:'friends'});await page.goto('/friends/');const a=page.getByRole('button',{name:'Game scores for Andrew'});await a.focus();await page.keyboard.press('Enter');await expect(a).toHaveAttribute('aria-expanded','true');await page.getByRole('button',{name:'Refresh',exact:true}).click();await expect(page.getByRole('list',{name:'Games counted for Andrew'})).toBeVisible();await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeFocused();await page.getByLabel('Game',{exact:true}).selectOption('nfl');await expect(page.locator('[data-score-key]')).toHaveCount(0);await page.getByLabel('Game',{exact:true}).selectOption('all');await expect(page.getByRole('list',{name:'Games counted for Andrew'})).toBeVisible();await page.getByLabel('When',{exact:true}).selectOption('week');await expect(page.getByRole('button',{name:'Game scores for Andrew'})).toHaveAttribute('aria-expanded','false');await page.getByRole('button',{name:'Game scores for Andrew'}).click();await expect(page.getByRole('list',{name:'Games counted for Andrew'})).toBeVisible();await page.screenshot({path:'outputs/leaderboard-score-details/friends-week-390.png',fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('maximum seven-day totals and long category names fit on a narrow phone',async({page})=>{
 await fixture(page,{scope:'friends',width:320});const weekly=rows.map((r,i)=>({...r,points:420-i*7,played:28,games:r.games.map((g,j)=>({...g,played:7,possible:105,points:105-i*(j===0?7:0)}))}));await page.route('**/api/social?action=leaderboard*',r=>r.fulfill({json:{viewer:uid,start:'2026-12-08',end:DAY,available:28,possible:420,rows:weekly}}));await page.goto('/friends/');await page.getByRole('button',{name:'Game scores for Andrew'}).click();await expect(page.getByRole('list',{name:'Games counted for Andrew'})).toContainText('Nature & Science');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);for(const button of await page.locator('[data-score-key]').all())expect(await button.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);await page.screenshot({path:'outputs/leaderboard-score-details/week-maximum-320.png',fullPage:true});
});

test('History has the same short label on home, filters, its landing and score shares',async({page})=>{
 await fixture(page);await page.goto('/');await expect(page.locator('[data-game="history"]')).toContainText('History');await expect(page.locator('body')).not.toContainText('World History');await page.goto('/history/');await expect(page.locator('.football-brand')).toHaveText('History');await expect(page).toHaveTitle('Go Figure History — Daily Trivia Game');const registry=await page.evaluate(()=>GoFigureGames.definitions.find(g=>g.id==='history'));expect(registry.name).toBe('History');expect(registry.href).toBe('/history/');expect(registry.shareIcon).toBe('🏛️');await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content','Go Figure: History');await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content',/history-name-2/);await page.screenshot({path:'outputs/leaderboard-score-details/history-landing-390.png',fullPage:true});
 await page.goto('/friends/');await expect(page.locator('#leaderboard-game option[value=history]')).toHaveText('History');
});

for(const width of [320,375,390,1280])test('guest Global rank icons follow the displayed day at '+width+'px',async({page})=>{
 await fixture(page,{guest:true,width,currentDay:'2026-12-26'});
 await page.route('**/api/social?*',r=>{
  const q=new URL(r.request().url()).searchParams;
  if(q.get('action')!=='world-leaderboard')return r.fallback();
  const day=({'2':'2026-12-24',yesterday:'2026-12-25'})[q.get('day')]||'2026-12-26';
  return r.fulfill({json:{scope:'world',start:day,end:day,possible:60,available:4,totalPlayers:3,rows}});
 });
 await page.goto('/');
 const home=page.locator('#home-leaderboard');
 async function check(host){
  for(const [i,name] of ['Santa','Elf','Sleigh'].entries()){
   const badge=host.getByRole('img',{name:'Rank '+(i+1)+', '+name,exact:true});
   await expect(badge).toBeVisible();
   await expect(badge.locator('.leaderboard-podium-number')).toHaveText(String(i+1));
   expect(await badge.evaluate(el=>el.getBoundingClientRect().right<=el.closest('td').getBoundingClientRect().right+1)).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await expect(home.getByRole('table')).toBeVisible();
 await expect(home.locator('.leaderboard-podium-rank')).toHaveCount(0);
 await home.getByRole('button',{name:'Previous day',exact:true}).click();
 await check(home);
 await home.getByRole('button',{name:'Previous day',exact:true}).click();
 await expect(home.getByRole('img',{name:'Gold medal'})).toBeVisible();
 await home.getByRole('button',{name:'Next day',exact:true}).click();
 await check(home);
 await home.getByRole('button',{name:'Filters',exact:true}).click();
 await check(page.locator('.leaderboard-expanded'));
});
