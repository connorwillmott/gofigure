const {test,expect}=require('@playwright/test'),{release}=require('../../lib/social/catalog'),{grade}=require('../../lib/social/scorer');
for(const date of ['2026-12-15','2026-12-17'])for(const width of [390,1280])for(const mode of ['correct','give-up'])test(`Nature correction ${date} ${mode} ${width}`,async({page})=>{
 const server=release('nature',date),g=server.payload;await page.setViewportSize({width,height:820});await page.emulateMedia({reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(date=>{const instant=date+'T20:00:00Z',Real=Date;window.Date=class extends Real{constructor(...a){super(...(a.length?a:[instant]));}static now(){return new Real(instant).getTime();}};localStorage.setItem('gofigure-how-to-play-seen-v1','seen');localStorage.setItem('gofigure-daily-four-v1:'+date,JSON.stringify({date,games:['country','pop','nature','history'],locked:true}));},date);
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false};'}));await page.route('**/analytics.js',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track(){}};'}));
 await page.goto('/nature/');await expect(page.locator('.daily-theme')).toContainText(g.theme);const c=await page.evaluate(async()=>{const c=await GoFigureCatalog;return {id:c.edition,hash:await GoFigureSocial.fingerprint(c.payload,'nature')};});expect(c).toEqual({id:g.id,hash:server.hash});
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 const next=async()=>{await expect(page.locator('#next')).toBeEnabled();await page.locator('#next').click();};
 for(let i=0;i<5;i++){
  const q=g.questions[i];await expect(page.locator('.round h2')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  if(i===4){
   await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);const input=page.locator('#country-guess-form input');await input.fill('a');await expect(page.locator('[data-country-suggestion]')).toHaveCount(0);await input.fill('');
   await page.screenshot({path:`outputs/nature-corrections/${g.id}-${width}-${mode}-board.png`,fullPage:true});
   if(mode==='correct'){
    const group=g.id==='NAT-912'?'clementine':'shrimp',duplicate=g.id==='NAT-912'?'mandarin':'crab';await input.fill(group);await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('4 guesses left');await input.fill(duplicate);await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('4 guesses left');
    const indices=g.id==='NAT-912'?[0,1,2,3]:[0,1,2,4];for(const j of indices){await input.fill(q.rows[j][1]);await input.press('Enter');}
   }else await page.locator('#give-up').click();
   await expect(page.locator('#next')).toBeVisible();await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);for(const row of q.rows)await expect(page.locator('.country-board')).toContainText(row[1]);
  }else if(mode==='give-up')await page.locator('#give-up').click();
  else if(i<2)await page.getByRole('button',{name:q.answer,exact:true}).click();
  else if(i===2)await page.locator('[data-odd-choice]').filter({hasText:q.oddOut.country}).click();
  else {for(const [pos,item]of q.order.entries()){while(Number(await page.locator(`.sort-row[data-item="${item}"]`).getAttribute('data-pos'))>pos)await page.locator(`.sort-row[data-item="${item}"] [data-step="-1"]`).click();}await page.locator('#commit').click();}
  await next();
 }
 const score=mode==='correct'?15:0;await expect(page.locator('[data-final-score]')).toHaveText(String(score));const state=await page.evaluate(async()=>{const c=await GoFigureCatalog;return JSON.parse(GoFigureStorage.getItem(GoFigureGames.storageKey('nature',c.edition,c.payload)));});const t=await page.evaluate(s=>GoFigureSocial.transcript(s),state);expect(grade('nature',g,t).points).toBe(score);await page.reload();await expect(page.locator('[data-final-score]')).toHaveText(String(score));await page.locator('#review-answers').click();await page.locator('[data-review-answer="4"]').click();for(const row of g.questions[4].rows)await expect(page.locator('.country-board')).toContainText(row[1]);expect(errors).toEqual([]);
});
