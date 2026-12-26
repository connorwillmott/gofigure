const {test,expect}=require('@playwright/test');
const {release}=require('../../lib/social/catalog');
const {puzzlesFor}=require('../../lib/social/scorer');

test.use({isMobile:true,hasTouch:true,viewport:{width:375,height:667},reducedMotion:'reduce'});
for(const [game,date,query,extra] of [
 ['country','2026-12-22'],
 ['nature','2026-12-17','cow milk'],
 ['history','2026-12-30','Québec','Keewatin'],
 ['pop','2026-12-17','frodo','Galadriel']
])test(game+' board supports recall, tap, keyboard and reload on '+date,async({page})=>{
 const {payload}=release(game,date);
 const q=puzzlesFor(game,payload)[4];
 const target=q.rows[game==='history'?1:0][1];
 await page.clock.setFixedTime(new Date(date+'T20:00:00Z'));
 await page.addInitScript(date=>localStorage.setItem('gofigure-daily-four-v1:'+date,JSON.stringify({
  date,games:['country','nature','history','pop'],locked:true
 })),date);
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false};'}));
 await page.route(/posthog\.com/,r=>r.abort());
 await page.goto(game==='country'?'/world/':'/'+game+'/');
 const tap=name=>page.getByRole('button',{name,exact:true}).tap();
 await tap('Got it');await tap('Start puzzle');
 for(let i=0;i<4;i++){await tap('Give up');await tap('Next round');}
 const input=page.getByRole('combobox'),options=page.getByRole('option');
 const left=n=>expect(page.locator('#guess-help')).toContainText(n+' guesses left');
 await input.tap();await expect(options).toHaveCount(0);
 await input.fill('zzzzzzzzzz');await input.press('Enter');await left(5);
 if(extra){
  await input.fill(extra.slice(0,4));
  await page.getByRole('option',{name:extra,exact:true}).tap();
  await left(4);await expect(page.locator('.guess-status')).toContainText('Not on the board');
  await input.fill(extra);await input.press('ArrowDown');await input.press('Enter');await left(4);
 }
 await input.fill(query||target.slice(0,4));
 await expect(options.first()).toContainText(target);
 await input.press('ArrowDown');await input.press('Enter');
 await expect(page.locator('.guess-status')).toContainText('1 found');
 await left(extra?3:4);
 await page.reload();await left(extra?3:4);
 await input.fill(target);await input.fill('');await expect(options).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
