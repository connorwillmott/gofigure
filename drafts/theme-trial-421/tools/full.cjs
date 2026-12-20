const {chromium}=require('../../../node_modules/@playwright/test'),fs=require('node:fs'),assert=require('node:assert/strict'),{grade,puzzlesFor}=require('../../../lib/social/scorer'),t=require('../../../dist/text');
const addr=require('node:url').pathToFileURL(require('node:path').resolve('.preview/index.html')).href;
const {all,batch}=JSON.parse(fs.readFileSync('.preview/index.html','utf8').split('js}=')[1].split(';\nconst $=')[0]);
const games=Object.keys(all).filter(k=>new RegExp(process.argv[2]||'.').test(k));
assert(games.length,'No games matched the review filter');
async function play(b,file,w){
const d=all[file],cat=d.gameFamily,folder=cat==='country'?'world':cat;
const title={country:'World',history:'History',nature:'Nature & Science',nfl:'NFL',mlb:'MLB',pop:'Pop Culture'}[cat],sport={nfl:'football',mlb:'baseball',country:'country'}[cat]||'pop-culture';
const catalog={manifest:{releaseSchedule:[{edition:d.id,date:'2026-12-17'}]},sport,gameId:cat,gameName:title,edition:d.id,gameDate:'2026-12-17',payload:d};
if(cat==='history'||cat==='nature')catalog.introArt='/'+cat+'/intro.svg';
const outer=await b.newPage({viewport:{width:w,height:810},reducedMotion:'reduce',isMobile:w<500,hasTouch:w<500});let page=outer;
const errors=[];outer.setDefaultTimeout(8000);outer.on('pageerror',e=>errors.push(e.message));
try{
await outer.route('**/*',route=>{if(route.request().url()===addr)return route.continue();errors.push(route.request().url().slice(0,85));return route.abort()});
await outer.goto(addr);await outer.evaluate(k=>{mode='all';go(k)},file.split('.')[0]);await outer.locator('#play').click();
await outer.frameLocator('#frame').locator('#start').waitFor();
page=outer.frames()[1];
const click=async s=>page.locator(s).first().click({timeout:5500});
const qs=puzzlesFor(cat,d),trans=[],snap=async i=>{const width=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(width>1)errors.push('overflow '+i+' '+width);trans.push((await page.locator('#game').innerText()).replaceAll(/\s+/g,' '))};
await page.waitForLoadState('load');await page.evaluate(async()=>{await Promise.allSettled([...document.images].map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
await click('#start');await page.locator('[data-choice]').first().waitFor();
let rounds=[];
for(let i=0;i<3;i++){
 const q=qs[i],odd=i===2;await snap(i);assert(trans[i].includes(q.clue||q.prompt),file+' prompt '+i+' '+trans[i].slice(0,140));if(!i&&cat==='country'){await click('#expand');assert.equal(await page.locator('#extra-countries li:visible').count(),q.rows.length-4);await click('#expand')}
 const target=odd?q.oddOut.country:q.answer;
 const buttons=page.locator(odd?'[data-odd-choice]':'[data-choice]');const attempts=[];
 if(w>500&&i===0){const wrong=q.options.find(x=>x!==target);await buttons.nth((await buttons.allTextContents()).map(x=>x.trim()).indexOf(wrong)).click();attempts.push(wrong)}
 if(odd){let idx=(await page.locator('.odd-choice-country').allTextContents()).map(x=>x.trim()).indexOf(target);if(idx<0)idx=(await buttons.allTextContents()).findIndex(t=>t.includes(target));assert(idx>=0,target);await buttons.nth(idx).click();}else{let n=(await buttons.allTextContents()).findIndex(x=>x.trim()===target);assert(n>=0,target);await buttons.nth(n).click()}
 attempts.push(odd?'odd-out':target);rounds.push({attempts,gaveUp:false});
 assert((await page.locator('#game').textContent()).includes(q.detail),file+' missing reveal '+i+' '+q.detail);await click('#next')
}
await snap(3);const order=[...qs[3].order];if(w>500)[order[1],order[2]]=[order[2],order[1]];
for(const [pos,item] of order.entries()){
const row=page.locator('.sort-row[data-item="'+item+'"]');for(let j=0;j<4&&+await row.getAttribute('data-pos')>pos;j++) await row.locator('[data-step="-1"]').click();
}
rounds.push({order,gaveUp:false});await click('#commit');await click('#next');await snap(4);assert.equal(await page.locator('details.board-candidates').count(),0);assert.equal(await page.locator('#country-guess-form input[role=combobox]').count(),1);
const field=page.locator('#country-guess-form input'),guess=async v=>{await field.fill(v);await field.press('Enter')};
const q=qs[4],ns=q.rows.map(r=>r[1]),ids=w>500?[ns.length-1,ns.length-2,ns.length-3,ns.length-4,ns.length-5]:[0,1,2,3,4];
if(file==='nature1.json'){for(const name of ['crescent','gibbous','quarter']){await guess(name);assert.match(await page.locator('#game').innerText(),/No guess used/i)}}await guess('zzzzxyzqq');assert.match(await page.locator('#game').innerText(),/No guess used/i);
for(const [i,id] of ids.entries()){
 const sample=w>500&&cat!=='country'&&Object.entries(d.aliases).find(([alias,n])=>n===t.normalize(ns[id]))?.[0];
 const lit=Object.keys(d.literalAliases||{}).find(a=>d.literalAliases[a]===ns[id]);await guess(lit||sample||ns[id]);
 if(i===0){await guess(ns[id]);assert.match(await page.locator('#game').innerText(),/already tried|already found/i)}
}
rounds.push({guesses:ids,gaveUp:false});
await click('#next');let score=grade(cat,d,{version:2,rounds}).points;
await page.waitForFunction(n=>Number(document.querySelector('[data-final-score]')?.textContent)===n,score);
await click('#review-answers');assert.equal(await page.locator('[data-review-answer]').count(),5);await click('[data-review-answer="4"]');await click('#next');await click('#copy');
assert(trans[2].includes(qs[2].comparisonPrompt||'Find the odd one out'));assert(!trans[4].includes('Choose from'));assert.deepEqual(errors,[]);fs.writeFileSync('.preview/logs/'+file+'-'+w+'.txt',trans.join('\n'));
console.log(file,w,score,'OK');
}catch(e){console.error('ERROR',file,w,e.message.slice(0,180),(await page.locator('body').innerText()).slice(-270));process.exitCode=1}finally{await outer.close()}
}
(async()=>{const b=await chromium.launch({...(process.env.GF421_BROWSER==='chromium'?{}:{channel:'chrome'}),headless:true});try{
let tasks=(process.argv[3]?[+process.argv[3]]:[360,1152]).flatMap(w=>games.filter(g=>true||['nfl04','mlb57','history32','nature46','country32'].includes(g)).map(g=>[g,w]));async function run(){while(tasks.length){const [f,w]=tasks.shift();await play(b,f,w)}}
await Promise.all([run(),run(),run(),run()])
}finally{await b.close()}})()
