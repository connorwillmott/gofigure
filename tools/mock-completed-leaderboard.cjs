/* Actual shared screens with browser-isolated sample scores. No live account. */
const fs=require('node:fs'),path=require('node:path'),{chromium,expect}=require('@playwright/test');
const {fixture}=require('../tests/helpers/completed-standing.cjs');
const out=path.resolve(__dirname,'../outputs/completed-leaderboard-preview');fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});for(const width of [390,1280]){
 const context=await browser.newContext({viewport:{width,height:780},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500}),page=await context.newPage();await fixture(page,{width});
 await page.goto('http://127.0.0.1:4295/nfl/');await expect(page.locator('[data-standing-rank]')).toHaveText('#5 on Global today');await page.screenshot({path:path.join(out,'01-finished-'+width+'.png')});
 await page.locator('[data-standing-open]').click();await expect(page.locator('.leaderboard-expanded .mine')).toBeInViewport();await page.screenshot({path:path.join(out,'02-leaderboard-'+width+'.png')});
 await page.goto('http://127.0.0.1:4295/');await expect(page.locator('[data-standing-rank]')).toHaveText('#5 on Global today');await page.screenshot({path:path.join(out,'03-home-'+width+'.png'),fullPage:true});await context.close();console.log('Captured',width);
}await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
