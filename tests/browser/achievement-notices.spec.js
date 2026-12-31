const{test,expect}=require('@playwright/test');
async function fixture(page,{pending=['hat-trick'],active=false,privatePrize=null,firstCheckGate=null,rarity,podium=[],onPodiumAck=()=>{}}={}){
 let unread=[...pending],rewards=[...podium],acks=[],checks=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/notice-test/',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/game-menu.css"><link rel="stylesheet" href="/achievements.css"><body class="game-hub"><header class="hub-mast hub-shell"><a class="hub-brand" href="/">Go Figure</a></header><main class="hub-shell" ${active?'id="game"':''}><h1>${active?'Round 4 of 5':'Today’s games'}</h1><button id="finish" style="min-height:44px" onclick="this.parentElement.innerHTML='<section class=results><h2>39 / 60</h2></section>'">See score</button></main><script>window.__events=[];window.__listeners=[];window.GoFigureAnalytics={track:(...args)=>__events.push(args)};window.GoFigureSocial={enabled:true,ready:Promise.resolve(),user:{id:'fixture'},subscribe:fn=>__listeners.push(fn),api:async(action,options={})=>{const r=await fetch('/api/social?action='+action,{method:options.method||'GET',body:options.data?JSON.stringify(options.data):undefined});if(!r.ok)throw Error('offline');return r.json()}};window.__emit=e=>__listeners.forEach(fn=>fn(e));</script><script src="/achievements.js" defer></script><script src="/achievement-notices.js" defer></script>`}));
 await page.route('**/api/social?*',async r=>{const action=new URL(r.request().url()).searchParams.get('action');if(action==='acknowledge-prize'){privatePrize=null;return r.fulfill({json:{ok:true}});}if(action==='achievement-notices'){const {ids,podiumDays=[]}=r.request().postDataJSON();acks.push(ids);if(podiumDays.length){onPodiumAck(podiumDays);rewards=rewards.filter(item=>!podiumDays.includes(item.day));}unread=unread.filter(id=>!ids.includes(id));return r.fulfill({json:{unseen:unread}});}const snapshot=[...unread];checks++;if(firstCheckGate&&checks===1)await firstCheckGate;return r.fulfill({json:{wins:3,unseen:snapshot,privatePrize,podiumRewards:rewards,...(rarity?{rarity}:{})}});});
 await page.goto('/notice-test/');return {acks,errors,get checks(){return checks;},setPending:ids=>unread=ids};
}
for(const width of [320,390,1280])for(const batch of [false,true])test(`first ever 60/60 has its own celebration at ${width}px, batch=${batch}`,async({page})=>{
 await page.setViewportSize({width,height:760});const f=await fixture(page,{pending:batch?['clean-sweep','first-to-sixty','nailed-it','full-house']:['first-to-sixty']});
 const dialog=page.getByRole('dialog',{name:'First to Sixty',exact:true});await expect(dialog).toBeVisible();await expect(dialog.locator('.achievement-notice-art [data-badge="first-to-sixty"]')).toBeVisible();await expect(dialog).toContainText('First ever 60/60');await expect(dialog).toContainText('Ultra Legendary');await expect(dialog).toContainText('There. Now we know it’s possible.');
 if(batch)await expect(dialog.locator('.achievement-notice-list')).toContainText('Also earned: Clean Sweep, Nailed It and 1 more');
 expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 if(width===390)await page.screenshot({path:`outputs/perfect-day/first-to-sixty-${batch?'batch':'single'}-390.png`});
 await dialog.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks.length).toBe(1);expect(f.acks[0]).toContain('first-to-sixty');
});
for(const id of ['plus-one','still-looks-good','any-movement','just-being-thorough'])test('new private badge celebrates '+id,async({page})=>{
 await page.setViewportSize({width:320,height:700});const f=await fixture(page,{pending:id==='plus-one'?[id]:[]});
 if(id!=='plus-one'){await expect.poll(()=>f.checks).toBeGreaterThan(0);f.setPending([id]);await page.evaluate(()=>__emit({type:'achievement_activity'}));}
 const d=page.locator('.achievement-notice');await expect(d).toBeVisible();await expect(d.locator('[data-badge="'+id+'"]')).toBeVisible();
 expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 if(id==='still-looks-good')await page.screenshot({path:'outputs/achievement-mockups/still-looks-good-320.png'});
 await d.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks).toEqual([[id]]);
});
for(const id of ['first-one-down','branching-out','back-again'])test('starter celebration uses its own badge: '+id,async({page})=>{
 await page.setViewportSize({width:320,height:700});const f=await fixture(page,{pending:[id]});
 const notice=page.locator('.achievement-notice');await expect(notice).toBeVisible();await expect(notice.locator('[data-badge="'+id+'"]')).toBeVisible();
 expect(await notice.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 if(id==='first-one-down')await page.screenshot({path:'outputs/achievement-mockups/first-one-down-320.png'});
 await notice.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks).toEqual([[id]]);
});
for(const width of [320,390,1280])test(`a delayed Global award has a private earned moment at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:760});const f=await fixture(page);const dialog=page.getByRole('dialog',{name:'Hat Trick'});await expect(dialog).toBeVisible();await expect(dialog).toContainText('We’re going to hear about this, aren’t we?');await expect(dialog.getByRole('button',{name:'Nice!',exact:true})).toBeFocused();expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);if(width===390)await page.screenshot({path:'outputs/achievement-mockups/achievement-moment-390.png'});await dialog.getByRole('button',{name:'Nice!',exact:true}).click();await expect(dialog).not.toBeVisible();await expect.poll(()=>f.acks).toEqual([['hat-trick']]);await page.reload();await page.waitForTimeout(650);await expect(page.locator('.achievement-notice')).toHaveCount(0);expect(f.errors).toEqual([]);
});
test('multiple new badges arrive in one moment and honor reduced motion',async({page})=>{await page.setViewportSize({width:390,height:760});await page.emulateMedia({reducedMotion:'reduce'});const f=await fixture(page,{pending:['getting-going','weekly-regular','nailed-it','full-house']});const d=page.getByRole('dialog',{name:'New achievements'});await expect(d).toBeVisible();await expect(d).toContainText('4 achievement updates');await expect(d).toContainText('And 1 more');expect(await d.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);await page.screenshot({path:'outputs/achievement-mockups/achievement-batch-390.png'});await page.keyboard.press('Escape');await expect(d).not.toBeVisible();expect(f.acks[0]).toHaveLength(4);});
test('a pending award waits through active play and appears at the score',async({page})=>{await fixture(page,{active:true});await page.waitForTimeout(900);await expect(page.locator('.achievement-notice')).toHaveCount(0);await page.getByRole('button',{name:'See score'}).click();await expect(page.getByRole('dialog',{name:'Hat Trick'})).toBeVisible();});
test('a freshly saved result triggers a new celebration without a page reload',async({page})=>{const f=await fixture(page,{pending:[],active:true});await page.waitForTimeout(500);f.setPending(['full-house']);await page.getByRole('button',{name:'See score'}).click();await page.evaluate(()=>__emit({type:'result_saved',status:'accepted'}));await page.waitForTimeout(350);await expect(page.locator('.achievement-notice')).toHaveCount(0);await expect(page.getByRole('dialog',{name:'Full House'})).toBeVisible();});
test('awards wait for an existing dialog and are cleared if the account signs out',async({page})=>{await fixture(page,{active:true});await page.evaluate(()=>{const d=document.createElement('dialog');d.id='account-dialog';d.innerHTML='<p>Your account</p>';document.body.append(d);d.showModal();document.querySelector('#game').innerHTML='<section class="results">Score</section>';});await page.waitForTimeout(900);await expect(page.locator('.achievement-notice')).toHaveCount(0);await page.evaluate(()=>{GoFigureSocial.user=null;__emit();document.querySelector('#account-dialog').close();});await page.waitForTimeout(900);await expect(page.locator('.achievement-notice')).toHaveCount(0);});
test('failed acknowledgment can be retried and the close control never traps the player',async({page})=>{const f=await fixture(page);await page.route('**/api/social?action=achievement-notices',r=>r.fulfill({status:503,json:{error:'offline'}}));const d=page.getByRole('dialog',{name:'Hat Trick'});await expect(d).toBeVisible();await d.getByRole('button',{name:'Nice!',exact:true}).click();await expect(d.getByRole('status')).toContainText('Couldn’t save that. Try again.');await d.getByRole('button',{name:'Close achievement notice'}).click();await expect(d).not.toBeVisible();expect(f.errors).toEqual([]);});
test('a result saved during the initial check triggers a fresh check rather than losing its award',async({page})=>{let release;const gate=new Promise(resolve=>release=resolve);const f=await fixture(page,{pending:[],firstCheckGate:gate});f.setPending(['full-house']);await page.evaluate(()=>__emit({type:'result_saved',status:'accepted'}));release();await expect(page.getByRole('dialog',{name:'Full House',exact:true})).toBeVisible();expect(f.checks).toBeGreaterThanOrEqual(2);});
test('the close control remains available while acknowledgment is pending',async({page})=>{const f=await fixture(page);let release;const gate=new Promise(resolve=>release=resolve);await page.route('**/api/social?action=achievement-notices',async r=>{await gate;return r.fulfill({json:{unseen:[]}});});const d=page.getByRole('dialog',{name:'Hat Trick'});await expect(d).toBeVisible();await d.getByRole('button',{name:'Nice!',exact:true}).click();await expect(d.getByRole('button',{name:'Close achievement notice'})).toBeEnabled();await d.getByRole('button',{name:'Close achievement notice'}).click();await expect(d).not.toBeVisible();release();await page.waitForTimeout(150);expect(f.errors).toEqual([]);});
test('View achievements acknowledges the batch before opening the private profile',async({page})=>{const f=await fixture(page);await page.route('**/profile/',r=>r.fulfill({contentType:'text/html',body:'<h1>Your profile</h1>'}));const d=page.getByRole('dialog',{name:'Hat Trick'});await expect(d).toBeVisible();await d.getByRole('button',{name:'View achievements',exact:true}).click();await expect(page).toHaveURL(/\/profile\/$/);await expect.poll(()=>f.acks).toEqual([['hat-trick']]);});
test('several earned tiers of one badge become one level-up moment',async({page})=>{const f=await fixture(page,{pending:['repeat-performance','repeat-performance-level-10','repeat-performance-level-25']});const d=page.getByRole('dialog',{name:'Repeat Performance · Level 3',exact:true});await expect(d).toBeVisible();await expect(d).toContainText('Achievement leveled up');await expect(d).toContainText('Get 25 perfect scores');await d.getByRole('button',{name:'Nice!',exact:true}).click();await expect(d).not.toBeVisible();expect(f.acks[0]).toHaveLength(3);});
test('a funny award uses its own badge and stays readable on a small phone',async({page})=>{await page.setViewportSize({width:320,height:640});const f=await fixture(page,{pending:['late-bloomer']});const d=page.getByRole('dialog',{name:'Late Bloomer',exact:true});await expect(d).toBeVisible();await expect(d.locator('[data-badge="late-bloomer"]')).toBeVisible();await expect(d).toContainText('Apparently the first three rounds were practice.');expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await d.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks).toEqual([['late-bloomer']]);});
for(const interaction of ['expanded leaderboard','typing'])test('an achievement waits while the user is '+interaction,async({page})=>{let release;const gate=new Promise(resolve=>release=resolve);await fixture(page,{pending:['peaked-early'],firstCheckGate:gate});await page.evaluate(interaction=>{if(interaction==='typing'){const input=document.createElement('input');input.id='audit-input';document.body.append(input);input.focus();}else{const board=document.createElement('section');board.className='leaderboard-expanded';board.textContent='Leaderboard';document.body.append(board);}},interaction);release();await page.waitForTimeout(1100);await expect(page.locator('.achievement-notice')).toHaveCount(0);await page.evaluate(()=>{document.querySelector('.leaderboard-expanded')?.remove();document.querySelector('#audit-input')?.blur();});await expect(page.getByRole('dialog',{name:'Peaked Early',exact:true})).toBeVisible();});

for(const id of ['extra-credit','i-was-done','branching-out-level-4','branching-out-level-6','top-billing','other-way-round','credits','full-set','range','medal-drawer'])test('new category award celebrates '+id,async({page})=>{
 await page.setViewportSize({width:320,height:700});await page.emulateMedia({reducedMotion:'reduce'});
 const f=await fixture(page,{pending:[id]});const award=require('../../dist/achievements').lookup(id);
 const notice=page.locator('.achievement-notice');await expect(notice).toBeVisible();
 await expect(notice.locator('h2')).toHaveText(award.name);
 if(['top-billing','other-way-round'].includes(id))await notice.screenshot({path:'outputs/leaderboard-score-details/'+id+'.png'});
 await expect(notice.locator('#new-achievement-description')).toHaveText(award.description);
 if(require('../../dist/achievements').isHidden(id)){await expect(notice).toContainText('Hidden achievement unlocked');await expect(notice.getByText(award.unlock,{exact:true})).toHaveCount(0);}
 else await expect(notice).toContainText(award.unlock);
 expect(await notice.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 if(id==='extra-credit'||id==='i-was-done')await page.screenshot({path:`outputs/six-achievements/${id}-notice-320.png`});
 await notice.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks).toEqual([[id]]);
});

test('a badge waits while someone compares inline game scores',async({page})=>{
 let release;const gate=new Promise(resolve=>release=resolve);await fixture(page,{pending:['top-billing'],firstCheckGate:gate});await page.evaluate(()=>{const b=document.createElement('button');b.className='leaderboard-score-toggle';b.setAttribute('aria-expanded','true');document.body.append(b);});release();await page.waitForTimeout(1000);await expect(page.locator('.achievement-notice')).toHaveCount(0);await page.evaluate(()=>document.querySelector('.leaderboard-score-toggle').setAttribute('aria-expanded','false'));await expect(page.getByRole('dialog',{name:'Top Billing',exact:true})).toBeVisible();
});

for(const batch of [false,true])test('earned notices show rarity without changing acknowledgment or hidden rules: '+batch,async({page})=>{
 await page.setViewportSize({width:320,height:700});const f=await fixture(page,{pending:batch?['hat-trick','peaked-early']:['hat-trick'],rarity:{population:1000,counts:{'hat-trick':10,'peaked-early':80}}});const d=page.locator('.achievement-notice');await expect(d).toBeVisible();await expect(d.locator('.achievement-rarity')).toHaveText(batch?['Legendary','Rare']:['Legendary']);await expect(d).not.toContainText('Ace rounds 1–3');expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);if(!batch)await d.screenshot({path:'outputs/achievement-rarity/notice-320.png'});await d.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks.length).toBe(1);expect(f.acks[0]).toHaveLength(batch?2:1);
});

for(const width of [320,390,1280])for(const id of ['santas-nice-list','santas-naughty-list','waiting-up-for-santa','ball-drop-2027'])test(`seasonal celebration ${id} fits ${width}px and uses its own copy`,async({page})=>{
 await page.setViewportSize({width,height:760});const award=require('../../dist/achievements').lookup(id),f=await fixture(page,{pending:[id]});const dialog=page.getByRole('dialog',{name:award.name,exact:true});await expect(dialog).toBeVisible();await expect(dialog.locator(`[data-badge="${id}"]`)).toBeVisible();await expect(dialog).toContainText(award.description);await expect(dialog).not.toContainText('First ever 60/60');if(award.exclusive){await expect(dialog).toContainText(award.noticeLabel);await expect(dialog).toContainText('Ultra Legendary');}
 expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);if(width===390)await page.screenshot({path:`outputs/seasonal/notice-${id}.png`});await dialog.getByRole('button',{name:'Nice!',exact:true}).click();await expect.poll(()=>f.acks.length).toBe(1);expect(f.acks[0]).toEqual([id]);expect(f.errors).toEqual([]);
});
test('Christmas first finisher leads a batch without losing the ordinary holiday badge',async({page})=>{
 await fixture(page,{pending:['first-one-down','santas-nice-list','waiting-up-for-santa']});const dialog=page.getByRole('dialog',{name:'Waiting up for Santa'});await expect(dialog).toContainText('Also earned: First One Down, Santa’s Nice List');await expect(dialog).not.toContainText('First ever 60/60');await dialog.getByRole('button',{name:'Nice!',exact:true}).click();await expect(dialog).toHaveCount(0);
});

test('a podium reward is already credited and shown once, after an active puzzle',async({page})=>{
 const yesterday=new Date(Date.now()-36*60*60*1000).toISOString().slice(0,10), seen=[];
 const f=await fixture(page,{active:true,pending:[],podium:[{day:yesterday,rank:1,xp:500}],onPodiumAck:days=>seen.push(days)});
 await expect.poll(()=>f.checks).toBeGreaterThan(0);
 await expect(page.locator('.achievement-notice')).toHaveCount(0);
 await page.getByRole('button',{name:'See score'}).click();
 const dialog=page.getByRole('dialog',{name:'+500 XP',exact:true});await expect(dialog).toBeVisible();
 await expect(dialog).toContainText('1st place');
 await expect(dialog).toContainText('Added to your lifetime and available XP.');
 await expect(dialog.getByRole('button',{name:'Nice!'})).toBeFocused();
 await dialog.getByRole('button',{name:'Nice!'}).click();
 await expect.poll(()=>seen).toEqual([[yesterday]]);
 await expect(dialog).toHaveCount(0);
 await page.reload();
 await expect.poll(()=>f.checks).toBeGreaterThan(1);
 await expect(page.locator('.achievement-notice')).toHaveCount(0);
 expect(f.errors).toEqual([]);
});

test('podium and badge modals share one slot and restore keyboard focus',async({page})=>{
 const yesterday=new Date(Date.now()-36*60*60*1000).toISOString().slice(0,10);
 const f=await fixture(page,{pending:['hat-trick'],podium:[{day:yesterday,rank:2,xp:300}]});
 const podium=page.getByRole('dialog',{name:'+300 XP',exact:true});
 await expect(podium).toBeVisible();await expect(podium).toContainText('2nd place');
 await expect(page.locator('dialog[open]')).toHaveCount(1);
 await expect(podium.getByRole('button',{name:'Nice!'})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(podium).toHaveCount(0);
 const badge=page.getByRole('dialog',{name:'Hat Trick'});
 await expect(badge).toBeVisible();await expect(page.locator('dialog[open]')).toHaveCount(1);
 await badge.getByRole('button',{name:'Nice!'}).click();
 await expect(page.locator('dialog[open]')).toHaveCount(0);
 await expect.poll(()=>f.acks).toEqual([[],['hat-trick']]);
 expect(f.errors).toEqual([]);
});
test('a nonwinner does not get a podium modal',async({page})=>{
 const f=await fixture(page,{pending:[]});
 await expect.poll(()=>f.checks).toBeGreaterThan(0);
 await page.waitForTimeout(700);
 await expect(page.locator('dialog[open]')).toHaveCount(0);
 expect(f.acks).toEqual([]);
});

test('an earned picture waits for the game, then yields to podium and badge notices',async({page})=>{
 await page.setViewportSize({width:320,height:640});
 await page.emulateMedia({reducedMotion:'reduce'});
 const privatePrize={heading:'Winner',name:'Example',picture:'data:image/png;base64,'};
 const f=await fixture(page,{active:true,privatePrize,podium:[{day:new Date(Date.now()-86400000).toISOString().slice(0,10),rank:1,xp:500}]});
 await expect.poll(()=>f.checks).toBeGreaterThan(0);
 await page.waitForTimeout(850);
 const visible=page.locator('dialog[open]');
 await expect(visible).toHaveCount(0);
 await page.locator('#finish').click();
 await expect(visible).toHaveCount(1);
 await expect(visible).toContainText('Winner');
 expect(await visible.evaluate(d=>d.scrollWidth<=d.clientWidth&&d.scrollHeight<=d.clientHeight)).toBe(true);
 await page.keyboard.press('Escape');
 await expect(visible).toHaveCount(1);
 await expect(visible).toContainText('+500 XP');
 await visible.getByRole('button',{name:'Nice!'}).click();
 await expect(visible).toHaveCount(1);
 await expect(visible).toContainText('Hat Trick');
});

test('returning players get a single notice for the whole new collection',async({page})=>{
 const pending=require('../../dist/achievements').definitions.slice(58).map(a=>a.id);
 await page.setViewportSize({width:320,height:650});
 const f=await fixture(page,{pending});
 const d=page.getByRole('dialog',{name:'New achievements'});
 await expect(d).toBeVisible();await expect(d).toContainText('And 28 more');
 expect(await d.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true);
 await d.getByRole('button',{name:'Nice!'}).click();
 await expect.poll(()=>f.acks).toEqual([pending]);
 await expect(page.locator('dialog[open]')).toHaveCount(0);
});
