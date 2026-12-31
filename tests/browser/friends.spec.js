const {openLeaderboard}=require('../helpers/home-navigation.cjs');
const legacyDay=require('../helpers/legacy-browser-day');
const {test,expect}=require('@playwright/test');
const uid='10000000-0000-4000-8000-000000000001',friend='10000000-0000-4000-8000-000000000002';
async function setup(page,{signedIn=true,needsName=false}={}){await legacyDay.freeze(page);
 const user={id:uid,email:'test@example.invalid',role:'authenticated',aud:'authenticated',email_confirmed_at:new Date().toISOString()};
 const session={access_token:Buffer.from('{}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
 await page.addInitScript(({signedIn,session})=>{if(signedIn)localStorage.setItem('gf-auth-session-v1',JSON.stringify(session));for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');},{signedIn,session});
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:"window.GoFigureSocialConfig={enabled:true,url:'http://127.0.0.1:4173/mock-supabase',publishableKey:'public-fixture'};"}));
 await page.route('**/mock-supabase/auth/v1/**',route=>{const path=new URL(route.request().url()).pathname;if(path.endsWith('/verify')){if(route.request().postDataJSON().token==='000000')return route.fulfill({status:400,json:{msg:'Invalid code',error_code:'otp_expired'}});return route.fulfill({json:session});}return route.fulfill({json:path.endsWith('/user')?user:{}});});
 let displayName='Alex',chosen=!needsName;
 await page.route('**/analytics.js',r=>r.fulfill({contentType:'text/javascript',body:"window.__authEvents=[];window.__analyticsInitialUrl=location.href;window.GoFigureAnalytics={track:(name,properties={})=>window.__authEvents.push({name,properties})};"}));
 const calls=[];
 await page.route('**/api/social?*',async route=>{const request=route.request(),params=new URL(request.url()).searchParams,action=params.get('action'),data=request.postDataJSON();calls.push({action,data,method:request.method(),params:Object.fromEntries(params)});let result={};
 if(action==='profile'){if(data?.displayName){displayName=data.displayName;chosen=true;}result={id:uid,name:displayName,needsName:!chosen};}
 if(action==='leaderboard')result={viewer:uid,possible:60,available:4,rows:[{id:uid,name:displayName,points:0,played:1,days:1,rank:1},{id:friend,name:'Sam',points:0,played:0,days:0,rank:null}]};
 if(action==='review')result=null;
 if(['history','blocks','imports'].includes(action))result=[];
 if(action==='invites')result=request.method()==='POST'?{token:'a'.repeat(43)}:[];
 if(action==='invite-preview')result={name:'Sam'};
 return route.fulfill({json:result});
 });
 await page.route(/posthog\.com/,r=>r.abort());return calls;
}
for(const width of [320,390,1280])test(`Friends: combined default, zero vs unplayed, filters and account at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});const calls=await setup(page);await page.goto('/friends/');
 await expect(page.getByRole('table')).toBeVisible();await expect(page.getByLabel('Game',{exact:true})).toHaveValue('all');await expect(page.locator('.mine')).toContainText('0/60');await expect(page.getByRole('row').last()).toContainText('Not played');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByLabel('When',{exact:true}).selectOption('week');await expect(page.getByLabel('When',{exact:true})).toHaveValue('week');await expect.poll(()=>calls.filter(c=>c.action==='leaderboard').at(-1)?.params.period).toBe('week');
 await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByLabel('Display name').fill('Pat');await page.getByRole('button',{name:'Save name'}).click();await expect(page.locator('#account-dialog')).not.toBeVisible();expect(calls.some(c=>c.data?.displayName==='Pat')).toBe(true);await expect(page.locator('.mine .friend-name')).toContainText('Pat');
 await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Manage Sam',exact:true}).click();await page.getByRole('button',{name:'Remove',exact:true}).click();await expect(page.locator('#confirm-dialog')).not.toBeVisible();expect(calls.some(c=>c.action==='remove'&&c.data.id===friend)).toBe(true);
});
test('Friends: email code preserves invitation until explicit acceptance',async({page})=>{
 const calls=await setup(page,{signedIn:false});await page.goto('/friends/#invite='+'b'.repeat(43));await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();await page.getByLabel('Sign-in code').fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('button',{name:'Accept invite'})).toBeVisible();expect(new URL(page.url()).hash).toBe('');expect(calls.some(c=>c.action==='invite-accept')).toBe(false);await page.getByRole('button',{name:'Accept invite'}).click();await expect(page.getByRole('table')).toBeVisible();expect(calls.some(c=>c.action==='invite-accept')).toBe(true);
});
test('Friends links stay separate from All games and help on narrow game headers',async({page})=>{
 await page.setViewportSize({width:320,height:740});await setup(page);await page.goto('/nfl/');const friends=page.getByRole('link',{name:'Leaderboard',exact:true}),home=page.getByRole('link',{name:'← All games',exact:true});await expect(friends).toBeVisible();const a=await friends.boundingBox(),b=await home.boundingBox();expect(a.x+a.width).toBeLessThanOrEqual(b.x);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Friends: an invalid code keeps the form usable for another try',async({page})=>{await setup(page,{signedIn:false});await page.goto('/friends/');await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();await page.getByLabel('Sign-in code').fill('000000');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('#code-status')).toContainText('That code didn’t work');await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeEnabled();await page.getByLabel('Sign-in code').fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('table')).toBeVisible();});

test('Friends: a new account chooses a display name before viewing the board',async({page})=>{await setup(page,{needsName:true});await page.goto('/friends/');await expect(page.getByRole('heading',{name:'Choose a display name'})).toBeVisible();await page.locator('#name-form').getByLabel('Display name',{exact:true}).fill('Lana');await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('table')).toBeVisible();});

test('Friends: a nickname is saved and shown after reloading',async({page})=>{await setup(page,{needsName:true});await page.goto('/friends/');await page.locator('#name-form').getByLabel('Display name',{exact:true}).fill('@numbers_guy');await page.getByRole('button',{name:'Continue',exact:true}).click();const name=page.locator('.mine .friend-name .leaderboard-player > div');await expect(name).toHaveText('@numbers_guy (you)');await expect(page.locator('.mine .gf-avatar')).toHaveAttribute('aria-hidden','true');await page.reload();await expect(name).toHaveText('@numbers_guy (you)');await expect(page.locator('#name-form')).toHaveCount(0);});

test('Friends: reconnect drains every queued result without crossing accounts',async({page})=>{
 const calls=await setup(page);
 await page.addInitScript(({uid,friend})=>{
  for(const game of ['country','pop','nfl','mlb'])localStorage.setItem(`gf-account:${uid}:social-pending:${game}:2026-12-07`,JSON.stringify({owner:uid,game,date:'2026-12-07',edition:'fixture',transcript:{version:2,rounds:[]},contentHash:'a'.repeat(64)}));
  localStorage.setItem(`gf-account:${friend}:social-pending:nfl:2026-12-07`,JSON.stringify({owner:friend,game:'nfl'}));
 },{uid,friend});
 await page.goto('/friends/');
 await expect.poll(()=>calls.filter(c=>c.action==='results').length).toBe(4);
 expect(calls.filter(c=>c.action==='results').map(c=>c.data.game).sort()).toEqual(['country','mlb','nfl','pop']);
 expect(await page.evaluate(({uid,friend})=>({remaining:Object.keys(localStorage).filter(k=>k.startsWith(`gf-account:${uid}:social-pending:`)).length,other:!!localStorage.getItem(`gf-account:${friend}:social-pending:nfl:2026-12-07`)}),{uid,friend})).toEqual({remaining:0,other:true});
});

test('Friends: sign-in analytics distinguish email acceptance, invalid code and success without personal data',async({page})=>{
 await setup(page,{signedIn:false,needsName:true});
 const invite='b'.repeat(43);await page.goto('/friends/#invite='+invite);
 expect(await page.evaluate(()=>window.__analyticsInitialUrl)).not.toContain(invite);
 await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();
 await page.getByLabel('Sign-in code').fill('000000');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('#code-status')).toContainText('That code didn’t work');
 await page.getByLabel('Sign-in code').fill('12345678');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.locator('#name-form').getByLabel('Display name',{exact:true}).fill('Private nickname');await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('button',{name:'Accept invite'})).toBeVisible();
 const events=await page.evaluate(()=>window.__authEvents);
 for(const name of ['friends_opened','sign_in_code_requested','sign_in_code_accepted','sign_in_code_submitted','sign_in_failed','sign_in_succeeded','account_setup_completed'])expect(events.some(e=>e.name===name)).toBe(true);
 expect(events.find(e=>e.name==='sign_in_failed').properties.reason).toBe('invalid_or_expired');
 expect(events.filter(e=>e.name==='sign_in_succeeded')).toHaveLength(1);
 for(const value of ['test@example.invalid','000000','12345678','Private nickname',invite])expect(JSON.stringify(events)).not.toContain(value);
});

test('Friends: a rejected email request logs failure rather than accepted delivery',async({page})=>{
 await setup(page,{signedIn:false});await page.route('**/mock-supabase/auth/v1/otp?*',r=>r.fulfill({status:429,json:{msg:'Rate limited',error_code:'over_email_send_rate_limit'}}));
 await page.goto('/friends/');await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();await expect(page.locator('#login-status')).toContainText('Could not send');
 const events=await page.evaluate(()=>window.__authEvents);expect(events.some(e=>e.name==='sign_in_code_accepted')).toBe(false);expect(events.find(e=>e.name==='sign_in_code_request_failed').properties.reason).toBe('rate_limited');
});

test('Friends: backend setup failure is not reported as a bad sign-in code',async({page})=>{
 await setup(page,{signedIn:false});await page.route('**/api/social?action=profile',r=>r.fulfill({status:503,json:{error:'Could not connect.'}}));
 await page.goto('/friends/');await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();await page.getByLabel('Sign-in code').fill('12345678');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('#code-status')).toContainText('Could not connect');
 const events=await page.evaluate(()=>window.__authEvents);expect(events.filter(e=>e.name==='sign_in_succeeded')).toHaveLength(1);expect(events.filter(e=>e.name==='account_setup_failed')).toHaveLength(1);expect(events.some(e=>e.name==='sign_in_failed')).toBe(false);
});

test('Friends: Account closes from its top button, backdrop and Escape',async({page})=>{
 await page.setViewportSize({width:390,height:700});await setup(page);await page.goto('/friends/');await page.getByRole('button',{name:'Account',exact:true}).click();
 const dialog=page.locator('#account-dialog');await expect(dialog).toBeVisible();await page.getByRole('button',{name:'Close account',exact:true}).click();await expect(dialog).not.toBeVisible();
 await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByLabel('Display name',{exact:true}).click();await expect(dialog).toBeVisible();
 await page.mouse.click(2,2);await expect(dialog).not.toBeVisible();
 await page.getByRole('button',{name:'Account',exact:true}).click();await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();
});

test('Friends: invite sharing copies the full public link and invokes native sharing on a direct tap',async({page})=>{
 const calls=await setup(page);
 await page.addInitScript(()=>{window.__inviteShares=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__inviteCopied=text;}}});Object.defineProperty(navigator,'share',{configurable:true,value:data=>{window.__inviteShares.push(data);return Promise.resolve();}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});});
 await page.goto('/friends/');await page.getByRole('button',{name:'Invite a friend',exact:true}).click();await expect(page.locator('#invite-status')).toHaveText('Invite copied.');
 expect(await page.evaluate(()=>window.__inviteShares.length)).toBe(1);expect(await page.evaluate(()=>window.__inviteCopied)).toContain('https://www.playgofigure.com/friends/#invite=');
 await page.reload();await page.getByRole('button',{name:'Share invite',exact:true}).click();
 expect(await page.evaluate(()=>window.__inviteShares)).toEqual([{text:await page.evaluate(()=>window.__inviteCopied)}]);
 expect(calls.filter(c=>c.action==='invites'&&c.method==='POST')).toHaveLength(1);
 await page.getByRole('button',{name:'Account',exact:true}).click();await expect(page.getByRole('button',{name:'Add today’s finished scores'})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Invite links',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Revoke',exact:true})).toHaveCount(0);await expect(page.getByText('Ties share a rank. Only finished games count. New games at midnight Pacific.')).toHaveCount(0);
});

test('Friends: sign-in email carries a private invite only to the canonical callback',async({page})=>{
 await setup(page,{signedIn:false});const invite='b'.repeat(43);await page.goto('/friends/#invite='+invite);
 const request=page.waitForRequest(r=>r.url().includes('/auth/v1/otp'));
 await page.getByLabel('Email',{exact:true}).fill('test@example.invalid');await page.getByRole('button',{name:'Send a code'}).click();
 const sent=await request,target=new URL(new URL(sent.url()).searchParams.get('redirect_to'));
 expect(target.origin+target.pathname).toBe('https://www.playgofigure.com/auth/confirm/');expect(new URLSearchParams(target.hash.slice(1)).get('invite')).toBe(invite);
 expect(JSON.stringify(await page.evaluate(()=>window.__authEvents))).not.toContain(invite);
});

test('Friends: email link signs in a fresh browser and preserves explicit invite acceptance',async({page})=>{
 const calls=await setup(page,{signedIn:false,needsName:true}),invite='b'.repeat(43),token='c'.repeat(64);
 const verification=page.waitForRequest(r=>r.url().endsWith('/auth/v1/verify'));
 await page.goto('/auth/confirm/#flow=email&invite='+invite+'&token_hash='+token+'&next=https://example.invalid');
 expect((await verification).postDataJSON()).toMatchObject({token_hash:token,type:'email'});
 await expect(page.getByRole('heading',{name:'Choose a display name'})).toBeVisible();
 expect(new URL(page.url()).pathname).toBe('/friends/');expect(new URL(page.url()).hash).toBe('');
 await page.locator('#name-form').getByLabel('Display name',{exact:true}).fill('Pat');await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('button',{name:'Accept invite'})).toBeVisible();
 expect(calls.some(c=>c.action==='invite-accept')).toBe(false);
 expect(await page.evaluate(()=>window.__analyticsInitialUrl)).not.toContain(token);
});

test('Friends: expired email link is scrubbed and offers a safe way back',async({page})=>{
 await setup(page,{signedIn:false});await page.route('**/mock-supabase/auth/v1/verify',r=>r.fulfill({status:403,json:{msg:'Expired',error_code:'otp_expired'}}));
 const token='c'.repeat(64);await page.goto('/auth/confirm/#flow=email&token_hash='+token);
 await expect(page.locator('#confirm-title')).toHaveText('Couldn’t sign in');await expect(page.locator('#confirm-status')).toContainText('expired');
 expect(new URL(page.url()).hash).toBe('');expect(await page.evaluate(()=>window.__analyticsInitialUrl)).not.toContain(token);
 expect(JSON.stringify(await page.evaluate(()=>window.__authEvents))).not.toContain(token);
 await expect(page.getByRole('link',{name:'Back to Friends'})).toHaveAttribute('href','/friends/');
});

test('Friends: missing email credentials never submit a verification request',async({page})=>{
 await setup(page,{signedIn:false});let verifies=0;page.on('request',r=>{if(r.url().endsWith('/auth/v1/verify'))verifies++;});
 await page.goto('/auth/confirm/#token_hash=bad&next=https://example.invalid');await expect(page.locator('#confirm-title')).toHaveText('Open your sign-in email');expect(verifies).toBe(0);expect(new URL(page.url()).hash).toBe('');
});

 test('Friends: an email link can switch accounts without losing its verification',async({page})=>{
 await setup(page);await page.addInitScript(friend=>{const saved=JSON.parse(localStorage.getItem('gf-auth-session-v1'));saved.user.id=friend;localStorage.setItem('gf-auth-session-v1',JSON.stringify(saved));},friend);
 let verifies=0;page.on('request',r=>{if(r.url().endsWith('/auth/v1/verify'))verifies++;});
 await page.goto('/auth/confirm/#flow=email&token_hash='+'c'.repeat(64));await expect(page.getByRole('table')).toBeVisible();expect(verifies).toBe(1);expect(new URL(page.url()).pathname).toBe('/friends/');
 });

for(const choice of [true,false])test(`Friends: Global signup is checked by default and saves ${choice}`,async({page})=>{const calls=await setup(page,{needsName:true});await page.goto('/friends/');const form=page.locator('#name-form'),checkbox=form.getByRole('checkbox',{name:'Show me on the Global leaderboard'});await expect(checkbox).toBeChecked();await form.getByLabel('Display name',{exact:true}).fill('New player');if(!choice)await checkbox.uncheck();await form.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('table')).toBeVisible();expect(calls.some(c=>c.action==='profile'&&c.data?.displayName==='New player'&&c.data.worldVisible===choice)).toBe(true);});

test('closing and reopening sign-in preserves the code step and resend deadline without storing the code',async({page})=>{
 await setup(page,{signedIn:false});await page.goto('/');await openLeaderboard(page);const sheet=page.locator('.leaderboard-expanded');
 await sheet.getByLabel('Email',{exact:true}).fill('test@example.invalid');await sheet.getByRole('button',{name:'Send a code',exact:true}).click();await sheet.getByLabel('Sign-in code').fill('654321');await expect(sheet.getByRole('button',{name:/Resend in \d+s/})).toBeDisabled();
 const draft=await sheet.locator('.friends-inline-body').evaluate(()=>JSON.parse(sessionStorage.getItem('gf-sign-in-draft-v1')));expect(draft.email).toBe('test@example.invalid');expect(JSON.stringify(draft)).not.toContain('654321');const deadline=draft.resendAt;
 await page.getByRole('button',{name:'Collapse leaderboard',exact:true}).click();await openLeaderboard(page);await expect(sheet.getByLabel('Sign-in code')).toHaveValue('');await expect(sheet.getByRole('heading',{name:'Check your email'})).toBeVisible();expect(await sheet.locator('.friends-inline-body').evaluate(()=>JSON.parse(sessionStorage.getItem('gf-sign-in-draft-v1')).resendAt)).toBe(deadline);
 await sheet.getByRole('button',{name:'Use another email',exact:true}).click();await expect(sheet.getByLabel('Email',{exact:true})).toBeVisible();expect(await sheet.locator('.friends-inline-body').evaluate(()=>sessionStorage.getItem('gf-sign-in-draft-v1'))).toBeNull();
});

test('friend-request magic link signs in, opens the exact request and waits for acceptance',async({page})=>{
 await page.setViewportSize({width:390,height:844});const calls=await setup(page,{signedIn:false});const requestId='76000000-0000-4000-8000-000000000001',playerId='76000000-0000-4000-8000-000000000002',ownId='76000000-0000-4000-8000-000000000003';let accepted=false;
 await page.route('**/api/social?*',r=>{const action=new URL(r.request().url()).searchParams.get('action');let result;
  if(action==='player-settings')result={playerId:ownId,sharing:false,email:true};
  else if(action==='friend-inbox')result={incoming:accepted?[]:[{id:requestId,playerId,name:'Maya'}],outgoing:[]};
  else if(action==='player-profile'){const own=new URL(r.request().url()).searchParams.get('id')===ownId;result={playerId:own?ownId:playerId,name:own?'Alex':'Maya',relationship:own?'self':accepted?'friends':'incoming',requestId,sharing:true,achievements:['first-one-down'],experience:{xp:175,level:2}};}
  else if(action==='friend-respond'){accepted=true;calls.push({action,data:r.request().postDataJSON()});result={status:'accepted'};}
  else return r.fallback();return r.fulfill({json:result});
 });
 const token='d'.repeat(64);await page.goto('/auth/confirm/#flow=friend-request&request='+requestId+'&token_hash='+token+'&next=https://example.invalid');
 const profile=page.getByRole('dialog',{name:'Maya',exact:true});await expect(profile.getByRole('button',{name:'Accept request',exact:true})).toBeVisible();expect(calls.some(c=>c.action==='friend-respond')).toBe(false);expect(new URL(page.url()).hash).toBe('');expect(await page.evaluate(()=>window.__analyticsInitialUrl)).not.toContain(token);
 await page.screenshot({path:'outputs/player-network/review-15-email-confirmation.png'});await profile.getByRole('button',{name:'Accept request',exact:true}).click();await expect(page.getByRole('dialog',{name:'Maya',exact:true})).toContainText('Friends');expect(calls.filter(c=>c.action==='friend-respond')).toEqual([{action:'friend-respond',data:{id:requestId,decision:'accept'}}]);
});

for(const width of [320,390,1280])test('leaderboard XP stays beneath the name and smaller than scores at '+width,async({page})=>{
 await page.setViewportSize({width,height:844});await setup(page);await page.route('**/api/social?*',r=>{if(!['leaderboard','world-leaderboard'].includes(new URL(r.request().url()).searchParams.get('action')))return r.fallback();return r.fulfill({json:{viewer:uid,possible:60,available:4,rows:[{id:uid,playerId:'77000000-0000-4000-8000-000000000001',name:'Alex',points:39,played:4,rank:2,experience:{xp:475,level:5}},{id:friend,playerId:'77000000-0000-4000-8000-000000000002',name:'Sam',points:48,played:4,rank:1,experience:{xp:12500,level:126}}]}});});
 await page.goto('/friends/');const row=page.locator('.friends-board tr').filter({has:page.getByRole('button',{name:'Sam',exact:true})});await expect(row.locator('.player-level')).toHaveText('12,500 XP');const xp=row.locator('.player-level'),name=row.getByRole('button',{name:'Sam',exact:true});expect((await xp.boundingBox()).y).toBeGreaterThan((await name.boundingBox()).y);expect(await xp.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeLessThan(await name.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)));expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(width===390)await page.screenshot({path:'outputs/player-network/review-leaderboard-xp-390.png'});
 await page.goto('/');const compact=page.locator('#home-leaderboard tr').filter({has:page.getByRole('button',{name:'Sam',exact:true})});await expect(compact.locator('.player-level')).toHaveText('12,500 XP');const compactXp=await compact.locator('.player-level').boundingBox(),compactName=await compact.getByRole('button',{name:'Sam',exact:true}).boundingBox();expect(compactXp.y).toBeGreaterThanOrEqual(compactName.y+compactName.height);await expect(compact.locator('.player-level')).toHaveCSS('display','block');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(width===390)await page.locator('#home-leaderboard').screenshot({path:'outputs/player-network/review-compact-xp-fixed-390.png'});
 await page.locator('#home-leaderboard').getByRole('button',{name:'Global',exact:true}).click();await expect(compact.locator('.player-level')).toHaveCSS('display','block');const globalXp=await compact.locator('.player-level').boundingBox(),globalName=await compact.getByRole('button',{name:'Sam',exact:true}).boundingBox();expect(globalXp.y).toBeGreaterThanOrEqual(globalName.y+globalName.height);
 await page.locator('#home-leaderboard [data-open-board]').click();const expanded=page.locator('.leaderboard-expanded tr').filter({has:page.getByRole('button',{name:'Sam',exact:true})});await expect(expanded.locator('.player-level')).toHaveText('12,500 XP');await expect(expanded.locator('.player-level')).toHaveCSS('display','block');
});

for(const width of [320,390,1280])test(`sharing info stays centered and usable at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});await setup(page);const playerId='78000000-0000-4000-8000-000000000100';await page.route('**/api/social?*',r=>{const action=new URL(r.request().url()).searchParams.get('action');if(action==='player-settings')return r.fulfill({json:{playerId,sharing:false,email:true}});if(action==='player-profile')return r.fulfill({json:{playerId,name:'Alex',relationship:'self',sharing:false,achievements:[],experience:{xp:42,level:1}}});return r.fallback();});
 await page.goto('/profile/');await expect(page.locator('.profile-identity .player-experience')).toHaveText('Level 1 · 42 XP');await page.getByRole('button',{name:'Account settings',exact:true}).click();const d=page.locator('#account-dialog'),detail=d.getByText('Includes hidden achievements. Progress stays private.',{exact:true});await expect(d.getByLabel('Show my earned badges')).toBeVisible();await expect(detail).toBeHidden();const info=d.locator('.player-preference-info summary'),{a,b}=await info.evaluate(el=>({a:el.getBoundingClientRect().toJSON(),b:el.querySelector('svg').getBoundingClientRect().toJSON()}));expect(b.width).toBe(18);expect(b.height).toBe(18);expect(Math.abs(a.x+a.width/2-b.x-b.width/2)).toBeLessThan(.1);expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(.1);await info.focus();await page.keyboard.press('Enter');await expect(detail).toBeVisible();await page.keyboard.press('Escape');await expect(detail).toBeHidden();await expect(d).toBeVisible();await d.locator('.player-preference-info summary').click();await expect(detail).toBeVisible();await d.locator('.player-preference-info summary').click();await expect(detail).toBeHidden();await expect(d).not.toContainText('Earn 10 XP');await page.screenshot({path:`outputs/player-network/final-account-info-${width}.png`});expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
});

test('Friends: private retries keep score events without reloading unrelated views',async({page})=>{
 await setup(page);
 const posts=[];
 await page.route('**/api/social?action=results',async route=>{
  const item=route.request().postDataJSON();
  posts.push(item);
  await route.fulfill({json:{status:item.date===legacyDay.day?'accepted':'private',points:10}});
 });
 await page.goto('/');
 await expect(page.locator('#home-leaderboard table')).toBeVisible();
 await expect(page.locator('#daily-games a.game-action')).toHaveCount(4);
 const replay=await page.evaluate(async({uid,today})=>{
  const social=window.GoFigureSocial,events=[],reads=[];
  await social.retry();
  await window.GoFigurePlayers.refresh({force:true});
  const api=social.api;
  social.api=(action,options)=>{
   if(['friend-inbox','leaderboard'].includes(action))reads.push(action);
   return api(action,options);
  };
  social.subscribe(event=>{if(event?.type==='result_saved')events.push(event);});
  function queue(game,date){
   const item={owner:uid,game,date,edition:'fixture',transcript:{version:2,rounds:[]},contentHash:'a'.repeat(64)};
   localStorage.setItem('gf-account:'+uid+':social-pending:'+game+':'+date,JSON.stringify(item));
  }
  for(const game of ['country','pop','nfl','mlb'])queue(game,'2026-12-12');
  await social.retry();
  const privateReads=reads.slice();
  queue('nfl',today);
  await social.retry();
  return {privateReads,reads,events,remaining:Object.keys(localStorage).filter(k=>k.includes('social-pending:'))};
 },{uid,today:legacyDay.day});
 expect(posts).toHaveLength(5);
 expect(replay.events.map(event=>event.status)).toEqual(['private','private','private','private','accepted']);
 expect(replay.remaining).toEqual([]);
 expect(replay.privateReads).toEqual([]);
 expect(replay.reads).toContain('leaderboard');
 expect(replay.reads).toContain('friend-inbox');
});
