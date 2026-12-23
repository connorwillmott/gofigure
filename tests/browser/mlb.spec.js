const {test,expect}=require('@playwright/test');
const fs=require('fs'),path=require('path');
const schedule=require('../../dist/mlb/schedule.json');
const {storageKey}=require('../../dist/games.js');
const out=path.resolve(__dirname,'../../../../outputs');
const game=day=>{const release=schedule.releases.find(r=>r.day===day);if(!release)throw Error('Unscheduled MLB day '+day);return JSON.parse(fs.readFileSync(path.join(__dirname,'../../dist/mlb',release.file)));};
const afterLastMLB=new Date(Date.parse(schedule.releases.at(-1).date+'T08:00:00Z')+86400000).toISOString();
async function setup(page,instant='2026-12-06T20:00:00Z',reduce=true){
 await page.addInitScript(instant=>{const Real=Date;window.Date=class extends Real{constructor(...a){super(...(a.length?a:[instant]));}static now(){return new Real(instant).getTime();}};const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());localStorage.setItem('gofigure-daily-four-v1:'+day,JSON.stringify({date:day,games:['country','pop','nfl','mlb'],locked:true}));window.__events=[];window.__shares=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.__copied=text}});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>window.__shares.push(data)});},instant);
 await page.route(/posthog\.com/,r=>r.abort());
 await page.route('**/analytics.js',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureAnalytics={track:(name,properties)=>window.__events.push({name,properties})};'}));
 await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
}
async function start(page,url='/mlb/'){
 await page.goto(url);await page.getByRole('button',{name:'Got it',exact:true}).click();await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
}
async function arrange(page,order){for(const [pos,item]of order.entries()){for(;;){const current=(await page.locator('.sort-row').evaluateAll(rows=>rows.map(r=>Number(r.dataset.item)))).indexOf(item);if(current===pos)break;await page.locator(`.sort-row[data-pos="${current}"] button[data-step="-1"]`).click();}}}
async function next(page,last=false){await page.getByRole('button',{name:last?'See score':'Next round',exact:true}).click();}
const noOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
for(const release of schedule.releases)for(const width of [375,1280])test(`MLB ${release.day} complete sourced five-round game at ${width}px`,async({page})=>{
 const g=game(release.day);await setup(page,release.date+'T20:00:00Z');await page.setViewportSize({width,height:width<600?700:850});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await start(page,`/mlb/?review=1&day=${release.day}`);
 const loaded=await page.evaluate(async()=>{const c=await window.GoFigureCatalog;return {edition:c.edition,date:c.gameDate};});expect(loaded).toEqual({edition:release.id,date:release.date});
 for(const q of g.questions.slice(0,2)){
  await expect(page.locator('.round h2')).toHaveText('Guess the stat');await expect(page.locator('.question-context')).toContainText(String(q.year));await noOverflow(page);
  await page.getByRole('button',{name:q.answer,exact:true}).click();await expect(page.locator('.points-earned')).toContainText('2 / 2');await next(page);
 }
 const odd=g.questions[2];await expect(page.locator('.round h2')).toHaveText(odd.comparisonPrompt||odd.oddPrompt||'Who had the fewest?');await expect.poll(async()=>(await page.locator('.round h2, .question-context').allTextContents()).join(' ')).toContain(String(odd.year));await page.locator('[data-odd-choice]').filter({hasText:odd.oddOut.country}).click();expect(odd.rows.length+1).toBeGreaterThanOrEqual(5);expect(odd.rows.length+1).toBeLessThanOrEqual(7);await expect(page.locator('.odd-order .row')).toHaveCount(odd.rows.length+1);await next(page);
 await expect(page.locator('.question-context')).toContainText(String(g.questions[3].year));await expect(page.locator('.question-context')).not.toContainText('countries');await arrange(page,g.questions[3].order);await page.getByRole('button',{name:'Submit ranking',exact:true}).click();await expect(page.locator('.points-earned')).toContainText('4 / 4');await noOverflow(page);await next(page);
 const board=g.questions[4];await expect(page.locator('.country-board .row')).toHaveCount(board.boardLimit);await expect(page.locator('.question-context')).toContainText(board.boardTitle);await expect(page.locator('.country-board img')).toHaveCount(0);
 const input=page.locator('#country-guess-form input[name="guess"]');
 // Every player board now uses the league-wide picker, including older editions.
 await expect(input).toHaveAttribute('role','combobox');
 await expect(page.getByRole('listbox')).toBeHidden();
 for(const [i,row]of board.rows.slice(0,5).entries()){
  await input.fill(row[1]);
  if(i===0&&await input.getAttribute('role')==='combobox')await page.getByRole('option',{name:row[1],exact:true}).click();else await input.press('Enter');
  if(i<4)await expect(page.locator('#guess-help')).toContainText(`${4-i} ${4-i===1?'guess':'guesses'} left`);
 }
 await expect(page.locator('.points-earned')).toContainText('5 / 5');await expect(page.locator('.country-board .row')).toHaveCount(board.boardLimit);for(const row of board.rows)await expect(page.locator('.country-board')).toContainText(row[1]);await noOverflow(page);await next(page,true);
 await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Start over',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Share score',exact:true}).click();expect(await page.evaluate(()=>window.__copied)).toContain('https://playgofigure.com/mlb/');expect(await page.evaluate(()=>window.__shares[0])).toEqual({text:await page.evaluate(()=>window.__copied)});
 await page.reload();await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();await page.getByRole('button',{name:'Review answers',exact:true}).click();await page.locator('[data-review-answer="0"]').click();await expect(page.locator('.outcome')).toHaveText('Correct');await page.getByRole('button',{name:'Back to score',exact:true}).click();await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();expect(errors).toEqual([]);
});
test('MLB second chances, two misses, ranking pairs, board duplicates, give-up and hub share stay separate',async({page})=>{
 const g=game(1);await setup(page);await page.setViewportSize({width:390,height:720});await start(page);
 const q=g.questions[0];await page.getByRole('button',{name:q.options.find(a=>a!==q.answer),exact:true}).click();await page.reload();await page.getByRole('button',{name:q.answer,exact:true}).click();await expect(page.locator('.points-earned')).toContainText('1 / 2');await next(page);
 for(const wrong of g.questions[1].options.filter(a=>a!==g.questions[1].answer).slice(0,2))await page.getByRole('button',{name:wrong,exact:true}).click();await expect(page.locator('.points-earned')).toContainText('0 / 2');await next(page);
 await page.getByRole('button',{name:'Give up',exact:true}).click();await next(page);
 const order=g.questions[3].order;await arrange(page,[order[3],...order.slice(0,3)]);await page.getByRole('button',{name:'Submit ranking',exact:true}).click();await expect(page.locator('.points-earned')).toContainText('2 / 4');await next(page);
 const name=g.questions[4].rows[0][1];const input=page.getByRole('combobox');await input.fill(name.split(' ').at(-1));await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('4 guesses left');await input.fill(name);await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('4 guesses left');await expect(page.locator('.guess-status')).toContainText('already tried');await page.getByRole('button',{name:'Give up',exact:true}).click();await expect(page.locator('.points-earned')).toContainText('1 / 5');await next(page,true);await expect(page.getByRole('heading',{name:'4 / 15',exact:true})).toBeVisible();
 await expect(page.locator('#other-games .game-tile')).toHaveCount(3);await expect(page.locator('#other-games [data-game="mlb"]')).toHaveCount(0);
 expect((await page.evaluate(()=>window.__events)).filter(e=>e.name==='question_completed')).toHaveLength(5);expect((await page.evaluate(()=>window.__events)).filter(e=>e.name==='question_completed').every(e=>e.properties.edition==='MLB-001'&&e.properties.question_style==='baseball')).toBe(true);
 await page.getByRole('link',{name:'Go Figure home',exact:true}).click();await expect(page.locator('#daily-points')).toHaveText('4 / 60');await expect(page.locator('[data-game="mlb"]')).toContainText('4/15');await page.getByRole('button',{name:'Share all scores',exact:true}).click();expect(await page.evaluate(()=>window.__copied)).toContain('⚾ MLB: 4/15');expect(await page.evaluate(()=>window.__copied)).toContain('Total: 4/60');
});
for(const [instant,theme]of[['2026-12-06T07:59:59Z',null],['2026-12-06T08:00:00Z','The 2026 season'],['2026-12-07T07:59:59Z','The 2026 season'],['2026-12-07T08:00:00Z','Red Sox, 2004'],...schedule.releases.filter(r=>['2026-12-15','2027-01-04'].includes(r.date)).map(r=>[r.date+'T08:00:00Z',r.themeLabel||game(r.day).theme]),[schedule.releases.at(-1).date+'T08:00:00Z',game(schedule.releases.at(-1).day).theme],[afterLastMLB,null]])test(`MLB Pacific calendar ${instant}`,async({page})=>{
 await setup(page,instant);await page.goto('/mlb/?day=30&game=MLB-030');await expect(page).toHaveURL(/\/mlb\/$/);if(theme)await expect(page.locator('.daily-theme')).toContainText(theme);else await expect(page.locator('#game')).toContainText('not scheduled yet');
});
test('MLB missing data is explicit and does not break other games',async({page})=>{await setup(page);await page.route('**/mlb/day-1.json',r=>r.fulfill({status:503,body:'unavailable'}));await page.goto('/mlb/');await expect(page.getByRole('alert')).toContainText('couldn’t load');await page.goto('/');await expect(page.locator('#daily-points')).toHaveText('—');await expect(page.getByRole('link',{name:'Play NFL',exact:true})).toBeVisible();});
for(const reduced of [false,true])test(`MLB intro, complete reveal and mobile keyboard layout, reduced=${reduced}`,async({page})=>{
 await setup(page,'2026-12-06T20:00:00Z',reduced);await page.setViewportSize({width:390,height:740});await page.goto('/mlb/');await expect(page.locator('.baseball-diamond')).not.toHaveClass(/is-playing/);await page.getByRole('button',{name:'Got it',exact:true}).click();await expect(page.locator('.baseball-diamond')).toHaveClass(/is-playing/);await page.screenshot({path:path.join(out,`mlb-landing-${reduced?'reduced':'motion'}.png`),fullPage:true});await page.getByRole('button',{name:'Start puzzle',exact:true}).click();for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await next(page);}await page.setViewportSize({width:390,height:430});await page.getByRole('combobox').focus();await noOverflow(page);await page.screenshot({path:path.join(out,'mlb-board-keyboard.png'),fullPage:true});await page.getByRole('button',{name:'Give up',exact:true}).click();await expect(page.locator('.country-reveal-name')).toHaveCount(reduced?0:game(1).questions[4].boardLimit);await next(page,true);await expect(page.getByRole('heading',{name:'0 / 15',exact:true})).toBeVisible();await page.screenshot({path:path.join(out,'mlb-score.png'),fullPage:true});
});
test('MLB official nickname, sole partial name, ambiguity and short keyboard viewport',async({page})=>{
 await setup(page);await page.setViewportSize({width:390,height:740});await start(page,'/mlb/?review=1&day=2');for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await next(page);}
 const input=page.getByRole('combobox');await input.fill('Martinez');await input.press('Enter');await expect(page.locator('.guess-status')).toContainText('More than one name matches. Add more of the name. No guess used.');await expect(page.locator('#guess-help')).toContainText('5 guesses left');
 await input.fill('Big Papi');await input.press('Enter');await expect(page.locator('.is-hit')).toContainText('David Ortiz');await input.fill('Ortiz');await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('4 guesses left');
 await input.fill('Manny Ram');await expect(page.locator('[data-country-suggestion]')).toHaveCount(1);await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('3 guesses left');await expect(page.locator('.is-hit')).toContainText(['David Ortiz','Manny Ramirez']);
 await page.setViewportSize({width:390,height:430});await input.focus();await page.waitForTimeout(100);const first=await page.locator('.country-board .row').first().boundingBox();expect(first.y).toBeGreaterThanOrEqual(0);expect(first.y+first.height).toBeLessThanOrEqual(431);await noOverflow(page);
});
