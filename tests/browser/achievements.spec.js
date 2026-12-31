const {openLeaderboard}=require('../helpers/home-navigation.cjs');
const {test,expect}=require('@playwright/test');
const uid='10000000-0000-4000-8000-000000000001';
const stats={completedGames:12,gamesTried:4,currentStreak:7,bestStreak:7,perfectGames:5,perfectByGame:{nfl:3,pop:2},cleanSweeps:0,fullDays:1,nearPerfect:0,wins:3,winStreak:1,silver:1,bronze:0,podiums:4,photoFinishes:0,lastPlaces:0,comebacks:0};
async function fixture(page,{signedIn=true,fail=false,empty=false}={}){
 const user={id:uid,email:'test@example.invalid',role:'authenticated',aud:'authenticated',email_confirmed_at:new Date().toISOString()};const session={access_token:Buffer.from('{}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
 if(signedIn)await page.addInitScript(session=>localStorage.setItem('gf-auth-session-v1',JSON.stringify(session)),session);
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:"window.GoFigureSocialConfig={enabled:true,url:'http://127.0.0.1:4173/mock-auth',publishableKey:'fixture'};"}));
 await page.route('**/mock-auth/auth/v1/**',r=>r.fulfill({json:r.request().url().includes('/verify')?session:user}));await page.route('**/analytics.js',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track(){}};'}));
 let attempts=0;await page.route('**/api/social?*',r=>{const action=new URL(r.request().url()).searchParams.get('action');if(action==='achievements'){attempts++;return r.fulfill(fail&&attempts<=2?{status:503,json:{error:'Could not load achievements. Try again.'}}:{json:empty?{}:stats});}const result=action==='profile'?{id:uid,name:'Connor',needsName:false}:action==='leaderboard'?{viewer:uid,rows:[{id:uid,name:'Connor',points:39,played:4,rank:1}],available:4,possible:60}:action==='world-leaderboard'?{rows:[],available:4,possible:60}:['history','imports','blocks'].includes(action)?[]:{};return r.fulfill({json:result});});
}
for(const width of [320,390,1280])test(`perfect-day badges are readable in the collection and featured area at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:840});await fixture(page,{empty:true});await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{cleanSweeps:1,firstPerfectDay:1,rarity:{population:100,counts:{'clean-sweep':2,'first-to-sixty':1}}}}));
 await page.goto('/profile/');await expect(page.locator('.achievement-featured h3').first()).toHaveText('First to Sixty');await expect(page.locator('.achievement-featured')).toContainText('Ultra Legendary');await page.locator('.achievement-collection>summary').click();const sweep=page.locator('.achievement-item').filter({has:page.locator('[data-badge="clean-sweep"]')});await expect(sweep).toContainText('Score 60/60 in your four games in one day');await expect(sweep).toHaveClass(/is-earned/);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(width===390)await page.screenshot({path:'outputs/perfect-day/profile-390.png',fullPage:true});
});
test('the exclusive badge is never an achievable goal for a non-winner',async({page})=>{
 await fixture(page,{empty:true});await page.route('**/api/social?action=achievements',r=>r.fulfill({json:{cleanSweeps:10,perfectGames:40}}));await page.goto('/profile/');await page.locator('.achievement-collection>summary').click();await expect(page.getByText('First to Sixty',{exact:true})).toHaveCount(0);await expect(page.locator('[data-badge="first-to-sixty"]')).toHaveCount(0);await expect(page.getByText('Ultra Legendary',{exact:true})).toHaveCount(0);await expect(page.locator('.achievement-item').filter({has:page.locator('[data-badge="clean-sweep"]')})).toBeVisible();
});
test('referral goals are visible and surprise activity stays hidden until earned',async({page})=>{
 await fixture(page,{empty:true});let data={referrals:1};await page.route('**/api/social?action=achievements',r=>r.fulfill({json:data}));
 await page.setViewportSize({width:390,height:800});await page.goto('/profile/');await page.locator('.achievement-collection > summary').click();
 await expect(page.locator('.achievement-item').filter({hasText:'Plus One'})).toHaveClass(/is-earned/);
 await expect(page.locator('.achievement-item').filter({has:page.locator('[data-badge="group-chat"]')})).not.toHaveClass(/is-earned/);
 await expect(page.getByText('Recruiting Department',{exact:true})).toBeVisible();
 await expect(page.getByText('Still Looks Good',{exact:true})).toHaveCount(0);await expect(page.getByText('A few extras',{exact:true})).toHaveCount(0);
 data={referrals:3,scoreRevisits:2,leaderboardChecks:5,answerInspections:1};await page.reload();await page.locator('.achievement-collection > summary').click();
 for(const id of ['still-looks-good','any-movement','just-being-thorough'])await expect(page.locator('.achievement-item [data-badge="'+id+'"]')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'outputs/achievement-mockups/referrals-profile-390.png',fullPage:true});
});
for(const width of [320,390,1280])test(`private profile fits at ${width}px and account settings stay usable`,async({page})=>{
 await page.setViewportSize({width,height:840});await fixture(page);await page.goto('/profile/?user_id=someone-else');await expect(page.getByRole('heading',{name:'Connor',exact:true})).toBeVisible();await expect(page.locator('.achievement-heading').first()).toContainText('15 earned');await expect(page.getByText('Your achievements are only visible to you.')).toHaveCount(0);await expect(page.locator('.profile-private')).toHaveCount(0);await expect(page.locator('.achievement-featured>div')).toHaveCount(3);await page.locator('.achievement-collection > summary').click();await expect(page.locator('.achievement-item')).toHaveCount(54);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.getByRole('button',{name:'Account settings',exact:true}).click();await expect(page.getByLabel('Display name',{exact:true})).toHaveValue('Connor');await page.getByRole('button',{name:'Close account',exact:true}).click();await expect(page.locator('#account-dialog')).not.toBeVisible();await page.locator('.achievement-collection > summary').click();if(width!==320)await page.screenshot({path:`outputs/achievement-mockups/implemented-profile-${width}.png`,fullPage:true});
});
test('guest signs in before private achievements are requested',async({page})=>{await fixture(page,{signedIn:false});const requests=[];page.on('request',r=>{if(r.url().includes('action=achievements'))requests.push(r.url());});await page.goto('/profile/');await expect(page.getByLabel('Email',{exact:true})).toBeVisible();expect(requests).toHaveLength(0);await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code',exact:true}).click();await page.getByLabel('Sign-in code').fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('heading',{name:'Achievements',exact:true})).toBeVisible();expect(requests).toHaveLength(2);});
test('failure can be retried; no made-up badges appear',async({page})=>{await fixture(page,{fail:true,empty:true});await page.goto('/profile/');await expect(page.getByText('Could not load achievements. Try again.')).toBeVisible();await expect(page.locator('.achievement-featured')).toHaveCount(0);await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.locator('.achievement-heading').first()).toContainText('0 earned');await expect(page.locator('.achievement-featured')).toHaveCount(0);});
test('achievements stay off public leaderboard rows and are reachable through Account',async({page})=>{await fixture(page);await page.goto('/');const host=page.locator('#home-leaderboard');await openLeaderboard(page);const expanded=page.locator('.leaderboard-expanded');await expect(expanded.getByRole('table')).toBeVisible();await expanded.getByRole('button',{name:'Account',exact:true}).click();await expanded.getByRole('link',{name:'Your achievements',exact:true}).click();await expect(page).toHaveURL(/\/profile\/$/);await expect(page.getByRole('heading',{name:'Achievements',exact:true})).toBeVisible();await page.goto('/');await expect(page.locator('.achievement-stamp')).toHaveCount(0);});
test('a guest profile always asks for sign-in even when Global was selected last',async({page})=>{await fixture(page,{signedIn:false});await page.addInitScript(()=>localStorage.setItem('gofigure-leaderboard-view-v1',JSON.stringify({scope:'world',game:'nfl',period:'week'})));await page.goto('/profile/');await expect(page.getByLabel('Email',{exact:true})).toBeVisible();await expect(page.locator('.achievement-profile')).toHaveCount(0);await expect(page.getByRole('table')).toHaveCount(0);});

for(const width of [320,390,1280])test(`own earned hidden badges explain their unlock at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:840});await fixture(page,{empty:true});
 let stats={};await page.route('**/api/social?action=achievements',r=>r.fulfill({json:stats}));
 await page.goto('/profile/');await page.locator('.achievement-collection > summary').click();
 await expect(page.getByRole('heading',{name:'Peaked Early',exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'I Was Done',exact:true})).toHaveCount(0);
 stats={earlyPeaks:1,allGamesDays:1};await page.reload();await page.locator('.achievement-collection > summary').click();
 for(const id of ['peaked-early','i-was-done']){const award=require('../../dist/achievements').lookup(id),row=page.locator('.achievement-item').filter({has:page.locator(`[data-badge="${id}"]`)});await expect(row.locator('small')).toHaveText(award.unlock);await expect(row.locator('p')).toHaveText(award.description);}
 await expect(page.locator('.achievement-featured')).toContainText(require('../../dist/achievements').lookup('peaked-early').unlock);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(width===390)await page.screenshot({path:'outputs/hidden-profiles/own-earned-390.png',fullPage:true});
});

test('new hidden round awards stay undisclosed until earned, then show owners how they earned them',async({page})=>{
 await page.setViewportSize({width:390,height:820});await fixture(page,{empty:true});let stats={};await page.route('**/api/social?action=achievements',r=>r.fulfill({json:stats}));await page.goto('/profile/');await page.locator('.achievement-collection > summary').click();for(const name of ['Top Billing','Other Way Round'])await expect(page.getByRole('heading',{name,exact:true})).toHaveCount(0);
 stats={topFiveBoards:1,reverseRankings:1};await page.reload();await page.locator('.achievement-collection > summary').click();for(const id of ['top-billing','other-way-round']){const award=require('../../dist/achievements').lookup(id),row=page.locator('.achievement-item').filter({has:page.locator(`[data-badge="${id}"]`)});await expect(row.locator('small')).toHaveText(award.unlock);await expect(row.locator('p')).toHaveText(award.description);}
});

test('the home Account settings link opens the existing account dialog',async({page})=>{
 await fixture(page);await page.goto('/');await page.locator('[data-home-account-toggle]').click();await page.getByRole('link',{name:'Account settings',exact:true}).click();await expect(page.locator('#account-dialog')).toBeVisible();await expect(page.locator('#display-name')).not.toHaveValue('');await page.getByRole('button',{name:'Close account',exact:true}).click();await expect(page.getByRole('heading',{name:'Achievements',exact:true})).toBeVisible();
});

for(const width of [320,390,1280])test(`first-to-last badges stay hidden until earned and explain the two rules at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:840});await fixture(page,{empty:true});let stats={wins:1,lastPlaces:1};
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:stats}));await page.goto('/profile/');await page.locator('.achievement-collection > summary').click();
 for(const id of ['mighty-have-fallen','the-full-range'])await expect(page.locator(`[data-badge="${id}"]`)).toHaveCount(0);
 stats={overnightFalls:1,firstToLasts:1};await page.reload();await page.locator('.achievement-collection > summary').click();
 for(const id of ['mighty-have-fallen','the-full-range']){const award=require('../../dist/achievements').lookup(id),row=page.locator('.achievement-item').filter({has:page.locator(`[data-badge="${id}"]`)});await expect(row.locator('small')).toHaveText(award.unlock);await expect(row.locator('p')).toHaveText(award.description);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('.achievement-collection').screenshot({path:`outputs/first-to-last/badges-${width}.png`});
});

for(const width of [320,390,1280])test('podium and collection tiers show earned levels and active progress at '+width,async({page})=>{
 await page.setViewportSize({width,height:820});await fixture(page,{empty:true});
 const stats={podiums:12,podiumStreak:7,currentPodiumStreak:1,silver:5,bronze:4,wins:3,
  distinctAvatars:38,packsOpened:40,packTypes:4,shinyAvatars:3,miniGamesScored:3,duplicatePacks:1};
 await page.route('**/api/social?action=achievements',r=>r.fulfill({json:stats}));
 await page.goto('/profile/');
 await page.locator('.achievement-collection>summary').click();
 const row=id=>page.locator('.achievement-item').filter({has:page.locator('[data-badge="'+id+'"]')});
 await expect(row('staying-put')).toContainText('Finish in the Global top three 7 days in a row');
 await expect(row('staying-put')).toContainText('14 days in a row · 1 / 14');
 await expect(row('yearbook')).toContainText('Collect 25 different store avatars');
 await expect(row('yearbook')).toContainText('50 different store avatars · 38 / 50');
 await expect(row('badge-collector')).toHaveClass(/is-earned/);
 await expect(row('class-reunion')).toContainText('Open a pack of 3 avatars you already own');
 await expect(row('secret-handshake')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
