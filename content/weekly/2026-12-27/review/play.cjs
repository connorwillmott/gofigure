// Each preview uses a separate temporary browser profile. No account, score or analytics requests.
const {server}=require('../../../curated-2026-12-20-publication/server.cjs');
const {chromium}=require('@playwright/test');
const entries=require('../release.json').entries;
const pick=entries.find(a=>a.release.edition===process.argv[2]);
if(!pick)throw Error('Choose '+entries.map(a=>a.release.edition).join(' or '));
server.listen(0,'127.0.0.1',async()=>{
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'chrome',headless:false});
 browser.on('disconnected',()=>server.close());
 const page=await browser.newPage({viewport:{width:390,height:790},isMobile:true,hasTouch:true});
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await page.clock.setFixedTime(new Date(pick.release.date+'T20:00:00Z'));
 await page.goto(origin+'/?choose='+pick.game);
 await page.locator('[data-pick],.game-tile:not(.is-loading)').first().waitFor();
 const ids=await page.locator('[data-pick]').evaluateAll(nodes=>nodes.map(n=>n.dataset.pick));
 if(ids.length){
 for(const id of [pick.game,...ids.filter(x=>x!==pick.game)].slice(0,4))await page.locator('[data-pick="'+id+'"]').click();
 await page.locator('#lock-four').click();
 await page.locator('.four-picker').waitFor({state:'detached'});
 }
 await page.goto(origin+'/'+pick.game+'/');
 await page.locator('#start').waitFor();
 page.once('close',()=>browser.close());
});
