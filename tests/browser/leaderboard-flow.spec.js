const {test,expect}=require('@playwright/test');
const uid='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
function dailyAccountScores(){const date=require('../../dist/games').pacificDate(),catalog=require('../../lib/social/catalog');return ['country','pop','nfl','mlb'].map(game=>{const r=catalog.release(game,date);return {id:r.id,game,edition:r.edition,date,points:10,acceptedAt:new Date().toISOString()};});}
async function fixture(page,{signedIn=true}={}){
 const user={id:uid,email:'test@example.invalid',role:'authenticated',aud:'authenticated',email_confirmed_at:new Date().toISOString()};
 const session={access_token:Buffer.from('{}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
 await page.addInitScript(({signedIn,session})=>{if(signedIn)localStorage.setItem('gf-auth-session-v1',JSON.stringify(session));for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');},{signedIn,session});
 await page.route('**/social-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.GoFigureSocialConfig={enabled:true,url:'http://127.0.0.1:4173/mock-auth',publishableKey:'public-fixture'};"}));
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
for(const width of [320,390,1280])test(`home leaderboard stays compact and opens in place at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});await fixture(page);await page.goto('/');
 const preview=page.locator('#home-leaderboard');await expect(preview.getByRole('table')).toContainText('Alex');
 await expect(page.locator('#daily-games .game-tile')).toHaveCount(4);const tile=await page.locator('#daily-games .game-tile').first().boundingBox();expect(tile.height).toBeLessThanOrEqual(130);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await preview.getByRole('button',{name:'Global',exact:true}).click();await expect(preview.getByRole('table')).toContainText('Riley');await expect(preview).toContainText('32/60');await expect(preview.locator('tr.is-you')).toHaveCount(1);
 await preview.getByRole('button',{name:'View leaderboard'}).click();const dialog=page.getByRole('region',{name:'Expanded leaderboard'});await expect(dialog).toBeVisible();const sheet=page.locator('.leaderboard-expanded');await expect(sheet.getByRole('table')).toContainText('Riley');await expect(sheet.locator('#leaderboard-game option[value=country]')).toHaveText('World');await expect(sheet.locator('[data-scope=world]')).toHaveText('Global');
 await sheet.getByLabel('Game',{exact:true}).selectOption('nfl');await expect(sheet.getByRole('table')).toContainText('/15');
 await expect(sheet.getByRole('button',{name:'Join Global leaderboard',exact:true})).toBeVisible();await expect(sheet.locator('.world-join')).toContainText('Your display name and scores will be public.');
 await sheet.getByRole('button',{name:'Join Global leaderboard',exact:true}).click();await expect(sheet.getByRole('button',{name:'Leave Global leaderboard'})).toBeVisible();await sheet.getByRole('button',{name:'Leave Global leaderboard'}).click();await expect(sheet.getByRole('button',{name:'Join Global leaderboard',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Collapse leaderboard',exact:true}).click();await expect(dialog).not.toBeVisible();await expect(preview.getByRole('button',{name:'View leaderboard'})).toBeFocused();expect(new URL(page.url()).pathname).toBe('/');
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

for(const width of [320,390])test(`expanded board gives player rows room at ${width}px`,async({page})=>{await page.setViewportSize({width,height:640});await fixture(page);await page.goto('/');await page.getByRole('link',{name:'Leaderboard',exact:true}).click();const sheet=page.locator('.leaderboard-expanded');await expect(sheet.getByRole('table')).toContainText('Sam');await expect(sheet.getByLabel('Game',{exact:true})).toHaveValue('all');await expect(sheet.getByLabel('When',{exact:true})).toHaveValue('today');expect(await sheet.getByRole('table').evaluate(table=>table.getBoundingClientRect().top-table.closest('.friends-shell').getBoundingClientRect().top)).toBeLessThan(190);expect(await sheet.locator('.friends-inline-body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);await expect(sheet.getByRole('button',{name:'Remove / block'})).toHaveCount(0);await sheet.getByRole('button',{name:'Account',exact:true}).click();await expect(sheet.getByRole('button',{name:'Manage Sam',exact:true})).toBeVisible();await sheet.getByRole('button',{name:'Close account',exact:true}).click();await expect(sheet.locator('#account-dialog')).not.toBeVisible();if(width===390)await page.screenshot({path:'/tmp/gf-clean-leaderboard-390.png'});});

test('home game entry stays available while account history is pending',async({page})=>{
 await fixture(page);let release;const waiting=new Promise(resolve=>release=resolve);await page.route('**/api/social?*',async route=>{if(new URL(route.request().url()).searchParams.get('action')!=='history')return route.fallback();await waiting;return route.fulfill({json:dailyAccountScores()});});
 await page.goto('/');await expect(page.getByRole('link',{name:'Open World',exact:true})).toBeVisible();await expect(page.locator('#daily-total')).toBeHidden();await expect(page.locator('#daily-games')).toContainText('Checking scores');
 release();await expect(page.getByRole('link',{name:'Review World',exact:true})).toBeVisible();await expect(page.locator('#daily-points')).toHaveText('40 / 60');
});

test('scope and filters survive inline expansion, collapse, reload and game navigation',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:700});await page.goto('/');const preview=page.locator('#home-leaderboard');await preview.getByRole('button',{name:'Global',exact:true}).click();await expect(preview.getByRole('table')).toContainText('Riley');await page.reload();await expect(preview.getByRole('button',{name:'Global',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('link',{name:'Leaderboard',exact:true}).click();const expanded=page.locator('.leaderboard-expanded');await expect(expanded.locator('[data-scope=world]')).toHaveAttribute('aria-pressed','true');await expect(expanded.getByRole('table')).toContainText('Riley');await expect(page.locator('.leaderboard-dialog,iframe')).toHaveCount(0);
 await expanded.getByRole('button',{name:'Friends',exact:true}).click();await expanded.getByLabel('Game',{exact:true}).selectOption('nfl');await expanded.getByLabel('When',{exact:true}).selectOption('week');await expect(expanded.getByRole('table')).toContainText('Sam');await page.getByRole('button',{name:'Collapse leaderboard'}).click();await expect(preview.locator('.leaderboard-context')).toHaveText('NFL · Last 7 days');
 await page.reload();await expect(preview.locator('.leaderboard-context')).toHaveText('NFL · Last 7 days');await preview.getByRole('button',{name:'View leaderboard'}).click();await expect(expanded.getByLabel('Game',{exact:true})).toHaveValue('nfl');await expect(expanded.getByLabel('When',{exact:true})).toHaveValue('week');await expanded.getByRole('button',{name:'Global',exact:true}).click();await page.getByRole('button',{name:'Collapse leaderboard'}).click();
 await page.goto('/nfl/');await page.getByRole('link',{name:'Leaderboard',exact:true}).click();await expect(expanded.locator('[data-scope=world]')).toHaveAttribute('aria-pressed','true');await expect(expanded.getByLabel('Game',{exact:true})).toHaveValue('nfl');await page.getByRole('button',{name:'Collapse leaderboard'}).click();await expect(page.getByRole('button',{name:'Start puzzle',exact:true})).toBeVisible();
});

test('standalone leaderboard uses the same saved selection',async({page})=>{
 await fixture(page);await page.goto('/friends/');await page.getByRole('button',{name:'Global',exact:true}).click();await expect(page.getByRole('table')).toContainText('Riley');await page.reload();await expect(page.locator('[data-scope=world]')).toHaveAttribute('aria-pressed','true');await page.goto('/');await expect(page.locator('#home-leaderboard [data-scope=world]')).toHaveAttribute('aria-pressed','true');
});
