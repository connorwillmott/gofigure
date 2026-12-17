const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const api=require('../../dist/games.js');
const date='2026-12-06';
const entries=api.definitions.filter(g=>!g.launchDate||g.launchDate<=date).map(g=>{const calendar=JSON.parse(fs.readFileSync(path.join(__dirname,'../../dist',g.calendar)));const r=api.releaseFor(g.id,calendar,date);const p=JSON.parse(fs.readFileSync(path.join(__dirname,'../../dist',r.file)));return {...g,edition:r.edition,payload:p,key:api.storageKey(g.id,r.edition,p)};});
const saved=(scores,index=5)=>({version:5,scoringVersion:2,index,analyticsCompleted:true,rounds:scores.map(score=>({score,guesses:[],hits:[],options:[],order:[0,1,2,3],outcome:score?'Partial credit':'Gave up',solved:false}))});
async function prepare(page,{states={},history,at='2026-12-06T20:00:00Z'}={}){
 await page.emulateMedia({reducedMotion:'reduce'});await page.route(/posthog\.com/,r=>r.abort());
 await page.addInitScript(({states,history,at})=>{const R=Date;window.__historyDate=at;window.Date=class extends R{constructor(...args){super(...(args.length?args:[window.__historyDate]));}};for(const[key,value]of Object.entries(states))if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value));if(history&&!localStorage.getItem('go-figure-history-v1'))localStorage.setItem('go-figure-history-v1',JSON.stringify(history));for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');},{states,history,at});
}
function seedHistory(){const records={};for(let i=0;i<12;i++){const day=new Date(Date.UTC(2026,10,24+i,20)).toISOString().slice(0,10);const r={game:'country',edition:'THEME-history-'+i,score:[0,2,4,6,8,10,12,14,15,12,9,11][i],date:day,completedAt:day+'T20:00:00Z'};records['country:'+r.edition]=r;}return {version:1,records};}

for(const g of entries)test(`${g.id}: finishing all rounds records zero once and shares the global streak`,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await prepare(page);await page.setViewportSize({width:390,height:740});await page.goto(g.href);
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<5;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();if(i===4){expect(await page.evaluate(()=>window.GoFigureHistory.streak(localStorage).todayComplete)).toBe(true);}
 await page.getByRole('button',{name:i===4?'See score':'Next round',exact:true}).click();}
 await expect(page.locator('[data-daily-streak]')).toHaveText('Streak saved · 1-day streak');
 await page.getByRole('button',{name:'Review answers',exact:true}).click();const button=page.getByRole('button',{name:'Your '+g.name+' scores',exact:true});await button.click();await expect(page.locator('.history-dialog')).toBeVisible();await expect(page.locator('.history-stat-totals dd').nth(0)).toHaveText('1');await expect(page.locator('.history-stat-totals dd').nth(1)).toHaveText('0.0');await expect(page.locator('.history-bar-column').first()).toContainText('1');
 await page.keyboard.press('Escape');await expect(button).toBeFocused();await page.reload();await expect(page.locator('[data-daily-streak]')).toHaveText('Streak saved · 1-day streak');
 await page.getByRole('button',{name:'Review answers',exact:true}).click();await page.locator('[data-review-answer="0"]').click();await page.getByRole('button',{name:'Back to score',exact:true}).click();
 expect(await page.evaluate(id=>window.GoFigureHistory.stats(localStorage,id).played,g.id)).toBe(1);
 await page.getByRole('link',{name:'Go Figure home',exact:true}).click();await expect(page.locator('.history-streak-current')).toContainText('1');
 await page.getByRole('button',{name:'Your '+g.name+' scores',exact:true}).click();await expect(page.locator('.history-dialog')).toBeVisible();expect(errors).toEqual([]);
});

for(const width of [320,390,1280])test(`home and category distribution at ${width}px`,async({page})=>{
 const country=entries.find(g=>g.id==='country');await prepare(page,{history:seedHistory(),states:{[country.key]:saved([2,2,2,3,3])}});await page.setViewportSize({width,height:844});await page.goto('/');
 await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('13');await expect(page.locator('#daily-streak .is-today')).toHaveAttribute('aria-current','date');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const button=page.getByRole('button',{name:'Your World scores',exact:true});await button.click();await expect(page.locator('.history-stat-totals dd').first()).toHaveText('13');await expect(page.locator('.history-bar-column')).toHaveCount(16);await expect(page.locator('.history-bar-column').first()).toContainText('1');
 expect(await page.locator('.history-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 if(width===390)await page.screenshot({path:path.resolve(__dirname,'../../../../outputs/gofigure-score-history-mobile.png')});
 await page.getByRole('button',{name:'Close score history',exact:true}).click();await expect(button).toBeFocused();
 if(width===390)await page.screenshot({path:path.resolve(__dirname,'../../../../outputs/gofigure-streak-home-mobile.png'),fullPage:true});
 if(width===1280)await page.screenshot({path:path.resolve(__dirname,'../../../../outputs/gofigure-streak-home-desktop.png'),fullPage:true});
});

test('historical scores import without inventing a streak; stats remain separate',async({page})=>{
 await prepare(page,{states:{'go-figure-country-v5-THEME-old':saved([2,2,2,4,5]),'go-figure-football-v1-NFL-999':saved([0,0,0,0,0]),'runway-review-go-figure-country-v5-THEME-demo':saved([2,2,2,4,5])}});await page.goto('/');
 await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('0');
 await page.getByRole('button',{name:'Your World scores',exact:true}).click();await expect(page.locator('.history-stat-totals dd').first()).toHaveText('1');await expect(page.locator('.history-stat-totals dd').nth(2)).toHaveText('15');await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Your NFL scores',exact:true}).click();await expect(page.locator('.history-stat-totals dd').first()).toHaveText('1');await expect(page.locator('.history-stat-totals dd').nth(2)).toHaveText('0');
});

test('cross-tab completion and Pacific rollover refresh the week without growing it twice',async({page})=>{
 await prepare(page);await page.goto('/');await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('0');const country=entries.find(g=>g.id==='country');
 await page.evaluate(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));window.dispatchEvent(new StorageEvent('storage',{key}));},{key:country.key,state:saved([0,0,0,0,0],4)});
 await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('1');await expect(page.locator('.history-streak-caption')).toHaveText('Today complete');
 await page.evaluate(()=>{window.__historyDate='2026-12-07T20:00:00Z';window.dispatchEvent(new Event('focus'));});await expect(page.locator('#daily-streak .history-streak-caption')).toHaveText('Finish any game to count today');await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('1');
 await page.evaluate(()=>{window.__historyDate='2026-12-08T20:00:00Z';window.dispatchEvent(new Event('focus'));});await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('0');
});

test('choice misses and board attempts have versioned analytics without typed guesses',async({page})=>{
 const g=entries.find(g=>g.id==='country');await prepare(page);await page.goto('/world/');await page.evaluate(()=>{window.__attempts=[];window.GoFigureAnalytics.track=(name,p)=>window.__attempts.push({name,...p});});
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();await page.locator('[data-choice]').filter({hasNotText:g.payload.questions[0].answer}).first().click();
 let events=await page.evaluate(()=>window.__attempts.filter(e=>e.name==='question_attempted'));expect(events).toHaveLength(1);expect(events[0]).toMatchObject({result:'incorrect',attempt_kind:'choice',attempt_number:1,question_id:'round-1'});expect(events[0].content_version).toMatch(/^qv1-/);expect(events[0].option_id).toMatch(/^option-/);
 for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
 const input=page.getByPlaceholder('Guess a country');await input.fill('Zambia');await page.getByRole('button',{name:'Guess',exact:true}).click();
 events=await page.evaluate(()=>window.__attempts.filter(e=>e.name==='question_attempted'));expect(events).toHaveLength(2);expect(events[1]).toMatchObject({result:'incorrect',attempt_kind:'board',attempt_number:1,question_id:'round-5'});expect(JSON.stringify(events)).not.toContain('Zambia');await input.fill('Zambia');await page.getByRole('button',{name:'Guess',exact:true}).click();expect(await page.evaluate(()=>window.__attempts.filter(e=>e.name==='question_attempted').length)).toBe(2);
});

test('review previews do not write scores or streaks',async({page})=>{
 await prepare(page);await page.goto('/world/?review=1&game=THEME-cities-and-countryside');await page.getByRole('button',{name:'Start puzzle',exact:true}).click();for(let i=0;i<5;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:i===4?'See score':'Next round',exact:true}).click();}
 await expect(page.locator('[data-daily-streak]')).toHaveCount(0);expect(await page.evaluate(()=>localStorage.getItem('go-figure-history-v1'))).toBeNull();await page.goto('/');await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText('0');expect(await page.evaluate(()=>window.GoFigureHistory.stats(localStorage,'country').played)).toBe(0);
});

test('a returning guest keeps the streak from the last legacy History game into the new batch', async ({page}, testInfo) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**/*', route => route.abort());
  await page.route('**/social-config.js*', route => route.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false}'}));
  await page.route('**/analytics.js*', route => route.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track(){}}'}));
  await page.addInitScript(() => {
    const day = localStorage.getItem('fixture-day') || '2026-12-18';
    const RealDate = Date;
    window.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [day + 'T20:00:00Z'])); }
      static now() { return RealDate.parse(day + 'T20:00:00Z'); }
    };
    localStorage.setItem('gofigure-four-format-note-v1', 'done');
    localStorage.setItem('gofigure-how-to-play-seen-v1-pop-culture', 'seen');
    localStorage.setItem('gofigure-daily-four-v1:' + day, JSON.stringify({
      date: day, games: ['country','history','nature','nfl'], locked: true
    }));
  });
  for (const [index, day] of ['2026-12-18','2026-12-19'].entries()) {
    if (index) await page.evaluate(day => localStorage.setItem('fixture-day', day), day);
    await page.goto('/history/');
    await page.locator('#start').click();
    const answer = await page.evaluate(async () => (await window.GoFigureCatalog).payload.questions[0].answer);
    await page.getByText(answer, {exact:true}).first().click();
    await page.locator('#next').click();
    for (let round = 1; round < 5; round++) {
      await page.locator('#give-up').click();
      await page.locator('#next').click();
    }
    await expect(page.locator('[data-final-score]')).toHaveText('2');
    await page.reload();
    await expect(page.locator('[data-daily-streak]')).toContainText((index+1) + '-day streak');
    await page.locator('#review-answers').click();
    await page.locator('[data-score-history=history]').click();
    await expect(page.locator('.history-stat-totals dd').first()).toHaveText(String(index+1));
    await expect(page.locator('.history-stat-totals dd').nth(1)).toHaveText('2.0');
    await expect(page.locator('.history-longest strong')).toHaveText(index ? '2 days' : '1 day');
    await page.screenshot({path:testInfo.outputPath('history-' + day + '.png')});
    await page.goto('/');
    await expect(page.locator('#daily-points')).toHaveText('2 / 60');
    await expect(page.locator('#daily-streak .history-streak-current strong')).toHaveText(String(index+1));
  }
});
