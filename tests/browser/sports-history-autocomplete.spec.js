const {test,expect}=require('@playwright/test'),{release}=require('../../lib/social/catalog');
for(const width of [390,1280])for(const game of ['nfl','mlb','history'])test(`${game}: today's full picker accepts Enter and taps, preserves misses and reload at ${width}px`,async({page})=>{
 const p=release(game,'2026-12-23').payload,q=p.questions[4],correct=q.rows[0][1];
 const prefix={nfl:"Ja'Marr Ch",mlb:'Pete Alon',history:'Illin'}[game],miss={nfl:'Patrick Mahomes',mlb:'Shohei Ohtani',history:'Alaska'}[game],typo={nfl:'JaMarr Chsae',mlb:'Pete Alosno',history:'Ilinois'}[game];
 await page.setViewportSize({width,height:760});await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false};'}));await page.route(/posthog\.com/,r=>r.abort());
 await page.addInitScript(()=>{const instant='2026-12-23T20:00:00Z',Real=Date;window.Date=class extends Real{constructor(...args){super(...(args.length?args:[instant]));}static now(){return new Real(instant).getTime();}};
  localStorage.setItem('gofigure-daily-four-v1:2026-12-23',JSON.stringify({date:'2026-12-23',games:['history','nfl','mlb','pop'],locked:true}));
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.__share=text}});
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/'+game+'/');await page.getByRole('button',{name:'Got it',exact:true}).click();await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
 const input=page.getByRole('combobox'),help=page.locator('#guess-help'),status=page.locator('.guess-status');await expect(input).toBeVisible();
 await input.fill('zzzzzz');await input.press('Enter');await expect(help).toContainText('5 guesses left');
 await input.fill(typo);await input.press('Enter');await expect(help).toContainText('5 guesses left');await expect(page.getByRole('option',{name:correct,exact:true})).toBeVisible();
 await input.fill(miss);await page.getByRole('option',{name:miss,exact:true}).click();await expect(status).toContainText('Not on the board');await expect(help).toContainText('4 guesses left');
 await input.fill(prefix);await input.press('Enter');await expect(status).toContainText('1 found');await expect(help).toContainText('3 guesses left');
 await input.fill(correct);await input.press('Enter');await expect(help).toContainText('3 guesses left');
 await page.screenshot({path:`outputs/sports-autocomplete/${game}-${width}.png`,fullPage:true});
 for(const row of q.rows.slice(1,4)){await input.fill(row[1]);await page.getByRole('option',{name:row[1],exact:true}).click();}
 await expect(page.locator('.points-earned')).toContainText('4 / 5');await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);
 await page.getByRole('button',{name:'See score',exact:true}).click();await expect(page.getByRole('heading',{name:'4 / 15',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Share score',exact:true}).click();expect(await page.evaluate(()=>window.__share)).toContain('/'+game);
 await page.reload();await expect(page.getByRole('heading',{name:'4 / 15',exact:true})).toBeVisible();await page.getByRole('button',{name:'Review answers',exact:true}).click();await page.locator('[data-review-answer="4"]').click();await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
});

test.describe('Ancient Greece',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:375,height:667}});
 test('History round five offers touch suggestions without charging for typos',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-24T20:00:00Z'));
  await page.addInitScript(()=>localStorage.setItem('gofigure-daily-four-v1:2026-12-24',JSON.stringify({date:'2026-12-24',games:['history','nfl','mlb','pop'],locked:true})));
  await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false};'}));
  await page.route(/posthog\.com/,r=>r.abort());
  await page.goto('/history/');
  const button=name=>page.getByRole('button',{name,exact:true});
  await button('Got it').tap();
  await button('Start puzzle').tap();
  for(let i=0;i<4;i++){
   await button('Give up').tap();
   await button('Next round').tap();
  }
  const input=page.getByRole('combobox'),help=page.locator('#guess-help'),status=page.locator('.guess-status');
  const option=name=>page.getByRole('option',{name,exact:true});
  await expect(input).toBeVisible();
  await input.fill('Wreslting');
  await input.press('Enter');
  await expect(help).toContainText('5 guesses left');
  await expect(option('Wrestling')).toBeVisible();
  await input.fill('Box');
  await option('Boxing').tap();
  await expect(status).toContainText('Not on the board');
  await expect(help).toContainText('4 guesses left');
  await input.fill('spr');
  await option('Running').tap();
  await expect(status).toContainText('1 found');
  await expect(help).toContainText('3 guesses left');
  await page.reload();
  await expect(help).toContainText('3 guesses left');
  await input.fill('Running');
  await input.press('Enter');
  await expect(help).toContainText('3 guesses left');
 });
});

test.describe('Dec 26 History',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:375,height:667}});
 test('round five searches on input and supports tap and keyboard selection',async({page})=>{
  const p=release('history','2026-12-26').payload,q=p.questions[4];
  const miss=p.guessNames.find(name=>!q.rows.some(row=>row[1]===name));
  const hit=q.rows[0][1],alias=Object.keys(p.aliases).find(a=>p.aliases[a]===hit.toLowerCase());
  await page.clock.setFixedTime(new Date('2026-12-26T20:00:00Z'));
  await page.addInitScript(()=>localStorage.setItem('gofigure-daily-four-v1:2026-12-26',JSON.stringify({date:'2026-12-26',games:['history','nfl','mlb','pop'],locked:true})));
  await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false};'}));
  await page.route(/posthog\.com/,r=>r.abort());
  await page.goto('/history/');
  const tap=name=>page.getByRole('button',{name,exact:true}).tap();
  await tap('Got it');await tap('Start puzzle');
  for(let i=0;i<4;i++){await tap('Give up');await tap('Next round');}
  const input=page.getByRole('combobox'),help=page.locator('#guess-help'),status=page.locator('.guess-status');
  await input.tap();await expect(page.getByRole('option')).toHaveCount(0);
  await input.fill(miss+'z');await input.press('Enter');
  await expect(help).toContainText('5 guesses left');
  await input.fill(miss.slice(0,3));
  await page.getByRole('option',{name:miss,exact:true}).tap();
  await expect(status).toContainText('Not on the board');
  await expect(help).toContainText('4 guesses left');
  await input.fill(alias);await input.press('ArrowDown');
  await expect(page.getByRole('option',{selected:true})).toHaveText(hit);
  await input.press('Enter');await expect(status).toContainText('1 found');
  await expect(help).toContainText('3 guesses left');
  await page.reload();await expect(help).toContainText('3 guesses left');
 });
});
