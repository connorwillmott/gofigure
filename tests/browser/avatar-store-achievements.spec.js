const {test,expect}=require('@playwright/test');
test.skip(({baseURL})=>!String(baseURL).endsWith(':8771'),'Use the isolated avatar-store browser config.');
async function login(page,email='sam@example.invalid'){
 await page.route(/posthog\.com/,r=>r.abort());await page.goto('/profile/');
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByRole('button',{name:'Send a code',exact:true}).click();await page.getByLabel('Sign-in code',{exact:true}).fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.avatar-store-entry')).toBeVisible();
}
for(const width of [320,390,1280])test(`verified shiny celebration and collection badges fit at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:840});await login(page);
 let ack=[];
 // Use real owned-avatar counters. Repeat the known, earned notification in each
 // viewport without resetting any shared server notice state.
 await page.route('**/api/social?action=achievements',async r=>{
  const response=await r.fetch(),data=await response.json();expect(data.firstShinyAvatar).toBe(1);expect(data.shinyAvatars).toBe(1);
  await r.fulfill({json:{...data,unseen:['first-glimmer','thats-shiny','common-collection']}});
 });
 await page.route('**/api/social?action=achievement-notices',async r=>{ack=r.request().postDataJSON().ids;await r.fulfill({json:{unseen:[]}});});
 await page.goto('/profile/store/');await expect(page.locator('[data-pack=common]')).toBeVisible();
 await expect(page.locator('dialog.achievement-notice')).toHaveCount(0);
 await page.getByRole('button',{name:'View last pack',exact:true}).click();
 const notice=page.locator('dialog.achievement-notice');await expect(notice).toBeVisible();
 await expect(notice.getByRole('heading')).toHaveText('First Glimmer');await expect(notice).toContainText('First ever shiny');
 await expect(notice).toContainText('That’s Shiny');await expect(notice).toContainText('Ultra Legendary');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(width===390)await notice.screenshot({path:'outputs/avatar-achievements/first-shiny-390.png'});
 await notice.getByRole('button',{name:'Nice!',exact:true}).click();await expect(notice).toHaveCount(0);
 expect(ack).toEqual(expect.arrayContaining(['first-glimmer','thats-shiny','common-collection']));
});
test('a new collection celebration waits until the pack is revealed; reduced motion and replay remain usable',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await login(page,'alex@example.invalid');
 await page.route('**/api/social?action=achievements',async r=>{const response=await r.fetch(),data=await response.json();await r.fulfill({json:{...data,unseen:data.uncommonAvatars>0?['uncommon-collection']:[]}});});
 await page.route('**/api/social?action=achievement-notices',r=>r.fulfill({json:{unseen:[]}}));
 await page.goto('/profile/store/');await page.locator('[data-pack=uncommon]').click();await page.locator('[data-open]').click();
 await expect(page.locator('.store-revealing')).toBeVisible();await expect(page.locator('dialog.achievement-notice')).toHaveCount(0);
 await page.getByRole('button',{name:'Reveal all',exact:true}).click();
 const notice=page.locator('dialog.achievement-notice');await expect(notice).toBeVisible();await expect(notice.getByRole('heading')).toHaveText('Uncommon Collection');
 await notice.getByRole('button',{name:'Nice!',exact:true}).click();await expect(page.locator('.store-card [data-equip]').first()).toBeEnabled();
 // Stop the one-off notification fixture before reload requests another
 // achievements response, so test teardown cannot dispose an in-flight fetch.
 await page.unroute('**/api/social?action=achievements');
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await expect(page.getByRole('heading',{name:'Uncommon pack opened'})).toBeVisible();await expect(page.locator('.store-revealing')).toHaveCount(0);
});
test('all visible store badge designs and earned tier copy stay readable in the shared profile',async({page})=>{
 await page.setViewportSize({width:1280,height:1000});await login(page);
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{commonAvatars:10,uncommonAvatars:6,rareAvatars:3,legendaryAvatars:2,shinyAvatars:1,firstShinyAvatar:1,adsWatched:25,miniMinutes:30,miniRuns:100,mostCopies:5}}));
 await page.reload();await page.locator('.achievement-collection>summary').click();
 const group=page.locator('.achievement-collection section').filter({has:page.getByRole('heading',{name:'Avatars',exact:true})});await expect(group.locator('.achievement-item')).toHaveCount(14);
 await expect(group).toContainText('Collect 5 copies of the same avatar');
 await expect(group).toContainText('Unlock 10 Common avatars');await expect(group).toContainText('Next level: Unlock 18 Common avatars');
 await group.screenshot({path:'outputs/avatar-achievements/collection-1280.png'});
});

test('store rewards announce milestones only after the play screen closes',async({page})=>{
 await login(page,'alex@example.invalid');
 let earned=false;
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{miniRuns:earned?5:4,unseen:earned?['another-quarter']:[]}}));
 await page.goto('/profile/store/');
 await page.locator('[data-go=earn]').click();await page.locator('[data-games]').click();await page.locator('[data-game="2"]').click();
 await page.locator('.playable canvas').click();
 await expect(page.locator('.claim')).toBeEnabled();
 earned=true;
 await expect(page.locator('dialog.achievement-notice')).toHaveCount(0);
 await page.locator('.claim').click();
 await expect(page.locator('#store-spot .receipt')).toBeVisible();
 await expect(page.locator('dialog.achievement-notice h2')).toHaveText('One More Quarter');
});
