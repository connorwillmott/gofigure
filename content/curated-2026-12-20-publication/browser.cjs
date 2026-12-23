// Every draft uses the current public page/renderer. Account sync and analytics
// are disabled by the isolated local server; these results are not fact checks.
const fs=require('node:fs'),path=require('node:path'),c=require('./browser-common.cjs');
const {chromium,expect}=require(c.root+'/node_modules/@playwright/test');
const {rankingIndices,rankingScore}=require(c.root+'/dist/formats');
const base='http://127.0.0.1:'+Number(process.env.PORT||4322),out=path.join(__dirname,'browser-runs');fs.mkdirSync(out,{recursive:true});
const mode=process.env.GF60_MODE||'correct',keys=process.env.GF60_KEYS?.split(','),groups=process.env.GF60_GAMES?.split(',');
const items=c.entries().filter(x=>(!keys||keys.includes(x.key))&&(!groups||groups.includes(x.group)));
const viewports=process.env.GF60_VIEWS==='phone'?[{width:390,height:760}]:process.env.GF60_VIEWS==='desktop'?[{width:1280,height:900}]:[{width:390,height:760},{width:1280,height:900}];
const assetHashes=Object.fromEntries(['dist/history.js','dist/social.js','dist/nfl/catalog.js','dist/mlb/catalog.js','lib/social/catalog.js','dist/answer-catalogs.js','dist/nfl/player-search.js','dist/mlb/player-search.js'].map(f=>[f,c.digest(fs.readFileSync(path.join(c.root,f)))]));
const report={started:new Date().toISOString(),catalogMode:'dated-public',harnessHash:c.digest(fs.readFileSync(__filename)),assetHashes,uiHash:c.uiHash(),mode,results:[],failures:[]};
const literal=s=>new RegExp('^'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$');
async function overflow(page,round){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow Q'+round).toBe(true);expect(await page.locator('#game .row').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)),'row overflow Q'+round).toBe(true);}
async function next(page){await expect(page.locator('#next')).toBeEnabled();await page.locator('#next').click();}
function keyFor(value,game,payload){if(game==='country')return c.text.canonicalCountry(value);return payload.aliases?.[c.norm(value)]||c.norm(value);}
function inputFor(name,pool,game,payload,prefix=false){
 const key=keyFor(name,game,payload),entry=pool.find(x=>keyFor(x.name,game,payload)===key);if(!entry)throw Error('Picker missing '+name);
 if(prefix)for(let n=3;n<entry.name.length;n++){const value=entry.name.slice(0,n),found=c.text.resolveCatalogGuess(value,pool);if(found&&keyFor(found.name,game,payload)===key)return {entry,value,prefix:true};}
 const alias=entry.aliases?.find(a=>{const found=c.text.resolveCatalogGuess(a,pool);return found&&keyFor(found.name,game,payload)===key;});return {entry,value:alias||entry.name,prefix:false};
}
async function complete(page,item,viewport){
 const initial=c.candidate(item),publication=true,publicDate=item.date,stored=initial,payload=stored,qs=c.canonical(item,payload),pool=c.catalog(payload,item.game),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base+'/'))external.push(r.url());});
 await page.addInitScript(({day})=>{localStorage.setItem('gofigure-four-format-note-v1','done');const Real=Date;window.Date=class extends Real{constructor(...args){super(...(args.length?args:[day+'T20:00:00Z']));}static now(){return Real.parse(day+'T20:00:00Z');}};for(const style of ['country-games','football','pop-culture','baseball'])localStorage.setItem('gofigure-how-to-play-seen-v1-'+style,'seen');Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.__copied=text}});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>window.__native=data});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});},{day:publicDate||'2026-12-20'});
 await page.route('**/*',r=>{const u=r.request().url();return /^https?:/.test(u)&&!u.startsWith(base+'/')?r.abort():r.continue();});
 const href=c.games.definitions.find(d=>d.id===item.game).href;
 if(publication){
  await page.goto(base+'/?choose='+item.game);await page.locator('[data-pick],.game-tile').first().waitFor();
  await expect(page.locator('.game-tile.is-loading')).toHaveCount(0);
  const notice=page.locator('.format-note').getByRole('button',{name:'Got it'});if(await notice.isVisible())await notice.click();
  const choices=await page.locator('[data-pick]').evaluateAll(nodes=>nodes.map(n=>n.dataset.pick));
  if(choices.length){const selected=[item.game,...choices.filter(id=>id!==item.game)].slice(0,4);for(const id of selected)await page.locator('[data-pick="'+id+'"]').click();await page.locator('#lock-four').click();await expect(page.locator('.four-picker')).toHaveCount(0);}
  await page.goto(base+href);
 }else await page.goto(base+href+'?review=1&draft='+encodeURIComponent(item.key),{waitUntil:'domcontentloaded'});
 const loaded=await page.evaluate(async({game})=>{const x=await window.GoFigureCatalog,digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x.payload)));return{id:x.edition,date:x.gameDate,hash:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join(''),submissionHash:await window.GoFigureSocial.fingerprint(x.payload,game)};},{game:item.game});
 const expectedHash=c.digest(stored);expect(loaded.id).toEqual(payload.id);expect(loaded.date).toEqual(publicDate);expect(loaded.hash,'actual public runtime payload hash').toBe(expectedHash);
 const backendSubmissionHash=c.backend.release(item.game,publicDate).hash;expect(loaded.submissionHash,'actual client/server submission fingerprint parity').toBe(backendSubmissionHash);
 await page.getByRole('button',{name:'Start puzzle',exact:true}).waitFor();const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 let prefixChecked=false,tapChecked=false,decoyChecked=false,duplicatesChecked=false,invalidChecked=false,clarificationsChecked=0;
 for(let i=0;i<5;i++){
  const q=qs[i];await expect(page.locator('.round h2')).not.toBeEmpty();await overflow(page,i+1);
  if(i<2){
   const expand=page.locator('#expand');if(await expand.count()){await expand.click();await overflow(page,i+1);await expand.click();}
   if(mode==='mixed')await page.locator('[data-choice]').filter({hasText:literal(q.options.find(s=>s!==q.answer))}).click();
   await page.locator('[data-choice]').filter({hasText:literal(q.answer)}).click();
  }else if(i===2){
   if(mode==='mixed')await page.locator('[data-odd-choice]').filter({hasNot:page.locator('.odd-choice-country').filter({hasText:literal(q.oddOut.country)})}).first().click();
   await page.locator('[data-odd-choice]').filter({has:page.locator('.odd-choice-country').filter({hasText:literal(q.oddOut.country)})}).click();
  }else if(i===3){
   const order=[...rankingIndices(q)];if(mode==='mixed')[order[0],order[1]]=[order[1],order[0]];
   for(const [pos,index]of order.entries()){let current=Number(await page.locator(`.sort-row[data-item="${index}"]`).getAttribute('data-pos'));while(current-->pos)await page.locator(`.sort-row[data-item="${index}"] [data-step="-1"]`).click();}
   await page.locator('#commit').click();
  }else{
   const input=page.locator('#country-guess-form input');await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);
   await input.fill('zznotananswerzz');await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('5 guesses left');invalidChecked=true;
   const ambiguous=pool.map(p=>p.name.split(' ')[0]).find(value=>value.length>=3&&c.text.catalogGuessResult(value,pool,q.askForDetail).reason==='ambiguous');
   if(ambiguous){await input.fill(ambiguous);await input.press('Enter');await expect(page.locator('.guess-status')).toContainText('More than one name matches');await expect(page.locator('#guess-help')).toContainText('5 guesses left');}
   for(const term of q.askForDetail||[]){await input.fill(term);await input.press('Enter');await expect(page.locator('.guess-status')).toContainText('Be more specific. No guess used.');await expect(page.locator('#guess-help')).toContainText('5 guesses left');clarificationsChecked++;}
   const hits=mode==='mixed'?3:5;
   for(let j=0;j<hits;j++){
    const target=inputFor(q.rows[j][1],pool,item.game,payload,j===1);await input.fill(target.value);
    if(j===2&&c.text.boardSuggestionMode(pool,q.boardLimit,c.answers.enabled(payload,item.game)?'browse':q.suggestions??true)!=='recall'){
     const option=page.locator('[data-country-name="'+encodeURIComponent(target.entry.name)+'"]');await expect(option).toBeVisible();await option.click();tapChecked=true;
    }else{await input.press('Enter');if(target.prefix)prefixChecked=true;}
    if(j===0){await input.fill(target.value);await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('4 guesses left');duplicatesChecked=true;}
    if(j===0&&viewport.width<500){await page.setViewportSize({width:viewport.width,height:520});await input.focus();await expect(input).toBeVisible();await overflow(page,5);}
   }
   if(mode==='mixed'){
    const winners=new Set(q.rows.slice(0,q.boardLimit).map(r=>keyFor(r[1],item.game,payload))),decoy=pool.find(p=>!winners.has(keyFor(p.name,item.game,payload))&&c.text.resolveCatalogGuess(p.name,pool,q.askForDetail)?.name===p.name);
    if(!decoy)throw Error('No unambiguous picker decoy');await input.fill(decoy.name);await input.press('Enter');await expect(page.locator('#guess-help')).toContainText('1 guess left');decoyChecked=true;await page.locator('#give-up').click();
   }else await expect(page.locator('#country-guess-form')).toHaveCount(0);
   await page.setViewportSize(viewport);
  }
  await expect(page.locator('#next')).toBeEnabled();await expect(page.locator('.reveal-tidbit')).toHaveText(q.tidbit);await overflow(page,i+1);
  const roundCap=[2,2,2,4,5][i],roundPoints=mode==='mixed'?(i<3?1:i===3?3:3):roundCap;await expect(page.locator('.points-earned')).toContainText(roundPoints+' / '+roundCap);
  if(i===2&&!q.oddRule){const ordered=[...q.rows,['',q.oddOut.country,q.oddOut.value]].sort((a,b)=>c.number(b[2])-c.number(a[2]));await expect(page.locator('.odd-order')).toContainText('Actual order');await expect(page.locator('.odd-order .row')).toHaveCount(ordered.length);for(let n=0;n<ordered.length;n++)await expect(page.locator('.odd-order .row').nth(n).locator('.country')).toContainText(ordered[n][1]);}
  if(i===4){await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);await expect(page.locator('.country-reveal-placeholder')).toHaveCount(0);}
  const expand=page.locator('#expand');if(await expand.count()){await expand.click();await overflow(page,i+1);await expand.click();}
  expect(await page.locator('.source-line a').count()).toBeGreaterThan(0);
  if((i===3||i===4||i===2&&item.key==='world-01')&&(process.env.GF60_SHOTS==='all'))await page.screenshot({path:path.join(out,`${item.key.replaceAll('/','_')}-${viewport.width}-${mode}-q${i+1}.png`),fullPage:true});
  await next(page);
 }
 const expected=mode==='mixed'?3+rankingScore([rankingIndices(qs[3])[1],rankingIndices(qs[3])[0],...rankingIndices(qs[3]).slice(2)],rankingIndices(qs[3])).points+3:15;
 await expect(page.locator('[data-final-score]')).toHaveText(String(expected));
 const saved=await page.evaluate(({game,payload})=>JSON.parse((window.GoFigureStorage||localStorage).getItem(window.GoFigureGames.storageKey(game,payload.id,payload))),{game:item.game,payload});
 const transcript=await page.evaluate(saved=>window.GoFigureSocial.transcript(saved),saved),graded=c.scorer.grade(item.game,stored,transcript);expect(graded.points).toBe(expected);
 await page.reload();await expect(page.locator('[data-final-score]')).toHaveText(String(expected));
 for(let i=0;i<5;i++){await page.locator('#review-answers').click();await page.locator(`[data-review-answer="${i}"]`).click();await expect(page.locator('#next')).toHaveText('Back to score');await overflow(page,i+1);await page.locator('#next').click();await expect(page.locator('[data-final-score]')).toHaveText(String(expected));}
 if(publication){
  // The daily scorecard puts the individual share inside Review answers.
  // Wait for the async recommendations before choosing the visible path.
  await expect(page.locator('#other-games [data-game-id], #share-all-scores').first()).toBeVisible();
  const stats=await page.evaluate(game=>({
   played:GoFigureHistory.stats(GoFigureStorage,game).played,
   streak:GoFigureHistory.streak(GoFigureStorage).current
  }),item.game);
  expect(stats).toEqual({played:1,streak:1});
  if(await page.locator('#share-all-scores').isVisible()){
   await page.getByRole('button',{name:'Review answers',exact:true}).click();
  }
 }
 await page.getByRole('button',{name:/^Share (this game|score)$/}).click();
 await expect.poll(()=>page.evaluate(()=>window.__copied||'')).toContain('https://playgofigure.com'+href);expect((await page.evaluate(()=>window.__native))?.text).toContain('Go Figure:');
 expect(errors).toEqual([]);expect(external).toEqual([]);expect(c.digest(c.candidate(item)),'candidate changed during playtest').toBe(c.digest(initial));
 return {key:item.key,game:item.game,theme:payload.theme,viewport,mode,candidateHash:c.digest(initial),runtimeHash:loaded.hash,submissionHash:loaded.submissionHash,catalogMode:'dated-public',published:true,gameDate:publicDate,releaseDate:publicDate,uiHash:report.uiHash,roundPoints:graded.roundPoints,score:expected,prefixChecked,tapChecked,decoyChecked,invalidChecked,duplicatesChecked,clarificationsChecked,reviewedRounds:5,reloaded:true,shared:true};
}
(async()=>{const browser=await chromium.launch({...(process.env.GF60_BROWSER==='chromium'?{}:{channel:process.env.GF60_BROWSER||'chrome'}),headless:true});let cursor=0;let jobs=items.flatMap(item=>viewports.map(viewport=>({item,viewport})));if(process.env.GF60_RESUME){const prior=c.read(process.env.GF60_RESUME),cache=new Map();expect(prior.catalogMode).toBe('dated-public');expect(prior.assetHashes,'resume auxiliary runtime pins').toEqual(assetHashes);report.resumedFrom={file:process.env.GF60_RESUME,sha256:c.digest(fs.readFileSync(process.env.GF60_RESUME)),harnessHash:prior.harnessHash,assetHashes:prior.assetHashes};for(const item of items)cache.set(item.key,{candidate:c.digest(c.candidate(item)),runtime:c.digest(c.prepare(item))});report.results=prior.results.filter(r=>{const h=cache.get(r.key);return h&&r.gameDate===items.find(e=>e.key===r.key).date&&r.mode===mode&&r.uiHash===report.uiHash&&r.candidateHash===h.candidate&&r.runtimeHash===h.runtime&&viewports.some(v=>v.width===r.viewport.width&&v.height===r.viewport.height)});jobs=jobs.filter(j=>!report.results.some(r=>r.key===j.item.key&&r.viewport.width===j.viewport.width));report.reusedExactPasses=report.results.length;console.log('Reused',report.results.length,'unchanged passes;',jobs.length,'new playthroughs');}
 async function worker(){while(cursor<jobs.length){const {item,viewport}=jobs[cursor++],context=await browser.newContext({viewport,reducedMotion:process.env.GF60_MOTION==='1'?'no-preference':'reduce',isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage();page.setDefaultTimeout(15000);try{report.results.push(await complete(page,item,viewport));console.log('PASS',item.key,viewport.width,mode);}catch(error){report.failures.push({candidateHash:c.digest(c.candidate(item)),uiHash:report.uiHash,key:item.key,viewport,mode,error:error.stack,body:(await page.locator('body').innerText().catch(()=>'' )).slice(-1800)});await page.screenshot({path:path.join(out,`${item.key.replaceAll('/','_')}-${viewport.width}-${mode}-failure.png`),fullPage:true}).catch(()=>{});console.error('FAIL',item.key,viewport.width,error.message);}finally{await context.close();}fs.writeFileSync(path.join(out,`browser-${mode}${process.env.GF60_LABEL?'-'+process.env.GF60_LABEL:''}.json`),JSON.stringify(report,null,2)+'\n');}}
 await Promise.all(Array.from({length:Number(process.env.GF60_WORKERS||2)},()=>worker()));await browser.close();console.log('RESULT',report.results.length,'passed',report.failures.length,'failed');if(report.failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
