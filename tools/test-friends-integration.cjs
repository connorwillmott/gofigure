const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {release}=require('../lib/social/catalog'),{puzzlesFor}=require('../lib/social/scorer'),{rankingIndices}=require('../dist/formats');
const games=require('../dist/games');
const base='http://127.0.0.1:4186',today=games.pacificDate();
async function signIn(page,email='alex@example.invalid'){
 await page.goto(base+'/friends/');await page.getByLabel('Email',{exact:true}).fill(email);await page.getByRole('button',{name:'Send a code'}).click();await page.getByLabel('Sign-in code').fill('123456');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#name-form')||document.querySelector('.friends-board'));if(await page.locator('#name-form').count()){await page.locator('#name-form input').fill(email.startsWith('alex')?'Alex':'Sam');await page.getByRole('button',{name:'Continue',exact:true}).click();}await page.getByRole('table').waitFor();
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const first=await browser.newContext({viewport:{width:390,height:844}}),page=await first.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',async response=>{if(response.url().includes('/api/social')&&response.status()!==200)console.log('API ERROR',response.status(),await response.text());});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');});
 await signIn(page);
 const completed=[];
 for(const def of games.definitions){
  const r=release(def.id,today),p=puzzlesFor(def.id,r.payload);await page.goto(base+def.href);await page.waitForFunction(()=>window.GoFigureSocialGameReady);await page.evaluate(()=>window.GoFigureSocialGameReady);if(await page.locator('.results').count()){completed.push(def.id);continue;}await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<3;i++){
   if(i<2)await page.locator('[data-choice]').filter({hasText:p[i].answer}).click();
   else await page.locator('[data-odd-choice]').filter({hasText:p[i].oddOut.country}).click();
   await page.getByRole('button',{name:'Next round',exact:true}).click();
  }
  const order=rankingIndices(p[3]);
  for(let pos=0;pos<order.length;pos++){
   while(await page.locator('.sort-list [data-item]').evaluateAll((rows,index)=>rows.findIndex(row=>Number(row.dataset.item)===index),order[pos])>pos){await page.locator(`.sort-list [data-item="${order[pos]}"] [data-step="-1"]`).click();}
  }
  await page.getByRole('button',{name:'Submit ranking',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();
  for(const row of p[4].rows.slice(0,5)){
   await page.locator('#country-guess-form input').fill(row[1]);await page.locator('#country-suggestions [role=option]').first().waitFor();await page.locator('#country-suggestions [role=option]').filter({hasText:row[1]}).first().click();
  }
  await page.getByRole('button',{name:'See score',exact:true}).click();console.log('Finished',def.id,await page.locator('#social-save-status').innerText());await page.waitForFunction(()=>document.querySelector('#social-save-status')?.textContent.includes('Saved to your account'));
  const local=await page.evaluate(()=>JSON.parse(window.GoFigureStorage.getItem('go-figure-history-v1')));assert(Object.values(local.records).some(x=>x.score===15));completed.push(def.id);
 }
 await page.goto(base+'/friends/');await page.getByRole('table').waitFor();assert.match(await page.locator('.friends-board .mine').innerText(),/60\/60/);
 await page.screenshot({path:'/tmp/friends-complete-mobile.png',fullPage:true});
 // A separate browser has no saved game; the finished result is restored from the database.
 const second=await browser.newContext({viewport:{width:390,height:844}}),other=await second.newPage();await second.addInitScript(()=>{for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');});await signIn(other);await other.goto(base+'/');await other.waitForFunction(()=>document.querySelector('#daily-points')?.textContent.replace(/\s/g,'')==='60/60');await other.goto(base+'/nfl/');await other.locator('.results').waitFor();assert.match(await other.locator('.results').innerText(),/15/);await other.getByRole('button',{name:'Review answers',exact:true}).click();assert.equal(await other.locator('#answer').count(),1);
 // Explicitly claim a guest completion only after signing in; guest save remains intact.
 const guest=await browser.newContext({viewport:{width:390,height:844}}),g=await guest.newPage();await guest.addInitScript(()=>{for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');});await g.emulateMedia({reducedMotion:'reduce'});await g.goto(base+'/world/');await g.getByRole('button',{name:'Start puzzle',exact:true}).click();for(let i=0;i<5;i++){await g.getByRole('button',{name:'Give up',exact:true}).click();await g.getByRole('button',{name:i===4?'See score':'Next round',exact:true}).click();}await signIn(g,'sam@example.invalid');await g.getByRole('button',{name:'Account',exact:true}).click();await g.getByRole('button',{name:'Add today’s finished scores',exact:true}).click();await g.waitForFunction(()=>document.querySelector('#profile-status').textContent.includes('scores added'));await g.getByRole('button',{name:'Close',exact:true}).click();assert.match(await g.locator('.friends-board .mine').innerText(),/0\/60/);assert.match(await g.locator('.friends-board .mine').innerText(),/1 of 4 played/);await guest.close();
 assert.deepEqual(errors,[]);await first.close();await second.close();await browser.close();console.log(JSON.stringify({passed:true,completed,crossDeviceReview:true,combined:'60/60',errors}));
})().catch(e=>{console.error(e);process.exit(1);});
