const {test,expect}=require('@playwright/test');
const DAY='2026-12-14';
const selected=['country','pop','history','nature'];
async function fixture(page,{user=null,remote=null,failure=false}={}){
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({day,user,remote,failure})=>{
  const NativeDate=Date,now=NativeDate.parse(day+'T20:00:00Z');
  window.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
  window.__selectionFixture={user,remote,failure};
 },{day:DAY,user,remote,failure});
 // Isolate account selection from live credentials and external services.
 await page.route('**/social.js*',route=>route.fulfill({contentType:'text/javascript',body:`(()=>{const f=window.__selectionFixture;const storage={getItem:k=>localStorage.getItem('gf-account:'+f.user+':'+k),setItem:(k,v)=>localStorage.setItem('gf-account:'+f.user+':'+k,v),removeItem:k=>localStorage.removeItem('gf-account:'+f.user+':'+k),get length(){return 0},key:()=>null};window.GoFigureStorage=f.user?storage:localStorage;window.GoFigureSocial={enabled:false,user:f.user?{id:f.user}:null,ready:Promise.resolve(),results:{},syncHistory:async()=>{},subscribe:()=>()=>{},api:async(action,options={})=>{if(f.failure)throw Error('offline');if(action==='daily-selection'){if(options.method==='POST'&&!f.remote)f.remote={date:options.data.date,games:options.data.games,locked:true};return f.remote||{date:'${DAY}',games:[],locked:false};}return {};}};})();`}));
 await page.route('https://**/*',route=>route.abort());
}
test('guest chooses exactly four, keeps the lock, and sees other games for fun',async({page})=>{
 await fixture(page);await page.goto('/');
 await expect(page.locator('[data-pick]')).toHaveCount(6);
 await expect(page.locator('[data-pick][aria-pressed="true"]')).toHaveCount(0);
 await expect(page.locator('#lock-four')).toBeDisabled();
 for(const id of selected.slice(0,3))await page.locator(`[data-pick="${id}"]`).click();
 await expect(page.locator('#lock-four')).toBeDisabled();
 await page.locator('[data-pick="nature"]').click();
 await expect(page.locator('[data-pick="nfl"]')).toBeDisabled();
 await page.locator('#lock-four').click();
 await expect(page.locator('.scored-games .game-tile')).toHaveCount(4);
 await expect(page.locator('.for-fun-games .game-tile')).toHaveCount(2);
 await expect(page.locator('.for-fun-games')).toContainText('For fun');
 await expect(page.locator('#daily-points')).toHaveText('0 / 60');
 await page.reload();await expect(page.locator('[data-pick]')).toHaveCount(0);
 expect(await page.locator('.scored-games .game-tile').evaluateAll(nodes=>nodes.map(node=>node.dataset.game))).toEqual(selected);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});
test('an unlocked game keeps its landing URL and opens the chooser only after Start',async({page})=>{
 await fixture(page);await page.addInitScript(()=>localStorage.setItem('gofigure-how-to-play-seen-v1','seen'));await page.goto('/nature/');
 await expect(page.locator('#start')).toBeVisible();await expect(page).toHaveURL(/\/nature\/$/);await expect(page.locator('.round')).toHaveCount(0);
 await page.locator('#start').click();await expect(page).toHaveURL(/\/$/);
 await expect(page.locator('[data-pick="nature"]')).toHaveClass(/is-requested/);
 await expect(page.locator('[data-pick][aria-pressed="true"]')).toHaveCount(0);
 await expect(page.locator('#start')).toHaveCount(0);
});
test('remote account selection wins a conflicting guest selection',async({page})=>{
 await fixture(page,{user:'account-fixture',remote:{date:DAY,games:['country','pop','nfl','mlb'],locked:true}});
 await page.addInitScript(({date,games})=>localStorage.setItem('gofigure-daily-four-v1:'+date,JSON.stringify({date,games,locked:true})),{date:DAY,games:selected});
 await page.goto('/');
 await expect(page.locator('.scored-games [data-game="nfl"]')).toHaveCount(1);
 await expect(page.locator('.for-fun-games [data-game="history"]')).toHaveCount(1);
 await expect(page.locator('[data-pick]')).toHaveCount(0);
});
test('account selection errors offer retry without a replacement guest picker',async({page})=>{
 await fixture(page,{user:'account-fixture',failure:true});await page.goto('/');
 await expect(page.locator('#retry-four')).toBeVisible();
 await expect(page.locator('[data-pick]')).toHaveCount(0);
 await expect(page.locator('#daily-games [data-game-id]')).toHaveCount(0);
});

for(const width of [390,1280])for(const game of ['world','pop','history','nature','nfl','mlb'])test(`fresh ${game} landing remains indexable at ${width}px without starting or scoring`,async({page})=>{
 await fixture(page);await page.setViewportSize({width,height:844});await page.addInitScript(()=>localStorage.setItem('gofigure-how-to-play-seen-v1','seen'));const events=[];await page.route('**/analytics.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track:(name)=>window.dispatchEvent(new CustomEvent("test-analytics",{detail:name}))};'}));await page.addInitScript(()=>{window.__events=[];window.addEventListener('test-analytics',e=>__events.push(e.detail));});
 await page.goto('/'+game+'/');await expect(page.locator('#start')).toBeVisible();await expect(page).toHaveURL(new RegExp('/'+game+'/$'));await expect(page.locator('.daily-theme')).toBeVisible();await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://www.playgofigure.com/'+game+'/');await expect(page.locator('.round')).toHaveCount(0);await expect(page.locator('.for-fun-note')).toHaveCount(0);
 expect(await page.evaluate(()=>__events.includes('game_started'))).toBe(false);expect(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('go-figure-')))).toBe(false);
 const data={id:game==='world'?'country':game};await page.locator('#start').click();await expect(page.locator('[data-pick]')).toHaveCount(6);await expect(page.locator(`[data-pick="${data.id}"]`)).toHaveClass(/is-requested/);expect(await page.evaluate(()=>__events.includes('game_started'))).toBe(false);
});
test('a failed account lookup keeps the landing readable but never starts an unconfirmed game',async({page})=>{
 await fixture(page,{user:'account-fixture',failure:true});await page.addInitScript(()=>localStorage.setItem('gofigure-how-to-play-seen-v1','seen'));await page.goto('/nature/');await expect(page.locator('#start')).toBeVisible();await expect(page).toHaveURL(/\/nature\/$/);await page.locator('#start').click();await expect(page.locator('#retry-daily-selection')).toBeVisible();await expect(page.locator('.round')).toHaveCount(0);
});
test('a chosen player still starts directly without another trip through the chooser',async({page})=>{
 await fixture(page);await page.addInitScript(({date,games})=>{localStorage.setItem('gofigure-how-to-play-seen-v1','seen');localStorage.setItem('gofigure-daily-four-v1:'+date,JSON.stringify({date,games,locked:true}));},{date:DAY,games:selected});await page.goto('/nature/');await page.locator('#start').click();await expect(page.locator('.round')).toBeVisible();await expect(page).toHaveURL(/\/nature\/$/);
});

test('lost selection still gates a saved round and preserves its answers',async({page})=>{
 await fixture(page);await page.addInitScript(()=>{localStorage.setItem('gofigure-how-to-play-seen-v1','seen');localStorage.setItem('gofigure-four-format-note-v1','done');});await page.goto('/');
 for(const id of selected)await page.locator(`[data-pick="${id}"]`).click();await page.locator('#lock-four').click();
 await page.getByRole('link',{name:'Play Nature & Science',exact:true}).click();await page.locator('#start').click();await expect(page.locator('.round')).toBeVisible();
 const saved=await page.evaluate(()=>{const key=Object.keys(localStorage).find(k=>k.startsWith('go-figure-nature-'));const raw=localStorage.getItem(key);localStorage.removeItem('gofigure-daily-four-v1:2026-12-14');return {key,raw};});expect(saved.key).toBeTruthy();
 await page.reload();await expect(page.locator('[data-pick="nature"]')).toHaveClass(/is-requested/);await expect(page.locator('.round')).toHaveCount(0);expect(await page.evaluate(key=>localStorage.getItem(key),saved.key)).toBe(saved.raw);
});
