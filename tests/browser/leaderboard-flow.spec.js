const {openLeaderboard}=require('../helpers/home-navigation.cjs');
const legacyDay=require('../helpers/legacy-browser-day');
const {test,expect}=require('@playwright/test');
const uid='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
function dailyAccountScores(){const date=legacyDay.day,catalog=require('../../lib/social/catalog');return ['country','pop','nfl','mlb'].map(game=>{const r=catalog.release(game,date);return {id:r.id,game,edition:r.edition,date,points:10,acceptedAt:legacyDay.instant};});}
async function fixture(page,{signedIn=true}={}){await legacyDay.freeze(page);
 const user={id:uid,email:'test@example.invalid',role:'authenticated',aud:'authenticated',email_confirmed_at:new Date().toISOString()};
 const session={access_token:Buffer.from('{}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
 await page.addInitScript(({signedIn,session})=>{if(signedIn)localStorage.setItem('gf-auth-session-v1',JSON.stringify(session));for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');},{signedIn,session});
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:"window.GoFigureSocialConfig={enabled:true,url:'http://127.0.0.1:4173/mock-auth',publishableKey:'public-fixture'};"}));
 await page.route('**/mock-auth/auth/v1/**',r=>r.fulfill({json:r.request().url().includes('/verify')?session:r.request().url().endsWith('/user')?user:{}}));
 await page.route('**/analytics.js',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track(){}};'}));
 const calls=[];let joined=false;
 await page.route('**/api/social?*',r=>{const q=new URL(r.request().url()).searchParams,action=q.get('action'),data=r.request().postDataJSON();calls.push({action,data,game:q.get('game')});let result={};
 if(action==='profile')result={id:uid,name:'Alex',needsName:false};
 if(action==='leaderboard')result={viewer:uid,possible:60,available:4,rows:[{id:other,name:'Sam',rank:1,points:45,played:4},{id:uid,name:'Alex',rank:2,points:32,played:3}]};
 if(action==='world-leaderboard')result={possible:q.get('game')==='nfl'?15:60,available:q.get('game')==='nfl'?1:4,joined,totalPlayers:25,rows:[{name:'Riley',rank:1,points:52,played:4},{name:'Sam',rank:2,points:45,played:4},{name:'Alex',rank:12,points:32,played:3,isYou:true}]};
 if(action==='world-preference'){joined=data.enabled;result={enabled:joined};}
 if(['history','imports','blocks'].includes(action))result=[];if(action==='review')result=null;
 return r.fulfill({json:result});});return calls;
}
for(const width of [390,1280])test(`real home preview records visibility without achievement activity at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:760});const calls=await fixture(page);await page.route('**/analytics.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.__previewEvents=[];window.GoFigureAnalytics={track(name,properties){__previewEvents.push({name,properties});}};'}));await page.goto('/');const host=page.locator('#home-leaderboard');await expect(host.locator('table')).toBeAttached();await host.locator('tbody>tr').first().evaluate(el=>el.scrollIntoView({block:'center'}));await expect.poll(()=>page.evaluate(()=>__previewEvents.filter(e=>e.name==='leaderboard_preview_viewed').length)).toBe(1);expect(calls.filter(c=>c.action==='achievement-activity')).toHaveLength(0);
});
test('only deliberate board visits and refreshes record activity, not previews or filters',async({page})=>{
 const calls=await fixture(page);await page.goto('/');await expect(page.locator('#home-leaderboard table')).toBeVisible();
 const activity=()=>calls.filter(c=>c.action==='achievement-activity');expect(activity()).toHaveLength(0);
 await page.locator('#home-leaderboard').getByRole('button',{name:'Filters',exact:true}).click();
 await expect.poll(()=>activity().length).toBe(1);expect(activity()[0].data).toEqual({kind:'leaderboard-check'});
 const board=page.locator('.leaderboard-expanded');await board.getByLabel('Game',{exact:true}).selectOption('nfl');
 await expect(board.getByRole('table')).toContainText('Alex');expect(activity()).toHaveLength(1);
 await board.getByRole('button',{name:'Refresh',exact:true}).click();await expect.poll(()=>activity().length).toBe(2);
 await page.getByRole('button',{name:'Collapse leaderboard',exact:true}).click();
 await page.locator('#home-leaderboard').getByRole('button',{name:'Filters',exact:true}).click();await expect.poll(()=>activity().length).toBe(3);
});
test('first completion is not a score revisit; reopening a saved game and reviewing rounds records only own activity',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});const calls=await fixture(page);await page.goto('/nfl/');await page.waitForFunction(()=>!!window.GoFigureSocialGameReady);await page.evaluate(()=>GoFigureSocialGameReady);
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<5;i++){await page.locator('#give-up').click();await page.locator('#next').click();}
 await expect(page.locator('[data-final-score]')).toHaveText('0');expect(calls.filter(c=>c.action==='achievement-activity')).toHaveLength(0);
 await page.route('**/api/social?action=review*',r=>r.fulfill({json:{points:0,roundPoints:[0,0,0,0,0],transcript:{version:2,rounds:[...Array.from({length:3},()=>({attempts:[],gaveUp:true})),{order:[],gaveUp:true},{guesses:[],gaveUp:true}]}}}));
 await page.reload();await page.waitForFunction(()=>!!window.GoFigureSocialGameReady);await page.evaluate(()=>GoFigureSocialGameReady);
 await expect.poll(()=>calls.filter(c=>c.data?.kind==='score-revisit').length).toBe(1);
 for(let i=0;i<5;i++){
  await page.locator('#review-answers').click();await page.locator('[data-review-answer="'+i+'"]').click();await page.locator('#next').click();
 }
 await expect.poll(()=>calls.filter(c=>c.data?.kind==='answer-review').length).toBe(5);
 expect(calls.filter(c=>c.data?.kind==='answer-review').map(c=>c.data.round)).toEqual([0,1,2,3,4]);
 expect(calls.filter(c=>c.data?.kind==='score-revisit')).toHaveLength(1);
});
for(const width of [320,390,1280])test(`home leaderboard stays compact and opens in place at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});await fixture(page);await page.goto('/');
 const preview=page.locator('#home-leaderboard');await expect(preview.getByRole('table')).toContainText('Alex');
 await expect(page.locator('#daily-games .game-tile')).toHaveCount(4);const tile=await page.locator('#daily-games .game-tile').first().boundingBox();expect(tile.height).toBeLessThanOrEqual(130);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await preview.getByRole('button',{name:'Global',exact:true}).click();await expect(preview.getByRole('table')).toContainText('Riley');await expect(preview).toContainText('32/60');await expect(preview.locator('tr.is-you')).toHaveCount(1);
 await preview.getByRole('button',{name:'Filters',exact:true}).click();const dialog=page.getByRole('region',{name:'Expanded leaderboard'});await expect(dialog).toBeVisible();const sheet=page.locator('.leaderboard-expanded');await expect(sheet.getByRole('table')).toContainText('Riley');await expect(sheet.locator('#leaderboard-game option[value=country]')).toHaveText('World');await expect(sheet.locator('[data-scope=world]')).toHaveText('Global');
 await sheet.getByLabel('Game',{exact:true}).selectOption('nfl');await expect(sheet.getByRole('table')).toContainText('/15');
 await expect(sheet.getByRole('button',{name:'Join Global leaderboard',exact:true})).toBeVisible();await expect(sheet.locator('.world-join')).toContainText('Your display name and scores will be public.');
 await sheet.getByRole('button',{name:'Join Global leaderboard',exact:true}).click();await expect(sheet.getByRole('button',{name:'Leave Global leaderboard'})).toBeVisible();await sheet.getByRole('button',{name:'Leave Global leaderboard'}).click();await expect(sheet.getByRole('button',{name:'Join Global leaderboard',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Collapse leaderboard',exact:true}).click();await expect(dialog).not.toBeVisible();await expect(preview.getByRole('button',{name:'Filters',exact:true})).toBeFocused();expect(new URL(page.url()).pathname).toBe('/');
});
test('guest can view World without signing in and sign in within the overlay for Friends',async({page})=>{
 const calls=await fixture(page,{signedIn:false});await page.goto('/');const preview=page.locator('#home-leaderboard');await expect(preview.getByRole('button',{name:'Compare with friends'})).toBeVisible();
 await preview.getByRole('button',{name:'Global',exact:true}).click();await expect(preview.getByRole('table')).toContainText('Riley');expect(calls.some(c=>c.action==='profile')).toBe(false);
 await preview.getByRole('button',{name:'Friends',exact:true}).click();await preview.getByRole('button',{name:'Compare with friends'}).click();const sheet=page.locator('.leaderboard-expanded');
 await sheet.getByLabel('Email',{exact:true}).fill('test@example.invalid');await sheet.getByRole('button',{name:'Send a code'}).click();await sheet.getByLabel('Sign-in code').fill('123456');await sheet.getByRole('button',{name:'Sign in',exact:true}).click();await expect(sheet.getByRole('table')).toContainText('Alex');await page.getByRole('button',{name:'Collapse leaderboard'}).click();await expect(page.locator('#home-leaderboard').getByRole('table')).toContainText('Alex');
});
test('header opens leaderboard over an active puzzle and Escape restores it',async({page})=>{
 await fixture(page);await page.goto('/nfl/');const link=page.getByRole('link',{name:'Leaderboard',exact:true});await expect(link).toBeVisible();await link.click();await expect(page.getByRole('region',{name:'Expanded leaderboard',exact:true})).toBeVisible();await page.getByRole('button',{name:'Collapse leaderboard'}).focus();await page.keyboard.press('Escape');await expect(page.getByRole('region',{name:'Expanded leaderboard',exact:true})).not.toBeVisible();expect(new URL(page.url()).pathname).toBe('/nfl/');await expect(link).toBeFocused();
});
test('finished scorecard loads other account scores before offering more games',async({page})=>{
 await fixture(page);await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/social?*',async(r)=>{const q=new URL(r.request().url()).searchParams;if(q.get('action')!=='history')return r.fallback();const rows=dailyAccountScores();return r.fulfill({json:rows});});
 await page.goto('/nfl/');await page.getByRole('button',{name:'Start puzzle',exact:true}).click();for(let i=0;i<5;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:i===4?'See score':'Next round',exact:true}).click();}
 await expect(page.getByRole('button',{name:'Share all scores',exact:true})).toBeVisible();await expect(page.locator('#other-games')).not.toBeVisible();await expect(page.locator('[data-day-points]')).toHaveText('40 / 60');await page.getByRole('link',{name:'Go Figure home',exact:true}).click();await expect(page.locator('#daily-points')).toHaveText('40 / 60');await expect(page.locator('#daily-games .is-played')).toHaveCount(4);
});

for(const width of [320,390,1280])test(`completed home Review buttons fit at ${width}px`,async({page})=>{await page.setViewportSize({width,height:844});await fixture(page);await page.route('**/api/social?*',async r=>{if(new URL(r.request().url()).searchParams.get('action')!=='history')return r.fallback();const rows=dailyAccountScores();return r.fulfill({json:rows});});await page.goto('/');await expect(page.locator('#daily-games .is-played')).toHaveCount(4);for(const button of await page.locator('#daily-games .game-action').all()){await expect(button).toContainText('Review');expect(await button.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);}expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(width===390)await page.screenshot({path:'/tmp/gf-home-review-fixed-390.png',fullPage:true});});

for(const width of [320,390])test(`expanded board gives player rows room at ${width}px`,async({page})=>{await page.setViewportSize({width,height:640});await fixture(page);await page.goto('/');await openLeaderboard(page);const sheet=page.locator('.leaderboard-expanded');await expect(sheet.getByRole('table')).toContainText('Sam');await expect(sheet.getByLabel('Game',{exact:true})).toHaveValue('all');await expect(sheet.getByLabel('When',{exact:true})).toHaveValue('today');expect(await sheet.getByRole('table').evaluate(table=>table.getBoundingClientRect().top-table.closest('.friends-shell').getBoundingClientRect().top)).toBeLessThan(190);expect(await sheet.locator('.friends-inline-body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);await expect(sheet.getByRole('button',{name:'Remove / block'})).toHaveCount(0);await sheet.getByRole('button',{name:'Account',exact:true}).click();await expect(sheet.getByRole('button',{name:'Manage Sam',exact:true})).toBeVisible();await sheet.getByRole('button',{name:'Close account',exact:true}).click();await expect(sheet.locator('#account-dialog')).not.toBeVisible();if(width===390)await page.screenshot({path:'/tmp/gf-clean-leaderboard-390.png'});});

test('home game entry stays available while account history is pending',async({page})=>{
 await fixture(page);let release;const waiting=new Promise(resolve=>release=resolve);await page.route('**/api/social?*',async route=>{if(new URL(route.request().url()).searchParams.get('action')!=='history')return route.fallback();await waiting;return route.fulfill({json:dailyAccountScores()});});
 await page.goto('/');await expect(page.getByRole('link',{name:'Open World',exact:true})).toBeVisible();await expect(page.locator('#daily-total')).toBeHidden();await expect(page.locator('#daily-games')).toContainText('Checking scores');
 release();await expect(page.getByRole('link',{name:'Review World',exact:true})).toBeVisible();await expect(page.locator('#daily-points')).toHaveText('40 / 60');
});

test('scope and filters survive inline expansion, collapse, reload and game navigation',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:700});await page.goto('/');const preview=page.locator('#home-leaderboard');await preview.getByRole('button',{name:'Global',exact:true}).click();await expect(preview.getByRole('table')).toContainText('Riley');await page.reload();await expect(preview.getByRole('button',{name:'Global',exact:true})).toHaveAttribute('aria-pressed','true');
 await openLeaderboard(page);const expanded=page.locator('.leaderboard-expanded');await expect(expanded.locator('[data-scope=world]')).toHaveAttribute('aria-pressed','true');await expect(expanded.getByRole('table')).toContainText('Riley');await expect(page.locator('.leaderboard-dialog,iframe')).toHaveCount(0);
 await expanded.getByRole('button',{name:'Friends',exact:true}).click();await expanded.getByLabel('Game',{exact:true}).selectOption('nfl');await expanded.getByLabel('When',{exact:true}).selectOption('week');await expect(expanded.getByRole('table')).toContainText('Sam');await page.getByRole('button',{name:'Collapse leaderboard'}).click();await expect(preview.locator('.leaderboard-context')).toHaveText('NFL · Last 7 days');
 await page.reload();await expect(preview.locator('.leaderboard-context')).toHaveText('NFL · Last 7 days');await preview.getByRole('button',{name:'Filters',exact:true}).click();await expect(expanded.getByLabel('Game',{exact:true})).toHaveValue('nfl');await expect(expanded.getByLabel('When',{exact:true})).toHaveValue('week');await expanded.getByRole('button',{name:'Global',exact:true}).click();await page.getByRole('button',{name:'Collapse leaderboard'}).click();
 await page.goto('/nfl/');await openLeaderboard(page);await expect(expanded.locator('[data-scope=world]')).toHaveAttribute('aria-pressed','true');await expect(expanded.getByLabel('Game',{exact:true})).toHaveValue('nfl');await page.getByRole('button',{name:'Collapse leaderboard'}).click();await expect(page.getByRole('button',{name:'Start puzzle',exact:true})).toBeVisible();
});

test('standalone leaderboard uses the same saved selection',async({page})=>{
 await fixture(page);await page.goto('/friends/');await page.getByRole('button',{name:'Global',exact:true}).click();await expect(page.getByRole('table')).toContainText('Riley');await page.reload();await expect(page.locator('[data-scope=world]')).toHaveAttribute('aria-pressed','true');await page.goto('/');await expect(page.locator('#home-leaderboard [data-scope=world]')).toHaveAttribute('aria-pressed','true');
});

async function cacheAccountHistory(page,rows,owner=uid){await page.addInitScript(({rows,owner})=>{const records=Object.fromEntries(rows.map(r=>[r.id,{game:r.game,edition:r.edition,score:r.points,date:r.date,completedAt:r.acceptedAt,release:r.id}]));localStorage.setItem('gf-account:'+owner+':go-figure-history-v1',JSON.stringify({version:1,records}));},{rows,owner});}
test('cached account completions and total appear before slow history sync, including reload',async({page})=>{
 await fixture(page);const rows=dailyAccountScores();rows[0].points=0;await cacheAccountHistory(page,rows);let release;const gate=new Promise(resolve=>release=resolve);
 await page.route('**/api/social?*',async r=>{if(new URL(r.request().url()).searchParams.get('action')!=='history')return r.fallback();await gate;await r.fulfill({json:rows}).catch(()=>{});});
 await page.goto('/');await expect(page.locator('#daily-games .is-played')).toHaveCount(4);await expect(page.getByRole('link',{name:'Review World',exact:true})).toBeVisible();await expect(page.locator('#daily-points')).toHaveText('30 / 60');await expect(page.locator('#share-day')).toBeEnabled();await expect(page.locator('#daily-games')).not.toContainText('Checking scores');
 await page.reload();await expect(page.locator('#daily-games .is-played')).toHaveCount(4);await expect(page.locator('#daily-points')).toHaveText('30 / 60');release();await expect(page.locator('#daily-points')).toHaveText('30 / 60');
});
test('cached completion survives a failed sync without being relabeled as unplayed',async({page})=>{
 await fixture(page);await cacheAccountHistory(page,dailyAccountScores());await page.route('**/api/social?*',r=>new URL(r.request().url()).searchParams.get('action')==='history'?r.fulfill({status:503,json:{error:'Offline'}}):r.fallback());await page.goto('/');await expect(page.locator('#daily-share-status')).toContainText('Showing saved progress');await expect(page.locator('#daily-games .is-played')).toHaveCount(4);await expect(page.locator('#daily-points')).toHaveText('40 / 60');await expect(page.locator('#share-day')).toBeEnabled();
});
test('fresh verified results update home before optional imports finish',async({page})=>{
 await fixture(page);let release;const gate=new Promise(resolve=>release=resolve),rows=dailyAccountScores();await page.route('**/api/social?*',async r=>{const action=new URL(r.request().url()).searchParams.get('action');if(action==='history')return r.fulfill({json:rows});if(action!=='imports')return r.fallback();await gate;return r.fulfill({json:[]});});await page.goto('/');await expect(page.locator('#daily-games .is-played')).toHaveCount(4);await expect(page.locator('#daily-points')).toHaveText('40 / 60');release();
});
test('other account and old-release caches never mark the current daily as completed',async({page})=>{
 await fixture(page);const rows=dailyAccountScores();await cacheAccountHistory(page,rows,other);await cacheAccountHistory(page,rows.map(r=>({...r,edition:r.edition+'-wrong'})));let release;const gate=new Promise(resolve=>release=resolve);await page.route('**/api/social?*',async r=>{if(new URL(r.request().url()).searchParams.get('action')!=='history')return r.fallback();await gate;return r.fulfill({json:[]});});await page.goto('/');await expect(page.getByRole('link',{name:'Open World',exact:true})).toBeVisible();await expect(page.locator('#daily-games .is-played')).toHaveCount(0);await expect(page.locator('#daily-total')).toBeHidden();release();await expect(page.getByRole('link',{name:'Play World',exact:true})).toBeVisible();
});
test('mixed cached and unknown progress shows Review for known games and Open for unknown games',async({page})=>{
 await fixture(page);await cacheAccountHistory(page,dailyAccountScores().slice(0,1));let release;const gate=new Promise(resolve=>release=resolve);await page.route('**/api/social?*',async r=>{if(new URL(r.request().url()).searchParams.get('action')!=='history')return r.fallback();await gate;return r.fulfill({json:dailyAccountScores()});});await page.goto('/');await expect(page.getByRole('link',{name:'Review World',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Open NFL',exact:true})).toBeVisible();await expect(page.locator('#daily-total')).toBeHidden();release();await expect(page.locator('#daily-points')).toHaveText('40 / 60');
});
for(const inline of [false,true])for(const scope of ['friends','world'])test(`leaderboard refresh keeps position and focus: ${inline?'inline':'page'} ${scope}`,async({page})=>{await page.setViewportSize({width:390,height:760});await fixture(page);await page.addInitScript(scope=>localStorage.setItem('gofigure-leaderboard-view-v1',JSON.stringify({scope,game:'all',period:'today'})),scope);await page.goto(inline?'/':'/friends/');if(inline)await openLeaderboard(page);const host=inline?page.locator('.leaderboard-expanded'):page.locator('main');await expect(host.getByRole('table')).toBeVisible();let release;const gate=new Promise(resolve=>release=resolve);await page.route('**/api/social?*',async r=>{const action=new URL(r.request().url()).searchParams.get('action');if(action!== (scope==='world'?'world-leaderboard':'leaderboard'))return r.fallback();await gate;return r.fallback();});const select=host.getByLabel('Game',{exact:true});await select.focus();const top=await select.evaluate(el=>el.getBoundingClientRect().top);await select.selectOption('nfl');await expect(host.locator('#friends-content')).toHaveAttribute('aria-busy','true');expect(await select.evaluate(el=>el.getBoundingClientRect().top)).toBeCloseTo(top,0);release();await expect(host.locator('#friends-content')).not.toHaveAttribute('aria-busy','true');await expect(select).toBeFocused();await expect(select).toHaveValue('nfl');});
test('opening the leaderboard aligns its loaded content without overriding later user scrolling',async({page})=>{await page.setViewportSize({width:390,height:760});await fixture(page);await page.goto('/');await expect(page.locator('#home-leaderboard table')).toBeVisible();let release;const gate=new Promise(resolve=>release=resolve);await page.route('**/api/social?*',async r=>{if(new URL(r.request().url()).searchParams.get('action')!=='leaderboard')return r.fallback();await gate;return r.fallback();});await openLeaderboard(page);await page.mouse.wheel(0,-400);await page.waitForTimeout(150);const scroll=await page.evaluate(()=>scrollY);release();await expect(page.locator('.leaderboard-expanded table')).toBeVisible();expect(await page.evaluate(()=>scrollY)).toBeCloseTo(scroll,0);});

for(const width of [320,390,430,1280])for(const scope of ['friends','world'])test(`player toolbar stays in flow: ${scope} at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:760});await fixture(page);const playerId='7a000000-0000-4000-8000-000000000001';await page.route('**/api/social?*',r=>{const a=new URL(r.request().url()).searchParams.get('action');if(a==='friend-inbox')return r.fulfill({json:{incoming:Array.from({length:12},(_,i)=>({id:'7b000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),playerId,name:'Alexandria Montgomery-Smith'})),outgoing:[]}});if(a==='player-settings')return r.fulfill({json:{playerId,sharing:false,email:true}});if(a==='player-profile')return r.fulfill({json:{playerId,name:'Alexandria Montgomery-Smith',relationship:'none',sharing:false,achievements:[],experience:{xp:12500,level:126}}});return r.fallback();});
 await page.goto('/');await page.locator('#home-leaderboard [data-scope="'+scope+'"]').click();await openLeaderboard(page);const sheet=page.locator('.leaderboard-expanded');await expect(sheet.getByRole('table')).toBeVisible();const nav=sheet.locator('.player-tools');await expect(nav.locator('[data-player-account]')).toBeVisible();await expect(nav.locator('.player-request-count')).toHaveText('9+');const boxes=await nav.locator('button').evaluateAll(list=>list.map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};}));for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];expect(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top).toBe(true);}expect(await sheet.locator('.friends-inline-body').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 if(width===390)await page.screenshot({path:`outputs/player-network/polish-${scope}-390.png`});await nav.getByRole('button',{name:'Account',exact:true}).click();await expect(sheet.locator('#account-dialog')).toBeVisible();if(width===390&&scope==='world')await page.screenshot({path:'outputs/player-network/polish-account-390.png'});await sheet.getByRole('button',{name:'Close account',exact:true}).click();await nav.getByRole('button',{name:'Friend requests, 12 pending',exact:true}).click();const inbox=page.getByRole('dialog',{name:'Friend requests',exact:true});await expect(inbox.getByRole('button',{name:'Alexandria Montgomery-Smith',exact:true}).first()).toBeVisible();expect(await inbox.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);if(width===320&&scope==='world')await page.screenshot({path:'outputs/player-network/polish-long-requests-320.png'});
});

test('History and Nature filters persist between the full page and inline leaderboard',async({page})=>{
 const calls=await fixture(page);
 await page.goto('/friends/?scope=world&game=history');
 await expect(page.locator('#leaderboard-game')).toHaveValue('history');
 await expect.poll(()=>calls.some(c=>c.action==='world-leaderboard'&&c.game==='history')).toBe(true);
 await page.goto('/');await expect(page.locator('#home-leaderboard table')).toBeVisible();
 await page.locator('#home-leaderboard').getByRole('button',{name:'Filters',exact:true}).click();
 const board=page.locator('.leaderboard-expanded');await expect(board.locator('#leaderboard-game')).toHaveValue('history');
 await board.locator('#leaderboard-game').selectOption('nature');
 await expect.poll(()=>calls.some(c=>c.action==='world-leaderboard'&&c.game==='nature')).toBe(true);
 await page.goto('/friends/');await expect(page.locator('#leaderboard-game')).toHaveValue('nature');
 await expect(page.locator('.friends-board caption')).toHaveText('Nature & Science · Today · Sun, Dec 13');
});

test('one verified game makes the total available even if old imports stall and fail',async({page})=>{
 await fixture(page);
 let release;
 const gate=new Promise(resolve=>release=resolve);
 const rows=dailyAccountScores().slice(0,1);
 await page.route('**/api/social?*',async r=>{
  const action=new URL(r.request().url()).searchParams.get('action');
  if(action==='history')return r.fulfill({json:rows});
  if(action!=='imports')return r.fallback();
  await gate;
  return r.fulfill({status:503,json:{error:'Offline'}});
 });
 await page.goto('/');
 await expect(page.locator('#daily-points')).toHaveText('10 / 60');
 await expect(page.locator('#share-day')).toBeEnabled();
 const failed=page.waitForResponse(r=>r.url().includes('action=imports')&&r.status()===503);
 release();
 await failed;
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await expect(page.locator('#daily-points')).toHaveText('10 / 60');
 await expect(page.locator('#daily-share-status')).not.toContainText('Couldn’t sync');
 await expect(page.getByRole('link',{name:'Play NFL',exact:true})).toBeVisible();
});

for(const scope of ['friends','world'])test('expanded '+scope+' loads scores alongside the profile and waits for verification',async({page})=>{
 const calls=await fixture(page);
 await page.addInitScript(scope=>localStorage.setItem('gofigure-leaderboard-view-v1',JSON.stringify({scope,game:'all',period:'today'})),scope);
 await page.goto('/');
 const preview=page.locator('#home-leaderboard');
 await expect(preview.getByRole('table')).toBeVisible();
 let release;
 const gate=new Promise(resolve=>release=resolve);
 await page.route('**/api/social?*',async r=>{
  if(new URL(r.request().url()).searchParams.get('action')==='profile')await gate;
  return r.fallback();
 });
 const action=scope==='world'?'world-leaderboard':'leaderboard';
 const reads=()=>calls.filter(c=>c.action===action).length;
 const before=reads();
 await preview.locator('[data-open-board]').click();
 const panel=page.locator('.leaderboard-expanded');
 await expect.poll(reads).toBe(before+1);
 await expect(panel.locator('.friends-board')).toHaveCount(0);
 release();
 await expect(panel.getByRole('table')).toContainText(scope==='world'?'Riley':'Sam');
 expect(reads()).toBe(before+1);
});

test('a delayed profile requiring a name cannot expose the prefetched leaderboard',async({page})=>{
 await fixture(page);await page.goto('/');
 await expect(page.locator('#home-leaderboard table')).toBeVisible();
 await page.route('**/api/social?*',r=>new URL(r.request().url()).searchParams.get('action')==='profile'
  ?r.fulfill({json:{id:uid,needsName:true,name:''}}):r.fallback());
 await page.locator('#home-leaderboard [data-open-board]').click();
 const panel=page.locator('.leaderboard-expanded');
 await expect(panel.locator('#new-name')).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('gf-avatar-changed')));
 await expect(panel.locator('#new-name')).toBeVisible();
 await expect(panel.locator('.friends-board')).toHaveCount(0);
});

test('discard expanded scores prefetched before Pacific midnight',async({page})=>{
 await fixture(page);
 await page.goto('/');
 await expect(page.locator('#home-leaderboard table')).toBeVisible();
 let release,reads=0;
 const gate=new Promise(resolve=>release=resolve);
 await page.route('**/api/social?*',async r=>{
  const action=new URL(r.request().url()).searchParams.get('action');
  if(action!=='leaderboard')return r.fallback();
  if(++reads===1){
   await gate;
   return r.fulfill({json:{viewer:uid,rows:[{id:uid,name:'Stale row',played:4,points:42}],possible:60}});
  }
  return r.fallback();
 });
 await page.locator('#home-leaderboard [data-open-board]').click();
 await expect.poll(()=>reads).toBe(1);
 await page.evaluate(()=>{window.GoFigureGames.pacificDate=()=>'2027-01-02';});
 release();
 const table=page.locator('.leaderboard-expanded').getByRole('table');
 await expect(table).toContainText('Alex');
 await expect(table).not.toContainText('Stale row');
 expect(reads).toBe(2);
});
