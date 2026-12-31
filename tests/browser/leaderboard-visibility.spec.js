const {test,expect}=require('@playwright/test');

// Exercise the real shared preview, observer, refreshes and filters. All scores
// and analytics stay in the browser; no production service receives test data.
async function fixture(page,{width=390,guest=false,empty=false,loading=false,failed=false,noObserver=false}={}){
 await page.setViewportSize({width,height:760});
 await page.route('**/__leaderboard-visibility-test/',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><style>
 *{box-sizing:border-box}body{margin:0}main{padding-top:1500px;padding-bottom:1500px}#home-leaderboard{max-width:800px;margin:auto;padding:16px}table{width:100%;border-collapse:collapse}td{height:80px;padding:8px}button{min-height:44px}.is-expanded>[data-board-preview]{display:none}.leaderboard-game-details[hidden]{display:none}
 </style></head><body><main><section id="home-leaderboard"></section></main><script>
 window.__events=[];window.__failure=${failed};window.__loading=${loading};window.__requests=0;
 window.GoFigureAnalytics={track(name,properties){__events.push({name,properties});}};
 ${noObserver?'window.IntersectionObserver=undefined;':''}
 const rows=${empty?'[]':"Array.from({length:8},(_,i)=>({id:String(i),name:'Player '+i,rank:i+1,points:40-i,played:4,isYou:i===0}))"};
 async function scores(){__requests++;if(__loading)await new Promise(resolve=>window.__release=()=>{__loading=false;resolve();});if(__failure)throw Error('fixture');return {possible:60,available:4,totalPlayers:8,rows};}
 window.GoFigureSocial={enabled:true,user:${guest?'null':"{id:'private-fixture-owner'}"},ready:Promise.resolve(),subscribe(){},worldLeaderboard:scores,api:scores};
 </script><script src="/leaderboard-state.js"></script><script src="/leaderboard-scores.js"></script><script src="/leaderboard-ui.js"></script></body></html>`}));
 await page.goto('/__leaderboard-visibility-test/');
 return page.locator('#home-leaderboard');
}
const impressions=page=>page.evaluate(()=>__events.filter(e=>e.name==='leaderboard_preview_viewed'));
async function seeRow(host){await host.locator('tbody>tr').first().evaluate(el=>el.scrollIntoView({block:'center'}));}

for(const width of [320,390,1280])test(`preview impression needs actual visibility and deduplicates refresh/scroll at ${width}px`,async({page})=>{
 const host=await fixture(page,{width});await expect(host.locator('table')).toBeAttached();await page.waitForTimeout(1200);expect(await impressions(page)).toHaveLength(0);
 await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);
 const [event]=await impressions(page);expect(event.properties).toMatchObject({from:'home',scope:'friends',game:'all',period:'today',auth_state:'signed_in',content:'scores',rows_shown:5,visible_ms:1000});expect(event.properties.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);expect(event.properties.leaderboard_date).toBe(event.properties.date);expect(JSON.stringify(event)).not.toContain('private-fixture-owner');expect(JSON.stringify(event)).not.toContain('Player 0');
 await page.evaluate(()=>scrollTo(0,0));await seeRow(host);await page.evaluate(()=>dispatchEvent(new Event('gf-avatar-changed')));await expect(host.locator('table')).toBeAttached();await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(1);
 await host.getByRole('button',{name:'Show more',exact:false}).click();await seeRow(host);await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(1);
});

test('brief glimpses and a hidden tab do not satisfy the one-second dwell',async({page})=>{
 const host=await fixture(page);await seeRow(host);await page.waitForTimeout(600);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(600);expect(await impressions(page)).toHaveLength(0);
 await seeRow(host);await page.waitForTimeout(500);await page.evaluate(()=>{window.__hidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>__hidden});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(1200);expect(await impressions(page)).toHaveLength(0);
 await page.evaluate(()=>{window.__hidden=false;document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(600);expect(await impressions(page)).toHaveLength(0);await expect.poll(async()=>(await impressions(page)).length).toBe(1);
});

test('seeing less than half a score row does not count',async({page})=>{
 const host=await fixture(page);await expect(host.locator('table')).toBeAttached();await host.locator('tbody>tr').first().evaluate(el=>{const r=el.getBoundingClientRect();scrollTo(0,scrollY+r.top-innerHeight+r.height*.4);});await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);
});

test('loading and failed requests do not count; a successful retry can count',async({page})=>{
 const host=await fixture(page,{loading:true,failed:true});await host.scrollIntoViewIfNeeded();await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);await page.evaluate(()=>__release());await expect(host.getByRole('button',{name:'Try again'})).toBeVisible();await page.waitForTimeout(1200);expect(await impressions(page)).toHaveLength(0);
 await page.evaluate(()=>window.__failure=false);await host.getByRole('button',{name:'Try again'}).click();await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);
});

test('new scope and historical dates count separately, returning to a seen context does not',async({page})=>{
 const host=await fixture(page);await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);
 await host.getByRole('button',{name:'Global',exact:true}).click();await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(2);
 await host.getByRole('button',{name:'Previous day'}).click();await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(3);const events=await impressions(page);expect(events[1].properties.scope).toBe('world');expect(events[2].properties.leaderboard_date).not.toBe(events[2].properties.date);
 await host.getByRole('button',{name:'Next day'}).click();await seeRow(host);await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(3);
});

for(const guest of [false,true])test(`non-score previews are clearly labeled: ${guest?'sign-in prompt':'empty board'}`,async({page})=>{
 const host=await fixture(page,{guest,empty:true});await host.locator('.leaderboard-note').evaluate(el=>el.scrollIntoView({block:'center'}));await expect.poll(async()=>(await impressions(page)).length).toBe(1);expect((await impressions(page))[0].properties).toMatchObject({content:guest?'sign_in':'empty',rows_shown:0,auth_state:guest?'signed_out':'signed_in'});
});

test('modal coverage and replacing a pending view reset the exposure timer',async({page})=>{
 const host=await fixture(page);await seeRow(host);await page.evaluate(()=>{const dialog=document.createElement('dialog');dialog.textContent='Account';document.body.append(dialog);dialog.showModal();});await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);await page.evaluate(()=>document.querySelector('dialog').close());
 await page.waitForTimeout(500);await page.evaluate(()=>GoFigureLeaderboardState.save({scope:'world'}));await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);expect((await impressions(page))[0].properties.scope).toBe('world');
});

test('browsers without IntersectionObserver keep the preview usable without guessed impressions',async({page})=>{
 const host=await fixture(page,{noObserver:true});await seeRow(host);await expect(host.locator('table')).toBeVisible();await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);await host.getByRole('button',{name:'Global',exact:true}).click();await expect(host.locator('table')).toBeVisible();
});

test('expanded filters do not count as a preview; collapse can begin a fresh dwell',async({page})=>{
 const host=await fixture(page);await page.evaluate(()=>window.GoFigureFriends={mount:async()=>{}});await seeRow(host);await page.waitForTimeout(300);await page.evaluate(()=>GoFigureLeaderboardUI.open({from:'header'}));await expect(host.locator('.leaderboard-expanded')).toBeVisible();await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);
 await page.evaluate(()=>GoFigureLeaderboardUI.close());await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);
});

test('account and Pacific day changes cannot emit stale exposure context',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T07:59:59Z'));const host=await fixture(page);await seeRow(host);await page.evaluate(()=>GoFigureSocial.user={id:'different-private-owner'});await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);
 await page.evaluate(()=>dispatchEvent(new Event('gf-avatar-changed')));await seeRow(host);await page.clock.setFixedTime(new Date('2026-12-16T08:00:01Z'));await page.waitForTimeout(1250);expect(await impressions(page)).toHaveLength(0);
 await page.evaluate(()=>dispatchEvent(new Event('gf-avatar-changed')));await seeRow(host);await expect.poll(async()=>(await impressions(page)).length).toBe(1);expect((await impressions(page))[0].properties.date).toBe('2026-12-16');
});

test('Friends preview loads once and refreshes on a back-forward cache restore',async({page})=>{
 const host=await fixture(page,{loading:true});
 await page.waitForFunction(()=>typeof window.__release==='function');
 expect(await page.evaluate(()=>window.__requests)).toBe(1);
 await page.evaluate(()=>window.__release());
 await expect(host.locator('table')).toBeAttached();
 await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 await expect.poll(()=>page.evaluate(()=>window.__requests)).toBe(2);
 await expect(host.locator('table')).toBeAttached();
});
