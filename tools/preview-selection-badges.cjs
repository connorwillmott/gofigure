/* Local artwork review only. Does not write to dist or contact any service. */
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const awards=require('../dist/achievements.js');
const out=path.resolve(__dirname,'../outputs/selection-badges');fs.mkdirSync(out,{recursive:true});
const branch=awards.evaluate({gamesTried:2}).find(a=>a.id==='branching-out');
const items=[{item:branch,label:'2 categories'},{item:awards.lookup('branching-out-level-4'),label:'4 categories'},{item:awards.lookup('branching-out-level-6'),label:'6 categories'},{item:awards.lookup('extra-credit'),label:'For fun'},{item:awards.lookup('i-was-done'),label:'Hidden'}];
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage({viewport:{width:1240,height:490},deviceScaleFactor:2});
 await page.setContent(`<html><head><style>:root{--ink:#2339bd;--paper:#fff8e7;--accent:#ffd34b}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:500 16px/1.45 'Avenir Next','Helvetica Neue',Arial,sans-serif}.sheet{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:24px;max-width:1240px;padding:58px 28px 45px}.badge{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}.achievement-stamp{width:130px;height:143px;margin-bottom:24px}.name{font-size:21px;line-height:1.2;font-weight:800;margin:0}.label{font-size:14px;margin:8px 0 14px;font-weight:700}.description{font-size:15px;max-width:21ch;margin:0}.badge:nth-child(4){border-left:1px solid #2339bd44;padding-left:20px}.badge:nth-child(5){border-left:1px solid #2339bd44;padding-left:20px}</style></head><body><main class="sheet">${items.map(({item,label})=>`<article class="badge">${awards.badge(item,true)}<h2 class="name">${item.familyId?'Branching Out':item.name}</h2><p class="label">${label}</p><p class="description">${item.description}</p></article>`).join('')}</main></body></html>`);
 await page.screenshot({path:path.join(out,'achievement-badges.png'),fullPage:true});
 fs.writeFileSync(path.join(out,'achievement-badges.html'),await page.content());
 await browser.close();console.log(path.join(out,'achievement-badges.png'));
})().catch(e=>{console.error(e);process.exitCode=1});
