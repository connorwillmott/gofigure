const {test,expect}=require('@playwright/test');
test.skip(({baseURL})=>!String(baseURL).endsWith(':8771'),'Use playwright.avatar-store.config.js for isolated store accounts.');
async function login(page,email='alex@example.invalid'){
 // Exercise purchases separately from the dedicated earned-badge celebrations.
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{}}));
 await page.route(/posthog\.com/,r=>r.abort());await page.goto('/profile/');
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByRole('button',{name:'Send a code',exact:true}).click();await page.getByLabel('Sign-in code',{exact:true}).fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.avatar-store-entry')).toBeVisible();
}
const snapshot=page=>page.evaluate(()=>GoFigureSocial.api('avatar-store'));
async function store(page){await page.goto('/profile/store/');await expect(page.locator('[data-pack=common]')).toBeVisible();}
async function preview(page,pack='common'){await page.locator(`[data-pack=${pack}]`).click();await expect(page.locator('[data-open]')).toBeVisible();}
async function results(page){await expect(page.getByRole('heading',{name:/pack opened$/})).toBeVisible();}
test('signed-out visitors get a clear sign-in path and never request a wallet',async({page})=>{
 const actions=[];page.on('request',r=>{if(r.url().includes('action=avatar-store'))actions.push(r.url());});await page.goto('/profile/store/');await expect(page.getByRole('heading',{name:'Make it yours'})).toBeVisible();await expect(page.getByRole('link',{name:'Sign in →'})).toHaveAttribute('href','/profile/');expect(actions).toEqual([]);
});
for(const width of [320,390,1280])test(`Profile → preview → open → equip → reload → collection at ${width}px`,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width,height:740});await login(page);await page.locator('.avatar-store-entry').click();
 await expect(page).toHaveURL(/\/profile\/store\/$/);
 await expect(page.locator('[data-pack=common]')).toBeVisible();
 const before=await snapshot(page);
 await expect(page.locator('[data-balance]')).toHaveText(before.wallet.available.toLocaleString('en-US'));await expect(page.getByText(/Shiny Boost/)).toHaveCount(0);
 await preview(page);await expect(page.locator('[data-open]')).toHaveText('Open for 80 XP');await page.getByRole('button',{name:'Back to store',exact:true}).click();expect((await snapshot(page)).wallet.spent).toBe(before.wallet.spent);
 await preview(page);await page.locator('[data-open]').click();await results(page);const after=await snapshot(page);expect(after.wallet.available).toBe(before.wallet.available-80);expect(after.wallet.earned).toBe(before.wallet.earned);expect(after.wallet.level).toBe(before.wallet.level);expect(after.owned.length).toBe(before.owned.length+3);
 const picked=page.locator('.store-card [data-equip]').first(),id=await picked.getAttribute('data-equip');await picked.click();await expect(page.locator('.store-card [data-equip="'+id+'"]').first()).toHaveAttribute('aria-pressed','true');await page.reload();await results(page);expect((await snapshot(page)).avatar.id).toBe(id);
 await page.locator('.store-nav [data-view=collection]').click();await expect(page.getByRole('heading',{name:'Your collection'})).toBeVisible();await expect(page.locator('.store-tile[aria-pressed=true]')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);await page.getByRole('link',{name:'← Profile'}).click();await page.getByRole('button',{name:'Change your picture'}).click();await expect(page.locator('.avatar-editor [data-id="'+id+'"]').first()).toBeVisible();expect(errors).toEqual([]);
});
test('a lost purchase response can recover the same receipt without another debit',async({page})=>{
 await login(page);await store(page);const before=await snapshot(page);let first=true;const ids=[];
 await page.route('**/api/social?action=avatar-store-purchase',async route=>{ids.push(route.request().postDataJSON().quoteId);const response=await route.fetch();if(first){first=false;await route.abort('failed');}else await route.fulfill({response});});
 await preview(page);await page.locator('[data-open]').click();await expect(page.getByRole('button',{name:'Check opening',exact:true})).toBeVisible();await expect(page.locator('[data-balance]')).toHaveText('Checking…');
 await page.getByRole('button',{name:'Check opening',exact:true}).click();await results(page);const after=await snapshot(page);expect(after.wallet.spent-before.wallet.spent).toBe(80);expect(after.owned.length-before.owned.length).toBe(3);expect(ids).toHaveLength(2);expect(new Set(ids).size).toBe(1);
});
test('double taps submit once and reloading during a reveal preserves the opening',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await login(page);await store(page);const before=await snapshot(page),requests=[];
 page.on('request',r=>{if(r.url().includes('action=avatar-store-purchase'))requests.push(r.postDataJSON());});await preview(page);const box=await page.locator('[data-open]').boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2,{clickCount:2});await expect(page.locator('.store-revealing')).toBeVisible();await page.reload();await results(page);expect(requests).toHaveLength(1);const after=await snapshot(page);expect(after.wallet.spent-before.wallet.spent).toBe(80);await expect(page.locator('.store-card-back')).toHaveCount(0);
});
test('stale preview failures remain visible and never leave an empty view',async({page})=>{
 await login(page);await store(page);await preview(page,'rare');
 await page.route('**/api/social?action=avatar-store-purchase',r=>r.fulfill({status:409,json:{code:'store_quote_expired',error:'This preview expired. Preview the pack again.'}}));await page.locator('[data-open]').click();await expect(page.getByRole('status').filter({hasText:'This preview expired'}).first()).toBeVisible();await expect(page.getByRole('button',{name:'Back to store',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Refresh preview',exact:true})).toBeVisible();await page.unroute('**/api/social?action=avatar-store-purchase');await page.getByRole('button',{name:'Refresh preview',exact:true}).click();await expect(page.locator('[data-open]')).toHaveText('Open for 200 XP');
 await page.getByRole('button',{name:'Back to store',exact:true}).click();await page.route('**/api/social?action=avatar-store-quote',r=>r.fulfill({status:503,json:{error:'Could not reach the store. Try again.'}}));await page.locator('[data-pack=rare]').click();await expect(page.getByRole('status').filter({hasText:'Could not reach the store'})).toBeVisible();
});
test('the preview disables spending when available XP is too low',async({page})=>{
 await login(page);await store(page);await page.route('**/api/social?action=avatar-store-quote',async r=>{const response=await r.fetch(),data=await response.json();data.wallet.available=0;await r.fulfill({json:data});});await preview(page,'legendary');await expect(page.locator('[data-open]')).toBeDisabled();await expect(page.getByText('500 more XP needed',{exact:true})).toBeVisible();
});
test('a known shiny fixture can be equipped and appears through the shared profile renderer',async({page})=>{
 await login(page,'sam@example.invalid');await store(page);await page.getByRole('button',{name:'View last pack',exact:true}).click();await results(page);const shiny=page.locator('.store-card [data-shiny=true]');await expect(shiny).toHaveCount(1);await shiny.click();expect((await snapshot(page)).avatar.shiny).toBe(true);await page.getByRole('link',{name:'← Profile'}).click();await expect(page.locator('.avatar-edit-button circle[fill="#fb199e"]')).toHaveCount(1);await expect(page.locator('.player-experience').first()).toContainText('1,080 XP');
});

test('the opening has staggered flips, full-strength artwork and an immediate reduced-motion exit',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await login(page);await store(page);await preview(page);await page.locator('[data-open]').click();await expect(page.locator('.store-revealing')).toBeVisible();
 const visual=await page.locator('.store-card').evaluateAll(cards=>cards.map(card=>({deal:parseFloat(card.style.getPropertyValue('--deal')),reveal:parseFloat(card.style.getPropertyValue('--reveal')),artOpacity:getComputedStyle(card.querySelector('.gf-avatar')).opacity,animations:card.querySelector('.gf-avatar').getAnimations().map(a=>a.animationName)})));
 expect(visual).toHaveLength(3);expect(visual[1].deal).toBeGreaterThan(visual[0].deal);expect(visual[1].reveal).toBeGreaterThan(visual[0].reveal);expect(visual.every(c=>c.artOpacity==='1'&&c.animations.includes('store-pop'))).toBe(true);
 await page.emulateMedia({reducedMotion:'reduce'});await results(page);await expect(page.locator('.store-card-back,.store-sparks')).toHaveCount(0);expect(await page.locator('.store-card').evaluateAll(cards=>cards.flatMap(c=>c.getAnimations({subtree:true})).length)).toBe(0);await expect(page.locator('.store-card [data-equip]').first()).toBeEnabled();
});
