// Real UI playthroughs for local-only authored content; no accounts or analytics.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium,webkit,expect}=require('@playwright/test');
const root=path.resolve(__dirname,'..');
const limit=Number(process.env.EXTRA_LIMIT||'0');
const kind=process.env.EXTRA_GAME||'';
const viewports=process.env.EXTRA_VIEWPORTS==='both'?[{width:390,height:760},{width:1280,height:900}]:[{width:390,height:760}];
const rows=JSON.parse(fs.readFileSync(path.join(root,'dist/prepared-review/catalog.json'))).filter(r=>(!kind||kind.split(',').includes(r.game))&&(!process.env.EXTRA_IDS||process.env.EXTRA_IDS.split(',').includes(r.id))).slice(0,limit||undefined);
const report={payloadHashes:Object.fromEntries(rows.map(r=>[r.id,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'content/prepared-120-publication/games',r.game,r.id.toLowerCase()+'.json'))).digest('hex')])),engine:process.env.EXTRA_ENGINE||'chrome',viewportModes:viewports,results:[],failures:[]};
function questions(item){const g=JSON.parse(fs.readFileSync(path.join(root,'content/prepared-120-publication/games',item.game,item.id.toLowerCase()+'.json')));return item.game==='country'?[g.questions[0],g.questions[1],g.countryGames.oddOneOut,g.questions[4],g.questions[3]]:g.questions;}
async function overflow(page,round){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`horizontal overflow round${round}`).toBe(true);const rows=await page.locator('#game .row').evaluateAll(nodes=>nodes.map(n=>({width:n.getBoundingClientRect().width,scroll:n.scrollWidth,client:n.clientWidth})));expect(rows.every(r=>r.scroll<=r.client+1),`row content overflows round${round}`).toBe(true);}
async function next(page){await page.locator('#next').waitFor();await expect(page.locator('#next')).toBeEnabled();await page.locator('#next').click();}
async function complete(page,item,viewport,mode='correct'){
 const qs=questions(item),errors=[],requests=[];page.__extraErrors=errors;page.__extraRequests=requests;
 page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>errors.push('request '+r.url()+' '+r.failure()?.errorText));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4252/')&&!r.url().startsWith('data:'))requests.push(r.url())});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__extraCopied=text}}});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__extraNative=data}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})});
 await page.goto(`http://127.0.0.1:4252/prepared-review/${item.game}.html?edition=${encodeURIComponent(item.id)}`);
 await page.getByRole('button',{name:'Start puzzle',exact:true}).waitFor();
 const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<5;i++){
  await page.locator('#game .round h2').waitFor();await overflow(page,i+1);
  const q=qs[i];
  if(i<2){if(mode==='give-up')await page.locator('#give-up').click();else await page.locator('[data-choice]').filter({hasText:new RegExp('^'+q.answer.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')}).click();}
  else if(i===2){if(mode==='give-up')await page.locator('#give-up').click();else await page.locator('[data-odd-choice]').filter({has:page.locator('.odd-choice-country').filter({hasText:new RegExp('^'+q.oddOut.country.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')})}).click();}
  else if(i===3){
   if(mode==='give-up')await page.locator('#give-up').click();else{
    const correct=q.order||q.rows.map((_,j)=>j);
    for(let pos=0;pos<correct.length;pos++){
     let current=Number(await page.locator(`.sort-row[data-item="${correct[pos]}"]`).getAttribute('data-pos'));
     while(current>pos){await page.locator(`.sort-row[data-item="${correct[pos]}"] [data-step="-1"]`).click();current--;}
    }
    await page.locator('#commit').click();
   }
  }else{
   if(mode==='give-up')await page.locator('#give-up').click();else for(const row of q.rows.slice(0,5)){
    const input=page.locator('#country-guess-form input');await input.fill(row[1]);await input.press('Enter');
   }
  }
  await page.locator('#next').waitFor();await overflow(page,i+1);
  if(i===4)expect(await page.locator('.country-board>li').count(),item.id+' full board after completion').toBe(q.boardLimit||q.rows.length);
  const expand=page.locator('#expand');if(await expand.count()){await expand.click();await overflow(page,i+1);await expand.click();}
  if(i===3||i===4){const file=`${item.id}-${viewport.width}-round${i+1}-${mode}.png`;if(process.env.EXTRA_SCREENSHOTS==='all'||item.id.endsWith('1')||item.id.endsWith('5'))await page.screenshot({path:path.join(root,'outputs/prepared-120',file),fullPage:true});}
  await next(page);
 }
 await expect(page.locator('[data-final-score]')).toHaveText(mode==='give-up'?'0':'15');
 await page.locator('#review-answers').click();await page.locator('[data-review-answer="2"]').click();await expect(page.locator('#next')).toHaveText('Back to score');await page.locator('#next').click();
 await page.locator('#copy').click();await expect.poll(()=>page.evaluate(()=>window.__extraCopied||'')).toContain('playgofigure.com/'+({country:'world',pop:'pop',nfl:'nfl',mlb:'mlb'}[item.game]));
 expect(errors,item.id+' page errors').toEqual([]);expect(requests.filter(u=>/posthog|supabase|api\/friends/.test(u)),item.id+' preview sends external events').toEqual([]);
 return {id:item.id,game:item.game,viewport:viewport.width,mode,rounds:5,score:mode==='give-up'?0:15,consoleErrors:errors.length,externalRequests:requests.length};
}
(async()=>{
 const browser=process.env.EXTRA_ENGINE==='webkit'?await webkit.launch({headless:true}):await chromium.launch({channel:'chrome',headless:true});
 let cursor=0;const jobs=rows.flatMap(r=>viewports.map(viewport=>({r,viewport})));
 async function worker(){while(cursor<jobs.length){const {r,viewport}=jobs[cursor++];const context=await browser.newContext({viewport,reducedMotion:'reduce',isMobile:viewport.width<500,hasTouch:viewport.width<500});const page=await context.newPage();try{report.results.push(await complete(page,r,viewport,process.env.EXTRA_MODE||'correct'));console.log('PASS',r.id,viewport.width)}catch(error){report.failures.push({id:r.id,viewport:viewport.width,error:error.stack,pageErrors:page.__extraErrors,body:(await page.locator('body').innerText().catch(()=>'' )).slice(-1600)});await page.screenshot({path:path.join(root,'outputs/prepared-120',r.id+'-'+viewport.width+'-failure.png'),fullPage:true}).catch(()=>{});console.error('FAIL',r.id,viewport.width,error.message)}finally{await context.close()}}}
 await Promise.all([worker(),worker()]);await browser.close();fs.writeFileSync(path.join(root,'content/prepared-120-publication/browser-'+report.engine+(kind?'-'+kind.replaceAll(',','-'):'')+(process.env.EXTRA_MODE?'-'+process.env.EXTRA_MODE:'')+(process.env.EXTRA_LABEL?'-'+process.env.EXTRA_LABEL:'')+'.json'),JSON.stringify(report,null,2)+'\n');console.log('RESULT',report.results.length,'passed,',report.failures.length,'failed');if(report.failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
