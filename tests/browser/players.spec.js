const {test,expect}=require('@playwright/test');
test.use({video:{mode:process.env.GF_RECORD_VIDEO?'on':'off',size:{width:390,height:780}}});
const id='74000000-0000-4000-8000-000000000001',requestId='74000000-0000-4000-8000-000000000002';
async function fixture(page,{sharing=true,pending=true,summary,stats,xpStart=90}={}){
 const calls=[],errors=[];let xp=xpStart,relationship=pending?'incoming':'none';page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/players-test/',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html data-look="arcade"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/game-menu.css"><link rel="stylesheet" href="/achievements.css"><link rel="stylesheet" href="/players.css"><link rel="stylesheet" href="/avatars.css"><body class="game-hub"><header class="hub-mast hub-shell"><a class="hub-brand" href="/">Go Figure</a></header><main id="game" class="hub-shell"><button data-player-id="${id}">Maya</button></main><script>window.__listeners=[];window.GoFigureSocial={enabled:true,ready:Promise.resolve(),user:{id:'owner'},subscribe:fn=>__listeners.push(fn),api:async(action,options={})=>{const q=new URLSearchParams({action,...options.query});const r=await fetch('/api/social?'+q,{method:options.method||'GET',body:options.data?JSON.stringify(options.data):undefined});if(!r.ok)throw Error('Could not connect. Try again.');return r.json()}};window.__emit=e=>__listeners.forEach(fn=>fn(e));</script><script src="/games.js" defer></script><script src="/avatars.js" defer></script><script src="/achievements.js" defer></script><script src="/achievement-notices.js" defer></script><script src="/players.js" defer></script>`}));
 await page.route('**/api/social?*',r=>{const q=new URL(r.request().url()).searchParams,action=q.get('action'),data=r.request().postData()?r.request().postDataJSON():{};calls.push({action,data});let result={};
 if(action==='achievements')result=stats||{};
 if(action==='player-settings')result={playerId:id,sharing,email:true};
 if(action==='player-profile')result={playerId:id,name:'Maya',relationship,requestId,sharing,achievements:sharing?['first-one-down','peaked-early']:[],experience:{xp,level:1+Math.floor(xp/100)},...(summary?{profileStats:summary}:{})};
 if(action==='player-search')result=q.get('q').toLowerCase().includes('ma')?[{playerId:id,name:'Maya',relationship}]:[];
 if(action==='friend-inbox')result={incoming:relationship==='incoming'?[{id:requestId,playerId:id,name:'Maya'}]:[],outgoing:relationship==='outgoing'?[{id:requestId,playerId:id,name:'Maya'}]:[]};
 if(action==='friend-request'){relationship='outgoing';result={relationship};}
 if(action==='friend-respond'){relationship=data.decision==='accept'?'friends':'none';result={};}
 return r.fulfill({json:result});});
 await page.goto('/players-test/');await expect(page.getByRole('button',{name:'Friend requests',exact:false})).toBeVisible();
 return {calls,errors,setXp:v=>xp=v};
}
for(const width of [320,390,1280])test('requests can be accepted and earned profiles fit '+width,async({page})=>{
 await page.setViewportSize({width,height:780});const f=await fixture(page);
 await page.getByRole('button',{name:'Friend requests, 1 pending',exact:true}).click();const d=page.getByRole('dialog',{name:'Friend requests',exact:true});await expect(d.getByText('Maya',{exact:true})).toBeVisible();expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 if(width===390)await page.screenshot({path:'outputs/player-network/requests-390.png'});
 await d.getByRole('button',{name:'Accept',exact:true}).click();await expect(d.getByRole('status')).toHaveText('Friend added.');await page.keyboard.press('Escape');await page.locator('#game [data-player-id]').click();const profile=page.getByRole('dialog',{name:'Maya',exact:true});await expect(profile).toContainText('Friends');await expect(profile.locator('.player-earned article')).toHaveCount(2);await expect(profile).not.toContainText('Progress');expect(await profile.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 if(width===390)await page.screenshot({path:'outputs/player-network/profile-390.png'});expect(f.errors).toEqual([]);
});
test('name search sends one request and private badges stay hidden',async({page})=>{const f=await fixture(page,{pending:false,sharing:false});await page.getByRole('button',{name:'Find players',exact:true}).click();const d=page.getByRole('dialog',{name:'Find players'});await d.getByRole('searchbox').fill('May');await expect(d.getByRole('button',{name:'Maya',exact:true})).toBeVisible();await d.getByRole('button',{name:'Add friend',exact:true}).click();await expect(d.getByRole('button',{name:'Request sent',exact:true})).toBeDisabled();await d.getByRole('button',{name:'Request sent',exact:true}).hover();await expect(d.getByRole('button',{name:'Request sent',exact:true})).toHaveCSS('color','rgb(35, 57, 189)');expect(f.calls.filter(c=>c.action==='friend-request')).toHaveLength(1);await d.getByRole('button',{name:'Maya',exact:true}).click();const p=page.getByRole('dialog',{name:'Maya'});await expect(p).toContainText('Achievements are private.');await expect(p.locator('.player-earned article')).toHaveCount(0);});
test.describe('XP reward preview',()=>{
for(const reducedMotion of ['no-preference','reduce'])test('XP counts up once at the score without a blocking popup: '+reducedMotion,async({page})=>{await page.setViewportSize({width:390,height:780});await page.emulateMedia({reducedMotion});const f=await fixture(page);await page.addStyleTag({url:'/game.css'});await page.addStyleTag({url:'/arcade.css'});await page.evaluate(()=>{document.body.classList.remove('game-hub');document.querySelector('.hub-mast').style.color='var(--paper)';document.querySelector('.hub-brand').style.color='var(--paper)';document.querySelector('.player-tools')?.remove();document.querySelector('#game').className='shell';});await expect.poll(()=>f.calls.filter(c=>c.action==='player-profile').length).toBe(1);f.setXp(140);await page.evaluate(()=>{document.querySelector('#game').innerHTML='<section class="results"><div class="scorecard-top"><h2 class="scorecard-total">12 / 15</h2><p class="scorecard-heading">Well played</p></div><p>World · Today</p><div class="controls"><button type="button">Next game</button></div></section>';__emit({type:'result_saved',status:'accepted',owner:'owner'});});const gain=page.locator('.player-xp-gain');await expect(gain).toBeVisible();await expect(gain).toContainText('+50 XP');await expect(gain.locator('[data-xp-count]')).toHaveText('140');await expect(gain).toContainText('Level up!');await expect(page.getByRole('dialog')).toHaveCount(0);if(reducedMotion==='no-preference')await page.screenshot({path:'outputs/player-network/xp-gain.png'});await page.evaluate(()=>__emit({type:'result_saved',status:'accepted',owner:'owner'}));await expect(gain).toHaveCount(1);expect(f.errors).toEqual([]);if(reducedMotion==='no-preference'&&page.video()){await page.waitForTimeout(600);const video=page.video();await page.close();await video.saveAs('outputs/player-network/xp-count-up.webm');}});
});
test('sign-out clears notification counts and ignores a late inbox reply',async({page})=>{await fixture(page);let release;const gate=new Promise(r=>release=r);await page.route('**/api/social?action=friend-inbox',async r=>{await gate;return r.fulfill({json:{incoming:[{id:requestId,playerId:id,name:'Previous account'}],outgoing:[]}});});await page.evaluate(()=>{GoFigurePlayers.refresh({force:true});GoFigureSocial.user=null;__emit();});release();await expect(page.locator('.player-tools')).toBeHidden();await expect(page.getByRole('dialog')).toHaveCount(0);});

test('a failed inbox refresh offers retry instead of presenting stale requests',async({page})=>{await fixture(page);await page.route('**/api/social?action=friend-inbox',r=>r.fulfill({status:503,json:{error:'Offline'}}));await page.getByRole('button',{name:'Friend requests, 1 pending',exact:true}).click();const d=page.getByRole('dialog',{name:'Friend requests',exact:true});await expect(d.getByRole('button',{name:'Try again',exact:true})).toBeVisible();await expect(d.locator('.player-list')).toHaveCount(0);});

test('public hidden achievements show a subtitle and italic hint without unlock methods',async({page})=>{await fixture(page,{sharing:true,pending:false});await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya'}),hidden=d.locator('.is-hidden-achievement');await expect(hidden.getByRole('heading',{name:'Peaked Early',exact:true})).toBeVisible();await expect(hidden.locator('p')).toHaveText(require('../../dist/achievements').lookup('peaked-early').description);await expect(hidden.locator('small em')).toHaveText('Hidden achievement · Find it to unlock it');await expect(hidden.locator('small em')).toHaveCSS('font-style','italic');await expect(hidden).not.toContainText(require('../../dist/achievements').lookup('peaked-early').unlock);await expect(hidden.locator('[data-badge="peaked-early"]')).toBeVisible();await page.screenshot({path:'outputs/player-network/local-hidden-public-profile.png'});});

for(const width of [320,390,1280])test('pending profile keeps cancellation secondary and usable at '+width,async({page})=>{
 await page.setViewportSize({width,height:600});const f=await fixture(page,{pending:false});await page.getByRole('button',{name:'Find players',exact:true}).click();const search=page.getByRole('dialog',{name:'Find players'});await search.getByRole('searchbox').fill('Maya');await search.getByRole('button',{name:'Add friend',exact:true}).click();await search.getByRole('button',{name:'Maya',exact:true}).click();const profile=page.getByRole('dialog',{name:'Maya',exact:true}),cancel=profile.getByRole('button',{name:'Cancel request',exact:true});await expect(profile.getByText('Request sent',{exact:true})).toBeVisible();await expect(cancel).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');expect((await cancel.boundingBox()).height).toBeGreaterThanOrEqual(44);expect(await profile.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await cancel.click();await expect(page.getByRole('dialog',{name:'Maya',exact:true}).getByRole('button',{name:'Add friend',exact:true})).toBeVisible();expect(f.calls.filter(c=>c.action==='friend-respond')).toEqual([{action:'friend-respond',data:{id:requestId,decision:'cancel'}}]);expect(f.errors).toEqual([]);
});

test('the hidden completion badge shows its subtitle without the unlock method on another profile',async({page})=>{
 await fixture(page,{sharing:true,pending:false});await page.route('**/api/social?action=player-profile*',r=>r.fulfill({json:{playerId:id,name:'Maya',relationship:'none',sharing:true,achievements:['extra-credit','i-was-done','branching-out-level-6'],experience:{xp:1200,level:13}}}));
 await page.locator('#game [data-player-id]').click();const profile=page.getByRole('dialog',{name:'Maya',exact:true});
 const hidden=profile.locator('.is-hidden-achievement');await expect(hidden.getByRole('heading',{name:'I Was Done',exact:true})).toBeVisible();await expect(hidden.locator('p')).toHaveText('You were given permission to leave.');await expect(hidden.locator('small em')).toHaveText('Hidden achievement · Find it to unlock it');
 await expect(profile.locator('[data-badge="extra-credit"]')).toBeVisible();await expect(profile.locator('[data-badge="branching-out"]')).toBeVisible();
 await expect(profile).not.toContainText('Finish all available games');
});

for(const width of [390,1280])test(`mixed public achievement rows have matching hierarchy at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});await fixture(page,{sharing:true,pending:false});
 await page.route('**/api/social?action=player-profile*',r=>r.fulfill({json:{playerId:id,name:'Maya',relationship:'friends',sharing:true,achievements:['hat-trick','so-close','full-house','late-bloomer','board-certified','plus-one'],experience:{xp:1200,level:13}}}));
 await page.locator('#game [data-player-id]').click();const profile=page.getByRole('dialog',{name:'Maya',exact:true});
 await expect(profile.locator('.player-earned article')).toHaveCount(6);
 for(const row of await profile.locator('.player-earned .is-hidden-achievement').all()){await expect(row.locator('p')).not.toBeEmpty();await expect(row.locator('small em')).toHaveText('Hidden achievement · Find it to unlock it');await expect(row).toHaveCSS('align-items','start');}
 expect(await profile.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await page.screenshot({path:`outputs/hidden-profiles/public-${width}.png`,fullPage:true});
});

test('your own leaderboard profile card explains earned hidden badges',async({page})=>{
 await fixture(page,{sharing:true,pending:false});await page.route('**/api/social?action=player-profile*',r=>r.fulfill({json:{playerId:id,name:'Maya',relationship:'self',sharing:true,achievements:['i-was-done'],experience:{xp:1200,level:13}}}));
 await page.locator('#game [data-player-id]').click();const profile=page.getByRole('dialog',{name:'Maya',exact:true}),award=require('../../dist/achievements').lookup('i-was-done');
 await expect(profile.locator('.is-hidden-achievement small')).toHaveText(award.unlock);await expect(profile.locator('.is-hidden-achievement p')).toHaveText(award.description);await expect(profile).not.toContainText('Find it to unlock it');
});

for(const width of [320,390,1280])test(`public profile shows aggregate stats without achievement progress at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:780});await fixture(page,{pending:false,xpStart:1850,summary:{mostPlayed:['country','nfl'],bestGlobalRank:2,bestDayScore:56,longestStreak:12,gamesPlayed:86,perfectGames:9}});
 await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya',exact:true});await expect(d.locator('.player-experience')).toHaveText('Level 19 · 1,850 XP');await expect(d.locator('.player-summary')).toContainText('World, NFL');await expect(d.locator('.player-summary dd')).toHaveText(['World, NFL','#2','56/60','12 days','86','9']);await expect(d.locator('.player-earned')).not.toContainText('progress');expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await page.screenshot({path:`outputs/player-summary/profile-${width}.png`});
 await page.keyboard.press('Escape');await expect(d).not.toBeVisible();
});
test('new player has no made-up favorite or best score, and a zero best score stays visible',async({page})=>{
 await fixture(page,{pending:false,sharing:false,xpStart:0,summary:{mostPlayed:[],bestDayScore:null,longestStreak:0,gamesPlayed:0,perfectGames:0}});await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya',exact:true});await expect(d.locator('.player-summary dd')).toHaveText(['—','—','—','0 days','0','0']);await expect(d).toContainText('Achievements are private.');
});
test('consecutive progress resets on the profile while earned awards and lifetime wins remain',async({page})=>{
 await fixture(page);await page.evaluate(()=>{const fresh={bestStreak:2,currentStreak:0,winStreak:2,currentWinStreak:0,wins:2},active={...fresh,currentStreak:1,currentWinStreak:1};window.__achievementCases={reset:GoFigureAchievements.render(fresh),active:GoFigureAchievements.render(active),earned:GoFigureAchievements.render({bestStreak:8,currentStreak:0,winStreak:3,currentWinStreak:0})};document.querySelector('#game').innerHTML=__achievementCases.reset;});
 await page.locator('.achievement-collection>summary').click();const three=page.locator('.achievement-item').filter({has:page.getByRole('heading',{name:/^Three-Peat/})});await expect(three).toContainText('0 / 3');await three.screenshot({path:'outputs/player-summary/streak-reset-card.png'});await expect(page.locator('.achievement-next')).not.toContainText('Three-Peat');await page.screenshot({path:'outputs/player-summary/reset-progress.png',fullPage:true});
 await page.evaluate(()=>document.querySelector('#game').innerHTML=__achievementCases.active);await page.locator('.achievement-collection>summary').click();await expect(three).toContainText('1 / 3');await three.screenshot({path:'outputs/player-summary/streak-active-card.png'});
 await page.evaluate(()=>document.querySelector('#game').innerHTML=__achievementCases.earned);await page.locator('.achievement-collection>summary').click();await expect(three).toHaveClass(/is-earned/);await expect(three).toContainText('Earned');
});

test('a completed zero-point best day is displayed as 0/60',async({page})=>{await fixture(page,{pending:false,xpStart:100,summary:{mostPlayed:['country'],bestDayScore:0,longestStreak:1,gamesPlayed:4,perfectGames:0}});await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya',exact:true});await expect(d.locator('.player-summary dd').nth(2)).toHaveText('0/60');});

for(const width of [320,390,1280])test(`achievement rarity is readable and profiles show the least-earned badges first at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});const f=await fixture(page,{pending:false});
 await page.route('**/api/social?action=player-profile*',r=>r.fulfill({json:{playerId:id,name:'Maya',relationship:'friends',sharing:true,achievements:['first-one-down','nailed-it','full-house-level-7','peaked-early','hat-trick'],experience:{xp:1850,level:19},profileStats:{mostPlayed:['country','nfl'],bestDayScore:56,longestStreak:12,gamesPlayed:86,perfectGames:9},achievementRarity:{population:1000,counts:{'first-one-down':1000,'nailed-it':300,'full-house-level-7':15,'peaked-early':80,'hat-trick':60},updatedAt:'2026-12-15T20:00:00Z'}}}));
 await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya',exact:true});
 await expect(d.locator('.player-earned h4')).toHaveText(['Full House · Level 2','Hat Trick','Peaked Early','Nailed It','First One Down']);
 await expect(d.locator('.achievement-rarity')).toHaveText(['Legendary','Rare','Rare','Uncommon','Common']);
 await expect(d).not.toContainText('Rarest first');await expect(d.locator('.is-hidden-achievement small')).toHaveText('Hidden achievement · Find it to unlock it');await expect(d).not.toContainText('Ace rounds 1–3');
 await d.locator('.player-earned').scrollIntoViewIfNeeded();expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 for(const label of await d.locator('.achievement-rarity').all())expect(await label.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.screenshot({path:`outputs/achievement-rarity/profile-${width}.png`});
 await expect(d.getByText('About rarity',{exact:true})).toHaveCount(0);expect(f.errors).toEqual([]);
});
test('unknown rarity keeps profiles usable with no invented labels or reordering',async({page})=>{
 await fixture(page,{pending:false});await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya',exact:true});await expect(d.locator('.player-earned h4')).toHaveText(['First One Down','Peaked Early']);await expect(d.locator('.achievement-rarity')).toHaveCount(0);await expect(d.locator('.player-rarity-order')).toHaveCount(0);await expect(d.getByText('About rarity',{exact:true})).toHaveCount(0);
});
test('own achievements use the earned tier rarity and keep hidden requirements private until earned',async({page})=>{
 await page.setViewportSize({width:390,height:1000});await fixture(page);await page.addStyleTag({url:'/friends/friends.css'});await page.evaluate(()=>{const host=document.querySelector('#game');host.classList.add('friends-shell','profile-shell');host.innerHTML='<section class="friends-panel">'+GoFigureAchievements.render({completedGames:30,perfectGames:26,fullDays:8,rarity:{population:1000,counts:{'first-one-down':1000,'nailed-it':300,'full-house':800,'full-house-level-7':15,'full-house-level-30':0,'repeat-performance':250,'repeat-performance-level-25':8,'repeat-performance-level-50':0}}})+'</section>';});
 await expect(page.locator('.achievement-featured h3')).toHaveText(['Repeat Performance','Full House','Nailed It']);await expect(page.locator('.achievement-featured .achievement-rarity')).toHaveText(['Legendary','Legendary','Uncommon']);await page.locator('.achievement-collection>summary').click();const house=page.locator('.achievement-item').filter({has:page.getByRole('heading',{name:/^Full House/})});await expect(house.locator('.achievement-rarity')).toHaveText('Legendary');await expect(page.locator('#game')).not.toContainText('Peaked Early');await page.screenshot({path:'outputs/achievement-rarity/own-profile-390.png'});
});

for(const width of [320,390,1280])test(`four tied most-played categories fit beside best Global finish at ${width}px`,async({page})=>{await page.setViewportSize({width,height:844});await fixture(page,{pending:false,xpStart:1850,summary:{mostPlayed:['country','pop','nfl','mlb'],bestGlobalRank:2,bestDayScore:56,longestStreak:12,gamesPlayed:86,perfectGames:9}});await page.locator('#game [data-player-id]').click();const d=page.getByRole('dialog',{name:'Maya',exact:true});await expect(d.locator('.player-summary-favorite dd')).toHaveText('World, Pop Culture, NFL, MLB');expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);const left=await d.locator('.player-summary-favorite').boundingBox(),right=await d.locator('.player-summary dl>div').nth(1).boundingBox();expect(left.x+left.width).toBeLessThanOrEqual(right.x);await page.screenshot({path:`outputs/player-summary/four-tied-${width}.png`});});

for(const width of [320,390,1280])test('another profile explains only badges the viewer has discovered at '+width,async({page})=>{
 const a=require('../../dist/achievements');
 await page.setViewportSize({width,height:800});
 const f=await fixture(page,{pending:false,stats:{earlyPeaks:2,unseen:[]}});
 await page.route('**/api/social?action=player-profile*',r=>r.fulfill({json:{
  playerId:id,name:'Maya',relationship:'friends',sharing:true,achievements:['no-map','peaked-early','late-bloomer'],
  experience:{xp:1250,level:13},achievementRarity:{population:100,counts:{'no-map':3,'peaked-early':8,'late-bloomer':11}}
 }}));
 const open=()=>page.locator('#game [data-player-id]').click();
 await open();
 const d=page.getByRole('dialog',{name:'Maya'});
 const row=name=>d.locator('.player-earned article').filter({hasText:name});
 await expect(row('Peaked Early').locator('small')).toHaveText(a.lookup('peaked-early').unlock);
 await expect(row('Late Bloomer').locator('small em')).toHaveText('Hidden achievement · Find it to unlock it');
 await expect(d).not.toContainText(a.lookup('late-bloomer').unlock);
 await expect(row('No Map Needed').locator('small')).toHaveText(a.lookup('no-map').unlock);
 expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 if(width===390)await d.screenshot({path:'outputs/shared-badges.png'});
 await page.keyboard.press('Escape');await open();
 await expect(row('Peaked Early').locator('small')).toHaveText(a.lookup('peaked-early').unlock);
 expect(f.calls.filter(x=>x.action==='achievements')).toHaveLength(1);
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{}}));
 await page.evaluate(()=>{window.GoFigureSocial.user={id:'different'};__emit(null);});
 await open();await expect(d.locator('.is-hidden-achievement small em')).toHaveCount(2);
 await expect(d).not.toContainText(a.lookup('peaked-early').unlock);
 expect(f.errors).toEqual([]);
});

test('an open profile reflects a hidden achievement discovered during the session',async({page})=>{
 const stats={};
 await fixture(page,{pending:false,stats});
 await page.locator('#game [data-player-id]').click();
 const line=page.locator('.is-hidden-achievement small');
 await expect(line.locator('em')).toBeVisible();
 stats.earlyPeaks=1;
 await page.evaluate(()=>__emit({type:'achievement_activity'}));
 await expect(line).toHaveText(require('../../dist/achievements').lookup('peaked-early').unlock);
});
