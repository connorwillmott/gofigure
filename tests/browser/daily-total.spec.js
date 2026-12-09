const {test,expect}=require('@playwright/test');
const {storageKey}=require('../../dist/games.js');
const path=require('node:path');
const entries=[['country','/world/','country-games','THEME-out-of-office',require('../../dist/content/themes/out-of-office.json')],['nfl','/nfl/','football','NFL-016',require('../../dist/nfl/day-16.json')],['pop','/pop/','pop-culture','POP-007',require('../../dist/pop/games/pop-007.json')]];
const keys=Object.fromEntries(entries.map(([id,,,edition,p])=>[id,storageKey(id,edition,p)]));
const saved=(scores,index=5)=>({version:5,scoringVersion:2,index,rounds:scores.map(score=>({score,guesses:[],options:[],outcome:score?'Correct':'Gave up'}))});
const demo={country:saved([2,2,1,3,4]),nfl:saved([2,1,0,2,2]),pop:saved([2,2,null,null,null],2)};
async function setup(page,states={}){
 await page.emulateMedia({reducedMotion:'reduce'});await page.route(/posthog\.com/,r=>r.abort());
 await page.addInitScript(({keys,states})=>{const R=Date;window.Date=class extends R{constructor(...a){super(...(a.length?a:['2026-12-05T20:00:00Z']));}};for(const [id,state]of Object.entries(states))if(!localStorage.getItem(keys[id]))localStorage.setItem(keys[id],JSON.stringify(state));for(const style of ['country-games','football','pop-culture'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');window.__nativeShares=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text;}}});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>window.__nativeShares.push(data)});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});},{keys,states});
}
for(const width of [320,390,1280])test(`daily total and complete native share at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:760});await setup(page,demo);await page.goto('/');
 await expect(page.locator('#daily-points')).toHaveText('23 / 45');await expect(page.locator('[data-game="pop"] .game-score')).toHaveText('4/15');
 await page.getByRole('button',{name:'Share all scores',exact:true}).click();await expect(page.locator('#daily-share-status')).toHaveText('Scores copied.');
 const data=await page.evaluate(()=>({text:window.__copied,shares:window.__nativeShares}));
 expect(data.text).toContain('World: 12/15');expect(data.text).toContain('NFL: 7/15');expect(data.text).toContain('Pop Culture: 4/15 · Playing');expect(data.text).toContain('Total: 23/45');expect(data.text).toContain('Dec 5, 2026');expect(data.text).toContain('https://playgofigure.com/?ref=scorecard');expect(data.shares[0]).toEqual({text:data.text});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 if(width===390)await page.screenshot({path:path.resolve(__dirname,'../../../../outputs/gofigure-daily-total-mobile.png'),fullPage:true});
 if(width===1280)await page.screenshot({path:path.resolve(__dirname,'../../../../outputs/gofigure-daily-total-desktop.png'),fullPage:true});
});
for(const [id,url,, ,payload] of entries)test(`${id} logo returns home and preserves play`,async({page})=>{
 await page.setViewportSize({width:390,height:760});await setup(page);await page.goto(url);
 const logo=page.getByRole('link',{name:'Go Figure home',exact:true});await expect(logo).toHaveAttribute('href','/');await expect(logo).toHaveCSS('text-decoration-line','none');
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();await page.getByRole('button',{name:payload.questions[0].answer,exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();await logo.click();
 await expect(page).toHaveURL(/\/$/);await expect(page.locator('#daily-points')).toHaveText('2 / 45');await expect(page.locator(`[data-game="${id}"]`)).toContainText('2/15');
 await page.getByRole('link',{name:'Continue '+({country:'World',nfl:'NFL',pop:'Pop Culture'}[id]),exact:true}).click();await expect(page.locator('#progress')).toHaveText('Round 2 of 5');
});
test('midnight resets the daily total to the next editions without removing old scores',async({page})=>{
 await setup(page,demo);await page.goto('/');await expect(page.locator('#daily-points')).toHaveText('23 / 45');
 await page.evaluate(()=>{const R=Date;window.Date=class extends R{constructor(...a){super(...(a.length?a:['2026-12-06T20:00:00Z']));}};window.dispatchEvent(new Event('focus'));});
 await expect(page.locator('#daily-points')).toHaveText('0 / 60');await expect(page.locator('#share-day')).toBeDisabled();expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).rounds[0].score,keys.country)).toBe(2);
});
test('zero completed scores still share and missing data does not invent a denominator',async({page})=>{
 await setup(page,{country:saved([0,0,0,0,0])});await page.goto('/');await expect(page.locator('#daily-points')).toHaveText('0 / 45');await expect(page.locator('#share-day')).toBeEnabled();
 await page.route('**/pop/schedule.json',r=>r.fulfill({status:503,body:'unavailable'}));await page.reload();await expect(page.locator('#daily-points')).toHaveText('—');await expect(page.locator('#share-day')).toBeDisabled();await expect(page.locator('#daily-share-status')).toContainText('Couldn’t load all scores');
});
test('new scores from another tab refresh the total',async({page})=>{
 await setup(page);await page.goto('/');await expect(page.locator('#daily-points')).toHaveText('0 / 45');
 await page.evaluate(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));window.dispatchEvent(new StorageEvent('storage',{key}));},{key:keys.country,state:demo.country});
 await expect(page.locator('#daily-points')).toHaveText('12 / 45');
});
test('a daily share referral follows a selected game while the visible URL stays clean',async({page})=>{
 await setup(page);await page.goto('/?ref=scorecard');await expect(page).toHaveURL(/\/$/);await page.getByRole('link',{name:'Play World',exact:true}).click();await expect(page).toHaveURL(/\/world\/$/);expect(await page.evaluate(()=>window.GoFigureUrlContext.shareReferral)).toBe(true);
});

test('background home refresh preserves copied-score feedback when scores are unchanged',async({page})=>{await setup(page,demo);await page.goto('/');await expect(page.locator('#daily-points')).toHaveText('23 / 45');await page.getByRole('button',{name:'Share all scores',exact:true}).click();await expect(page.locator('#daily-share-status')).toHaveText('Scores copied.');await page.evaluate(()=>new Promise(resolve=>{const observer=new MutationObserver(()=>{observer.disconnect();resolve();});observer.observe(document.querySelector('#daily-games'),{childList:true});window.dispatchEvent(new Event('focus'));}));await expect(page.locator('#daily-share-status')).toHaveText('Scores copied.');});
