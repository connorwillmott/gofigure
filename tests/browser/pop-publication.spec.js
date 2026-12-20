const {test,expect}=require('@playwright/test');const fs=require('fs'),path=require('path');
const games=require('../../content/pop-culture/editions.json');const schedule=require('../../dist/pop/schedule.json');
const afterLastPop=new Date(Date.parse(schedule.releases.at(-1).date+'T08:00:00Z')+86400000).toISOString();
async function setDay(page,instant){await page.addInitScript(instant=>{const day=instant.slice(0,10);if(day>='2026-12-14')localStorage.setItem('gofigure-daily-four-v1:'+day,JSON.stringify({date:day,games:['country','pop','nfl','mlb'],locked:true,legacy:false}));const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[instant]));}static now(){return new RealDate(instant).getTime();}};},instant);}
async function start(page,g){const r=schedule.releases.find(r=>r.edition===g.id);await setDay(page,r.date+'T20:00:00Z');await page.goto('/pop/');const got=page.getByRole('button',{name:'Got it',exact:true});await got.click();await page.getByRole('button',{name:'Start puzzle',exact:true}).click();}
async function next(page){await page.getByRole('button',{name:'Next round',exact:true}).click();}
test.beforeEach(async({page})=>{await page.route(/posthog\.com/,r=>r.abort());});
for(const width of [390,1280])for(const g of games)test(`${g.id} ${g.theme} · ${width}px perfect game`,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width,height:width===390?700:900});await page.emulateMedia({reducedMotion:'reduce'});await start(page,g);
 for(let i=0;i<2;i++){await expect(page.locator('.round h2')).toHaveText(g.questions[i].prompt);await page.getByRole('button',{name:g.questions[i].answer,exact:true}).click();await expect(page.locator('.points-earned')).toContainText('2 / 2');await next(page);}
 await expect(page.locator('.round h2')).toHaveText(g.questions[2].prompt);await expect(page.locator('.odd-choices button')).toHaveCount(g.questions[2].rows.length+1);
 // The correct answer belongs only in its choice, never a leaked context heading.
 expect((await page.locator('.question-context').allTextContents()).join(' ')).not.toContain(g.questions[2].answer);
 await page.locator('[data-odd-choice]').filter({hasText:g.questions[2].answer}).click();await expect(page.locator('.points-earned')).toContainText('2 / 2');await expect(page.locator('.pop-rule-results li')).toHaveCount(g.questions[2].rows.length+1);await expect(page.locator('.odd-order')).not.toContainText('Actual order');await next(page);
 await expect(page.locator('.round h2')).toHaveText(g.questions[3].prompt);
 for(let pos=0;pos<4;pos++){let i=await page.locator('.sort-row').evaluateAll((r,p)=>r.map(x=>Number(x.dataset.item)).indexOf(p),pos);while(i>pos){await page.locator(`.sort-row[data-pos="${i}"] [data-step="-1"]`).click();i--;}}
 await page.getByRole('button',{name:'Submit ranking',exact:true}).click();await expect(page.locator('.points-earned')).toContainText('4 / 4');await next(page);
 const q=g.questions[4],input=page.locator('input[name=guess]');await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);
 for(const row of q.rows.slice(0,5)){await input.fill(row[1]);const option=page.getByRole('option',{name:row[1],exact:true});if(await option.isVisible())await option.click();else await input.press('Enter');}
 await expect(page.locator('.points-earned')).toContainText('5 / 5');await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);await page.getByRole('button',{name:'See score',exact:true}).click();await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();
 await page.reload();await page.evaluate(()=>window.GoFigureCatalog);await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();await page.getByRole('button',{name:'Review answers',exact:true}).click();await page.locator('[data-review-answer="0"]').click();await expect(page.locator('.points-earned')).toContainText('2 / 2');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
});

for(const [instant,expected] of [['2026-12-03T07:59:59Z',null],['2026-12-03T08:00:00Z','POP-001'],['2026-12-04T07:59:59Z','POP-001'],['2026-12-04T08:00:00Z','POP-002'],['2026-12-15T08:00:00Z','POP-013'],['2026-12-16T08:00:00Z','POP-021'],['2026-12-17T08:00:00Z','POP-014'],['2026-12-18T08:00:00Z','POP-032'],['2026-12-19T08:00:00Z','POP-035'],[schedule.releases.at(-1).date+'T08:00:00Z',schedule.releases.at(-1).edition],[afterLastPop,null]])test('Pacific release boundary '+instant,async({page})=>{
 await setDay(page,instant);await page.goto('/pop/?game=POP-012&day=12');const c=await page.evaluate(()=>window.GoFigureCatalog);expect(c.edition).toBe(expected);await expect(page).toHaveURL(/\/pop\/$/);await expect(page.locator('.pop-review-nav')).toHaveCount(0);if(!expected)await expect(page.locator('#game')).toContainText('not scheduled yet');
});
test('public score share and analytics use the separate Pop namespace',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{window.__popEvents=[];});
 // Exercise the game's analytics namespace without depending on provider boot
 // or the release server's deliberately disabled analytics implementation.
 await page.route('**/analytics.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track(name,properties){window.__popEvents.push({name,properties});}};'}));await start(page,games[0]);
 for(let i=0;i<5;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:i===4?'See score':'Next round',exact:true}).click();}
 await page.getByRole('button',{name:'Share score',exact:true}).click();const share=await page.evaluate(()=>navigator.clipboard.readText());expect(share).toContain('Go Figure: Pop Culture');expect(share).toContain('https://playgofigure.com/pop/');expect(share).not.toContain('game=');expect(share).not.toContain('/nfl/');
 const events=await page.evaluate(()=>window.__popEvents);expect(events.some(e=>e.name==='game_started'&&e.properties.question_style==='pop-culture')).toBe(true);expect(events.some(e=>e.name==='game_completed')).toBe(true);expect(events.some(e=>e.name==='scorecard_share_clicked')).toBe(true);
 expect(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('go-figure-football-')||k.startsWith('go-figure-country-')))).toBe(false);
 await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content','https://www.playgofigure.com/pop/share-preview.png');
});
test('schedule fetch failure gives an actionable message',async({page})=>{await page.route('**/pop/schedule.json',r=>r.fulfill({status:503,body:'unavailable'}));await page.goto('/pop/');await expect(page.getByRole('alert')).toContainText('reload');});
