const {test,expect}=require('@playwright/test');
test.skip(({baseURL})=>!String(baseURL).endsWith(':8771'),'Use playwright.avatar-store.config.js for isolated store accounts.');
async function login(page,email='alex@example.invalid'){
 // Exercise purchases separately from the dedicated earned-badge celebrations.
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{}}));
 await page.route(/posthog\.com/,r=>r.abort());await page.goto('/profile/');
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByRole('button',{name:'Send a code',exact:true}).click();await page.getByLabel('Sign-in code',{exact:true}).fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.avatar-store-entry')).toBeVisible();
}
const copies=s=>s.owned.reduce((total,p)=>total+p.copies,0);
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
 await preview(page);await page.locator('[data-open]').click();await results(page);const after=await snapshot(page);expect(after.wallet.available).toBe(before.wallet.available-80);expect(after.wallet.earned).toBe(before.wallet.earned);expect(after.wallet.level).toBe(before.wallet.level);expect(copies(after)-copies(before)).toBe(3);
 const picked=page.locator('.store-card [data-equip]').first(),id=await picked.getAttribute('data-equip');await picked.click();await expect(page.locator('.store-card [data-equip="'+id+'"]').first()).toHaveAttribute('aria-pressed','true');await page.reload();await results(page);expect((await snapshot(page)).avatar.id).toBe(id);
 await page.locator('.store-nav [data-view=collection]').click();await expect(page.getByRole('heading',{name:'Your collection'})).toBeVisible();await expect(page.locator('.store-tile[aria-pressed=true]')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);await page.getByRole('link',{name:'← Profile'}).click();await page.getByRole('button',{name:'Change your picture'}).click();await expect(page.locator('.avatar-editor [data-id="'+id+'"]').first()).toBeVisible();expect(errors).toEqual([]);
});
test('a lost purchase response can recover the same receipt without another debit',async({page})=>{
 await login(page);await store(page);const before=await snapshot(page);let first=true;const ids=[];
 await page.route('**/api/social?action=avatar-store-purchase',async route=>{ids.push(route.request().postDataJSON().quoteId);const response=await route.fetch();if(first){first=false;await route.abort('failed');}else await route.fulfill({response});});
 await preview(page);await page.locator('[data-open]').click();await expect(page.getByRole('button',{name:'Check opening',exact:true})).toBeVisible();await expect(page.locator('[data-balance]')).toHaveText('Checking…');
 await page.getByRole('button',{name:'Check opening',exact:true}).click();await results(page);const after=await snapshot(page);expect(after.wallet.spent-before.wallet.spent).toBe(80);expect(copies(after)-copies(before)).toBe(3);expect(ids).toHaveLength(2);expect(new Set(ids).size).toBe(1);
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

for(const width of [320,390,1280])test('catalog captions and equipped picture at '+width,async({page})=>{
 await page.setViewportSize({width,height:width===320?690:844});
 await page.route('https://**/*',r=>r.abort());
 await login(page);
 const catalog=require('../../dist/avatars');
 const owned=[{id:'the-driving-crooner',shiny:true},{id:'millennial-mustache'},{id:'naptime-menace'},{id:'the-can-do-crew'}];
 let avatar={kind:'preset',id:owned[0].id,shiny:true};
 const shot=async name=>{if(process.env.AVATAR_LABEL_PROOF)await page.screenshot({path:process.env.AVATAR_LABEL_PROOF+'/'+name+width+'.png'})};
 await page.route('**/api/social?action=avatar-store',async r=>{
  const response=await r.fetch();await r.fulfill({json:{...await response.json(),avatar,owned}});
 });
 await page.route('**/api/social?action=player-profile*',async r=>{
  const response=await r.fetch(),profile=await response.json();
  // Synthetic ownership rates make the existing achievement rarity UI visible in previews.
  const achievementRarity={population:100,counts:Object.fromEntries((profile.achievements||[]).map((id,i)=>[id,[80,30,8,2][i%4]]))};
  await r.fulfill({json:{...profile,avatar,achievementRarity}});
 });
 await page.route('**/api/social?action=avatar',async r=>{
  const response=await r.fetch();await r.fulfill({json:{...await response.json(),avatar}});
 });
 await page.reload();
 async function checkStack(host,name,tier,shiny){
  const stack=host.locator('.avatar-stack');
  await expect(stack.locator('.avatar-equipped > span:first-child')).toHaveText(name);
  await expect(stack.locator('.store-rarity')).toHaveText(tier);
  await expect(stack.locator('small')).toHaveCount(shiny?1:0);
  const coords=await stack.evaluate(node=>[...node.querySelectorAll('.gf-avatar,.avatar-equipped > *')].map(el=>{
   const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y,bottom:r.bottom};
  }));
  for(let i=1;i<coords.length;i++){
   expect(Math.abs(coords[i].x-coords[0].x)).toBeLessThan(1);
   expect(coords[i].y).toBeGreaterThanOrEqual(coords[i-1].bottom);
  }
 }
 await checkStack(page.locator('.profile-identity'),'The Driving Crooner','Legendary',true);
 await shot('Profile');
 await page.getByRole('button',{name:'Change your picture'}).click();
 const editor=page.locator('.avatar-editor');
 await expect(editor.locator('.avatar-grid button')).toHaveCount(26);
 const picker=editor.locator('[data-id="the-driving-crooner"][data-shiny=true]');
 await expect(picker).toHaveAccessibleName('The Driving Crooner · Shiny');
 await picker.press('Enter');
 await expect(editor.locator('.avatar-subtext')).toHaveText('The Driving Crooner · Legendary · Shiny');
 await shot('Picker');
 await page.keyboard.press('Escape');
 await page.locator('.avatar-store-entry').click();
 await page.locator('.store-nav [data-view=collection]').click();
 await expect(page.locator('.store-grid')).toHaveCount(5);
 await expect(page.locator('#store-content h3')).toHaveText(['Legendary','Rare','Uncommon','Common','Free']);
 const tiles=page.locator('.store-grid button');
 await expect(tiles).toHaveCount(104);
 const labels=await tiles.evaluateAll(nodes=>nodes.map(b=>({id:b.dataset.equip,name:b.querySelector('span:not(.gf-avatar)').innerText,tier:b.querySelector('.store-rarity').innerText,locked:b.disabled,overflow:b.scrollWidth>b.clientWidth+1})));
 expect(labels.slice(0,2).map(i=>i.id)).toEqual([avatar.id,avatar.id]);
 for(const p of [...catalog.presets,...catalog.packPresets]){
  const tile=labels.find(i=>i.id===p.id);
  expect(tile).toEqual({id:p.id,name:p.name,tier:p.tier||'Free',locked:!!p.tier&&!owned.some(o=>o.id===p.id),overflow:false});
 }
 await expect(tiles.nth(1)).toHaveAttribute('aria-pressed','true');
 await expect(tiles.nth(1)).toContainText('Shiny');
 const colors=el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color,getComputedStyle(el).borderColor];
 const badges={};
 for(const tier of ['Legendary','Rare','Free'])badges[tier]=await page.locator('.store-grid .store-rarity.'+tier).first().evaluate(colors);
 await shot('Legendary');
 await page.locator('#store-content h3').last().evaluate(el=>el.scrollIntoView());
 await shot('Free');
 await page.goto('/friends/?scope=world');
 const privateInventoryRequests=[];const watchInventory=r=>{if(new URL(r.url()).searchParams.get('action')==='avatar-store')privateInventoryRequests.push(r.url());};page.on('request',watchInventory);
 for(const value of [avatar,{kind:'preset',id:'fully-loaded-nacho'},{kind:'preset',id:'millennial-mustache'},{kind:'preset',id:'cool-globe'},{kind:'initials'},{kind:'photo'},{kind:'preset',id:'retired-fixture'}]){
  avatar=value;
  await page.getByRole('button',{name:'Maya',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Maya',exact:true});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.achievement-rarity').first()).toBeVisible();
  const headingBox=await dialog.locator('.player-dialog-heading').boundingBox(),closeBox=await dialog.getByRole('button',{name:'Close player dialog'}).boundingBox();
  expect(closeBox.y-headingBox.y).toBeLessThan(24);
  const caption=value.shiny?'The Driving Crooner · Legendary · Shiny':
   value.id==='fully-loaded-nacho'?'Fully Loaded Nacho · Legendary':
   value.id==='millennial-mustache'?'Millennial Mustache · Rare':value.id==='cool-globe'?'Cool globe · Free':'';
  if(caption){
   const [name,tier]=caption.split(' · ');
   await checkStack(dialog,name,tier,value.shiny);
   expect(await dialog.locator('.store-rarity').evaluate(colors)).toEqual(badges[tier]);
  }
  else await expect(dialog.locator('.avatar-equipped')).toHaveCount(0);
  if(value.shiny)await shot('Public');
  expect(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBe(true);
  await page.keyboard.press('Escape');
 }
 expect(privateInventoryRequests).toEqual([]);page.off('request',watchInventory);
});

test('collection keyboard selection and editor save retain the correct free avatar on refresh',async({page})=>{
 await page.setViewportSize({width:320,height:700});
 await login(page);
 await page.locator('.avatar-store-entry').click();
 await page.locator('.store-nav [data-view=collection]').click();
 const globe=page.locator('[data-equip="cool-globe"]');
 await globe.press('Enter');
 await expect(globe).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await expect(globe).toHaveAttribute('aria-pressed','true');
 await page.getByRole('link',{name:'← Profile'}).click();
 await expect(page.locator('.profile-identity .avatar-equipped > span:first-child')).toHaveText('Cool globe');
 await page.getByRole('button',{name:'Change your picture'}).click();
 await page.getByRole('button',{name:'Busy bee',exact:true}).click();
 await page.getByRole('button',{name:'Save picture',exact:true}).click();
 await expect(page.locator('.profile-identity .avatar-equipped > span:first-child')).toHaveText('Busy bee');
 await page.reload();
 await expect(page.locator('.profile-identity .avatar-equipped > span:first-child')).toHaveText('Busy bee');
});

test('exclusive avatar can be selected only from the gift owner’s collection and picker',async({page})=>{
 await page.setViewportSize({width:375,height:760});
 await login(page,'sam@example.invalid');
 await page.locator('.avatar-store-entry').click();
 await page.locator('.store-nav [data-view=collection]').click();
 const gift=page.locator('[data-equip="stinky"]');
 await expect(gift).toHaveCount(1);
 await expect(gift).toContainText('Exclusive');
 const before=await snapshot(page);
 await expect(page.locator('progress')).toHaveAttribute('max','83');
 await gift.click();
 await expect(gift).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await expect(gift).toHaveAttribute('aria-pressed','true');
 const after=await snapshot(page);
 expect(after.wallet).toEqual(before.wallet);
 expect(after.owned).toEqual(before.owned);
 await page.getByRole('link',{name:'← Profile'}).click();
 await expect(page.locator('.profile-identity .avatar-equipped')).toContainText('Stinky');
 await page.getByRole('button',{name:'Change your picture'}).click();
 await expect(page.locator('.avatar-grid [data-id=stinky]')).toHaveAttribute('aria-pressed','true');
});

test('unlimited in-store spots roll independently, close freely and settle one reward on retry',async({page})=>{
 test.setTimeout(65000);
 await page.setViewportSize({width:390,height:765});
 await login(page);await store(page);
 const before=await snapshot(page);
 await page.locator('[data-go=earn]').click();const earn=page.locator('[data-earn]');
 const ids=[];
 await page.route('**/api/social?action=avatar-store-claim',async route=>{
  ids.push(route.request().postDataJSON().viewId);
  const response=await route.fetch();
  if(ids.length===1)await route.abort('failed');else await route.fulfill({response});
 });
 // Force two identical draws, then the opposite end of the list.
 await page.evaluate(()=>{Math.random=()=>0;});
 for(let i=0;i<2;i++){
  await earn.click();
  await expect(page.locator('#spot-name')).toHaveText('Pocket Bread');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.getByRole('button',{name:'Close ad without XP'}).click();
 }
 expect(ids).toHaveLength(0);
 await page.evaluate(()=>{Math.random=()=>.9999;});
 await earn.click();
 await expect(page.locator('#spot-name')).toHaveText('Big Finish');
 await expect(page.getByRole('button',{name:'Check reward'})).toBeVisible({timeout:22000});
 await page.getByRole('button',{name:'Check reward'}).click();
 await expect(page.getByRole('heading',{name:'+15 XP'})).toBeVisible();
 expect(ids).toHaveLength(2);expect(ids[0]).toEqual(ids[1]);
 await page.getByRole('button',{name:'Back to store'}).click();
 await expect(earn).toBeEnabled();
 await page.reload();await page.locator('[data-go=earn]').click();await expect(earn).toBeVisible();
 const after=await snapshot(page);
 expect(after.wallet.available).toBe(before.wallet.available+15);
 expect(after.wallet.earned).toBe(before.wallet.earned);
 expect(after.wallet.level).toBe(before.wallet.level);
});

for(const width of [320,390,1280])test('one-of-one pack bonus at '+width,async({page})=>{
 await page.setViewportSize({width,height:740});
 await login(page);await store(page);
 const motion=width===390;
 if(motion)await page.emulateMedia({reducedMotion:'no-preference'});
 const bonus=width===320?'last-dragon':motion?'the-oracle':'the-sun-king';
 await page.route('**/api/social?action=avatar-store-purchase',async r=>{
  const data=await (await r.fetch()).json();
  data.receipt.oneOfOne=bonus;
  data.receipt.items[0]={id:'lasagna-lovers-u',tier:'Legendary',shiny:true};
  await r.fulfill({json:data});
 });
 await preview(page);
 await page.locator('.store-details summary').click();
 await expect(page.locator('.store-details')).toContainText('1 in 10,000');
 await page.locator('[data-open]').click();
 const prize=page.locator('.store-prize');
 await expect(prize).toBeVisible({timeout:8500});
 if(motion)await expect(prize).toHaveClass(/store-revealing/);
 await expect(prize).not.toHaveClass(/store-revealing/);
 await expect(prize.locator('[data-equip="'+bonus+'"]')).toBeVisible();
 await expect(page.locator('.store-card')).toHaveCount(3);
 expect(await page.locator('.store-card button,.store-prize').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBeTruthy();
 await page.locator('.store-nav [data-view=collection]').click();
 await expect(page.locator('[data-equip="'+bonus+'"]')).toBeEnabled();
 await expect(page.locator('progress')).toHaveAttribute('max','83');
 await expect(page.locator('.store-grid [data-equip="'+bonus+'"]')).toHaveCount(1);
 await expect(page.locator('.hub-mast .hub-brand')).toBeVisible();
 expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
});

test('choose a mini-game, recover a lost claim and keep private bests without leveling up',async({page})=>{
 test.setTimeout(70000);
 await page.setViewportSize({width:390,height:844});
 await login(page);await store(page);
 const before=await snapshot(page),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.locator('[data-go=earn]').click();const play=page.locator('[data-games]'),picker=page.locator('.game-choice');
 await expect(play).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(page.locator('[data-earn]')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(page.locator('[data-earn]')).toContainText('+15 XP');
 await play.click();
 await expect(picker.first()).toContainText('1 XP per 10 guests added');
 await expect(picker.locator('strong')).toHaveText(['Plus Ones','Brickfast','Fossil Fuel']);
 await page.keyboard.press('Escape');
 await expect(play).toBeFocused();
 const ids=[],bodies=[],responses=[];
 await page.route('**/api/social?action=avatar-game-claim',async route=>{
  const data=route.request().postDataJSON();
  ids.push(data.id);
  expect(Object.keys(data).sort()).toEqual(['final','from','id','moves','ticks']);
  const response=await route.fetch();
  bodies.push(route.request().postData());
  responses.push(await response.json());
  if(ids.length===1)await route.abort('failed');else await route.fulfill({response});
 });
 let total=0;
 for(const [i,width] of [320,1280,390].entries()){
  await page.setViewportSize({width,height:width===320?568:844});
  await play.click();
  await expect(picker).toHaveCount(3);
  await picker.nth(i).click();
  const game=page.locator('#store-spot canvas'),claim=page.locator('.claim');
  await expect(game).toBeVisible();
  await expect(claim).toBeDisabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  if(i===0)await page.keyboard.down('ArrowRight');
  else await game.press(i===1?'ArrowRight':'Space');
  await expect(claim).toBeEnabled();
  if(i===0)await page.keyboard.up('ArrowRight');
  if(i===2){
   await expect(game).toHaveClass(/over/);
   await game.click();
   await expect(game).not.toHaveClass(/over/);
   await game.press('Space');
   await expect(claim).toHaveText('Claim 2 XP');
  }
  await claim.click();
  if(!i)await page.getByRole('button',{name:'Check reward',exact:true}).click();
  const amount=page.locator('.receipt h2');
  await expect(amount).toHaveText(/^\+\d+ XP$/);
  total+=parseInt(await amount.textContent());
  await page.getByRole('button',{name:'Back to store',exact:true}).click();
  await expect(play).toBeVisible();
 }
 expect(ids).toHaveLength(4);expect(ids[0]).toEqual(ids[1]);
 expect(bodies[1]).toEqual(bodies[0]);
 const {moves,ticks}=JSON.parse(bodies[0]);
 expect(moves[0]).toBe(310);
 expect(moves.length).toBeLessThan(ticks/10);
 expect(responses[0].replayed).toBe(false);
 expect(responses[1].replayed).toBe(true);
 expect(responses[1].receipt).toEqual(responses[0].receipt);
 expect(responses[1].wallet.available).toBe(responses[0].wallet.available);
 await page.reload();await page.locator('[data-go=earn]').click();await play.click();
 await expect(picker.locator('.choice-best b')).toHaveText([/^\d+ XP$/,/^\d+ XP$/,'1 XP']);
 const after=await snapshot(page);
 expect(after.wallet.available).toEqual(before.wallet.available+total);
 expect(after.wallet.earned).toEqual(before.wallet.earned);
 expect(after.wallet.level).toEqual(before.wallet.level);
 expect(errors).toEqual([]);
});

for(const width of [320,390,1280])test('four packs, repeat pulls and shiny upgrades at '+width,async({page})=>{
 await page.setViewportSize({width,height:860});
 // Prior tests open random packs on this account. Match the inventory to the
 // controlled receipt below so none of those draws can change this scenario.
 await page.route('**/api/social?action=avatar-store',async route=>{
  const response=await route.fetch(),data=await response.json();
  await route.fulfill({response,json:{...data,owned:[
   {id:'always-watching',copies:2,shiny:true},
   {id:'lasagna-lovers-u',copies:1,shiny:false}
  ]}});
 });
 await login(page);await store(page);
 const shots=async name=>{if(process.env.PACK_PROOF)await page.locator('#store-content').screenshot({path:process.env.PACK_PROOF+'/'+name+width+'.png'})};
 await expect(page.locator('.store-offer')).toHaveCount(4);
 await shots('offers');
 for(const [pack,guarantee,cost] of [['common','Wildcard',80],['rare','Rare',200],['legendary','Legendary',500],['uncommon','Uncommon',125]]){
  await preview(page,pack);
  await expect(page.locator('.store-slot-label')).toHaveText([guarantee,'Wildcard','Wildcard']);
  await expect(page.locator('[data-open]')).toHaveText('Open for '+cost+' XP');
  await page.locator('summary').first().click();
  await expect(page.locator('.store-details td')).toHaveText(pack==='legendary'?['60%','27%','10%','3%']:pack==='rare'?['78%','16%','5%','1%']:['88%','9%','2.5%','0.5%']);
  await expect(page.locator('.store-details')).toContainText('1 in 10,000');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  if(pack==='uncommon')await shots('preview');
  else await page.locator('.store-preview [data-view=shop]').click();
 }
 // Fixed outcome drives all three card states regardless of random draws.
 const s=await snapshot(page);
 const items=[
  {id:'always-watching',tier:'Uncommon',copies:3,shiny:false,hadShiny:true},
  {id:'lasagna-lovers-u',tier:'Legendary',copies:2,shiny:true,hadShiny:false},
  {id:'pocket-bread',tier:'Common',copies:1,shiny:false,hadShiny:false}
 ];
 await page.route('**/api/social?action=avatar-store-purchase',r=>r.fulfill({json:{wallet:{...s.wallet,available:s.wallet.available-125},receipt:{id:r.request().postDataJSON().quoteId,pack:'uncommon',cost:125,items}}}));
 await page.locator('[data-open]').click();await results(page);
 await expect(page.locator('.pull-note')).toHaveText(['New','Already owned','✦ Shiny upgrade']);
 expect(await page.locator('.store-card button').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBeTruthy();
 await shots('results');
 await page.locator('.store-nav [data-view=collection]').click();
 await expect(page.locator('[data-equip=always-watching] .store-count')).toHaveText('×3');
 await expect(page.locator('[data-equip=lasagna-lovers-u] .store-count')).toHaveText('×2');
 for(const id of ['always-watching','lasagna-lovers-u'])await expect(page.locator('[data-equip="'+id+'"][data-shiny=true]')).toBeEnabled();
 await expect(page.locator('[data-equip=pocket-bread] .store-count')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
});

test.describe('Brickfast serve',()=>{
 test.use({hasTouch:true});
 test('stops on a settled board and wakes on fresh mouse, touch and keyboard input',async({page})=>{
  await page.setContent('<main></main>');
  await page.addScriptTag({path:'dist/store-games.js'});
  await page.evaluate(()=>{
   let now=0,id=0;
   const frames=new Map();
   performance.now=()=>now;
   window.requestAnimationFrame=cb=>{frames.set(++id,cb);return id};
   window.cancelAnimationFrame=id=>frames.delete(id);
   window.advance=(n,ms=1000/60)=>{
    let count=0;
    for(let i=0;i<n;i++){
     const batch=[...frames.values()];frames.clear();now+=ms;
     for(const cb of batch){cb(now);count++}
    }
    return count
   };
   window.mount=()=>GoFigureArcade.mount(document.querySelector('main'),1,{seed:123,complete(claim){
    const session={game:'brickfast',seed:123};
    for(const part of GoFigureArcade.chunks(claim))Object.assign(session,GoFigureArcade.replay(session,part));
    window.result={xp:session.xp,best:session.best,runs:session.state.runs,active:session.state.activeTicks}
   }});
  });
  const canvas=page.locator('canvas');
  const step=n=>page.evaluate(n=>advance(n),n);
  for(const input of ['mouse','touch','keyboard']){
   await page.evaluate(()=>{mount()});
   await page.keyboard.down('ArrowLeft');
   await step(120);
   await expect(canvas).toHaveAccessibleName(/2 balls left/);
   await page.keyboard.down('ArrowLeft'); // auto-repeat cannot serve
   await canvas.blur();
   await page.keyboard.up('ArrowLeft');
   expect(await step(120)).toBe(0);
   if(input==='mouse')await canvas.click();
   if(input==='touch')await canvas.tap();
   if(input==='keyboard')await canvas.press('Space');
   // The first callback may arrive before a single simulation step.
   expect(await page.evaluate(()=>advance(1,0))).toBe(1);
   expect(await step(8)).toBe(8);
   await expect(canvas).not.toHaveClass(/waiting/);
   await page.locator('.claim').click();
   expect(await page.evaluate(()=>result)).toEqual({xp:1,best:1,runs:1,active:145});
   expect(await step(1)).toBe(0)
  }
 })
});

test('retry screen waits for new input after a losing gate or three misses',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.setContent('<main style="width:340px"></main>');
 await page.addStyleTag({path:'dist/store-games.css'});
 await page.addScriptTag({path:'dist/store-games.js'});
 await page.evaluate(()=>{
  // Advance the actual canvas at a controlled frame rate.
  let frame,now;
  window.requestAnimationFrame=cb=>{frame=cb;return 1};
  window.cancelAnimationFrame=()=>{frame=null};
  window.advance=ms=>{
   if(!now)now=performance.now();
   for(let i=0;i<ms&&frame;i+=50){const cb=frame;frame=null;cb(now+=50)}
  };
  window.mountGame=index=>{
   window.stopGame?.();now=undefined;
   window.stopGame=GoFigureArcade.mount(document.querySelector('main'),index,{seed:21,exit(){},complete(){}})
  }
 });
 const canvas=page.locator('canvas');
 const advance=ms=>page.evaluate(t=>window.advance(t),ms);
 await page.evaluate(()=>mountGame(0));
 await canvas.press('ArrowRight');await advance(1450);
 await canvas.press('ArrowLeft');await advance(2550);
 await canvas.press('ArrowRight');await advance(1200);
 await page.keyboard.down('ArrowLeft');await advance(5400);
 await expect(canvas).toHaveClass(/over/);
 await page.keyboard.up('ArrowLeft');
 const claim=page.locator('.claim'),before=await claim.textContent();
 await expect(claim).toBeEnabled();
 await canvas.press('Space');await advance(100);
 await expect(canvas).not.toHaveClass(/over/);
 await expect(claim).toHaveText(before);
 await page.evaluate(()=>mountGame(1));
 const box=await canvas.boundingBox();
 await page.mouse.move(box.x+15,box.y+80);
 await page.mouse.down();await advance(4000);
 await page.mouse.move(box.x+200,box.y+80);await advance(100);
 await expect(canvas).toHaveAccessibleName(/2 balls left/);
 await page.mouse.up();
 await canvas.press('Space');await advance(4000);
 await expect(canvas).toHaveAccessibleName(/1 ball left/);
 await page.keyboard.down('ArrowLeft');await advance(4000);
 await expect(canvas).toHaveClass(/over/);
 await expect(claim).toBeEnabled();
 await page.keyboard.up('ArrowLeft');await canvas.press('Space');await advance(150);
 await expect(canvas).not.toHaveClass(/over|waiting/);
});

test('analytics counts a confirmed opening once, not a retry or receipt view',async({page})=>{
 await page.route('**/analytics.js*',r=>r.fulfill({contentType:'text/javascript',body:"window.__activity=[];window.GoFigureAnalytics={track:(event,props)=>window.__activity.push([event,props])};"}));
 await login(page);await store(page);await preview(page);await page.locator('[data-open]').click();await results(page);
 const events=()=>page.evaluate(()=>window.__activity);
 const opening=(await events()).filter(([name])=>name==='avatar_pack_opened');
 expect(opening).toEqual([['avatar_pack_opened',{item_type:'pack',pack_tier:'common',xp_cost:80,items_count:3}]]);
 expect((await events()).filter(([name])=>name==='avatar_pack_reveal_viewed')).toHaveLength(1);
 await page.reload();await results(page);
 expect((await events()).filter(([name])=>name==='avatar_pack_opened')).toHaveLength(0);
 expect((await events()).filter(([name])=>name==='avatar_pack_receipt_viewed')).toHaveLength(1);
});

// Drop only after the actual transaction succeeds. A second lost response checks
// both immediate retry and reload recovery with exactly the same request UUID.
async function recoverTrade(page,action){
 const route='**/api/social?action=avatar-market',requests=[],receipts=[];
 await page.route(route,async r=>{
  requests.push(r.request().postDataJSON());
  const response=await r.fetch();expect(response.ok()).toBeTruthy();
  receipts.push(await response.json());
  if(requests.length<3)await r.abort('failed');else await r.fulfill({response});
 });
 const retry=page.locator('[data-retry-trade]');
 await page.locator('[data-go=commit]').tap();
 await expect(retry).toBeEnabled();
 const settled=await snapshot(page);
 const locked=async()=>{
  await expect(page.locator('.quantity,#price,[data-go=commit],dialog[open]')).toHaveCount(0);
  await expect(page.locator('.store-nav button')).toBeDisabled();
 };
 await locked();
 await retry.tap();await expect.poll(()=>receipts.length).toBe(2);
 await expect(retry).toBeEnabled();await locked();
 await page.reload();await expect(retry).toBeEnabled();await locked();
 expect(requests.length).toBe(2);
 await retry.tap();await expect(retry).toHaveCount(0);
 await expect(page.locator('#store-content')).toHaveAttribute('aria-busy','false');
 await page.unroute(route);
 expect(requests[0].action).toBe(action);
 expect(requests).toEqual([requests[0],requests[0],requests[0]]);
 if(action==='quick')expect(requests[0].quantity).toBe(1);
 expect(receipts.map(x=>x.replayed)).toEqual([false,true,true]);
 expect(receipts.every(x=>x.receipt===requests[0].request)).toBeTruthy();
 const final=await snapshot(page);
 expect(final.wallet).toEqual(settled.wallet);expect(final.owned).toEqual(settled.owned);
 expect(final.market.listings).toEqual(settled.market.listings);
}
test('two players recover lost List, Cancel, Buy and Quick Sell receipts across retries and reloads',async({browser,baseURL})=>{
 test.setTimeout(90000);
 const seller=await browser.newPage({baseURL,viewport:{width:320,height:667},hasTouch:true});
 const buyer=await browser.newPage({baseURL,viewport:{width:390,height:844},hasTouch:true});
 const click=(p,a)=>p.locator('[data-go="'+a+'"]').first().tap();
 const fits=async p=>expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 try{
  await login(seller,'sam@example.invalid');await seller.locator('.avatar-store-entry').click();
  await expect(seller.locator('.gateway')).toHaveCount(2);
  await expect(seller.locator('[data-earn]')).toHaveCount(0);
  await seller.locator('.store-nav [data-view=collection]').tap();
  const tile=seller.locator('[data-go=manage]').first();
  const id=await tile.getAttribute('data-id');
  await tile.tap();await click(seller,'price');
  const price=seller.locator('#price');await expect(price).toHaveValue('');
  await expect(price).toHaveAttribute('placeholder',/^Suggested · \d+$/);
  await click(seller,'review');await expect(seller.locator('#price-error')).not.toBeEmpty();
  await price.fill('1');await price.press('Enter');await fits(seller);
  const before=await snapshot(seller);
  await recoverTrade(seller,'list');await expect(seller.locator('.sales').first()).toContainText('Listed');
  await click(seller,'cancel');await recoverTrade(seller,'cancel');
  await seller.locator('.store-nav [data-view=collection]').tap();
  await seller.locator('[data-go=manage][data-id="'+id+'"]').tap();await click(seller,'price');
  await price.fill('1');await price.press('Enter');await click(seller,'commit');
  await expect(seller.locator('.sales').first()).toContainText('Listed');
  await fits(seller);
  await login(buyer);await store(buyer);const start=await snapshot(buyer);
  await click(buyer,'browse');await fits(buyer);await click(buyer,'detail');
  await expect(buyer.locator('.caption')).toContainText('Recorded global pack pulls');
  await click(buyer,'buy');await recoverTrade(buyer,'buy');
  await expect(buyer.locator('.store-alert')).toContainText('Purchased');
  const sold=await snapshot(seller),received=await snapshot(buyer);
  expect(sold.wallet.available).toBe(before.wallet.available+1);
  expect(received.wallet.available).toBe(start.wallet.available-1);
  expect(received.market.prices[id].pulls).toBe(start.market.prices[id].pulls);
  await buyer.locator('[data-go=manage][data-id="'+id+'"]').tap();
  await click(buyer,'quick');await fits(buyer);await recoverTrade(buyer,'quick');
  await expect(buyer.locator('.store-alert')).toContainText('Quick Sell complete');
  expect((await snapshot(buyer)).wallet.available).toBe(received.wallet.available+received.market.prices[id].quick);
 }finally{await seller.close();await buyer.close()}
});

test('market quantity, price hint and return from an unaffordable listing',async({browser,baseURL})=>{
 const page=await browser.newPage({baseURL,viewport:{width:375,height:667},isMobile:true,hasTouch:true});
 const id='frank-on-wheels',click=go=>page.locator('[data-go="'+go+'"]').first().tap();
 try{
  await login(page);
  // Presentation-only fixture. Settlement is exercised against the DB above.
  await page.route('**/api/social?action=avatar-store',async route=>{
   const data=await (await route.fetch()).json();
   data.avatar={kind:'preset',id};data.owned=[{id,copies:3,shiny:false}];
   // Match the mocked collection even if earlier pack openings added other avatars.
   for(const price of Object.values(data.market.prices))price.available=0;
   data.market.prices[id].available=3;
   data.market.listings=[{key:'preview',id,price:data.wallet.available+1,mine:false,sold:false}];
   await route.fulfill({json:data});
  });
  await store(page);await click('browse');await click('detail');
  await expect(page.locator('[data-go=buy]')).toBeDisabled();
  const earn=page.locator('[data-go=earn]'),back=page.locator('[data-go=browse]');
  expect((await back.boundingBox()).y).toBeGreaterThan((await earn.boundingBox()).y);
  await click('earn');await expect(page.locator('[data-games]')).toBeVisible();await click('detail');
  await expect(page.locator('.hero h2')).toHaveText('Frank on Wheels');
  await page.locator('.store-nav [data-view=collection]').tap();
  const frank=page.locator('[data-go=manage][data-id="'+id+'"]');
  await expect(frank).toBeEnabled();
  await frank.tap();await click('price');
  const field=page.locator('#price');
  await expect(field).toHaveAttribute('placeholder','Suggested · 165');await expect(field).toHaveValue('');
  await field.fill('224');await click('plus');await expect(page.locator('.fallback')).toHaveCount(0);
  await click('plus');await expect(page.locator('.fallback')).toBeVisible();
  await expect(page.getByLabel('Increase quantity')).toBeDisabled();
  await expect(page.locator('#total')).toContainText('672 XP');
  await click('minus');await expect(page.locator('.fallback')).toHaveCount(0);
  await click('review');await expect(page.locator('.ledger')).toContainText('448 XP');
  expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
 }finally{await page.close()}
});

test('a lost unsent trade stays with its account and fails closed after an equip change',async({page})=>{
 await login(page,'sam@example.invalid');await store(page);
 await page.locator('.store-nav [data-view=collection]').click();
 await page.locator('[data-go=manage]').first().click();
 await page.locator('[data-go=quick]').click();
 const route='**/api/social?action=avatar-market',retry=page.locator('[data-retry-trade]');
 const before=await snapshot(page);
 await page.route(route,r=>r.abort('failed'),{times:1});
 await page.locator('[data-go=commit]').click();await expect(retry).toBeVisible();
 // Simulate a different device changing the profile before the retry.
 await page.evaluate(version=>GoFigureSocial.api('avatar-store-equip',{method:'POST',data:{id:'cool-globe',shiny:false,version}}),before.avatarVersion);
 async function switchTo(email){
  await page.evaluate(()=>{void GoFigureSocial.signOut()});await page.waitForURL('/');
  await login(page,email);await page.goto('/profile/store/');
 }
 await switchTo('alex@example.invalid');
 await expect(page.locator('[data-pack=common]')).toBeVisible();await expect(retry).toHaveCount(0);
 await switchTo('sam@example.invalid');await expect(retry).toBeVisible();await retry.click();
 await expect(page.locator('.store-alert')).toContainText('collection changed');
 await expect(retry).toHaveCount(0);
 const after=await snapshot(page);
 expect(after.wallet).toEqual(before.wallet);expect(after.owned).toEqual(before.owned);
 await page.reload();await expect(page.locator('[data-pack=common]')).toBeVisible();
});
