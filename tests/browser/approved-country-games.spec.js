const {test,expect}=require('@playwright/test');
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..');
const approval=require('../../content/daily-lineups.json');
const plans=Object.entries(approval.countryDateOverrides).map(([date,item])=>({date,file:item.payload,theme:require(path.join(root,item.payload)).theme}));
for(const width of [390,1280])for(const plan of plans)test(`${plan.date} ${plan.theme}: complete and review at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 const payload=JSON.parse(fs.readFileSync(path.join(root,plan.file)));
 await page.addInitScript(instant=>{const day=instant.slice(0,10);if(day>='2026-12-14')localStorage.setItem('gofigure-daily-four-v1:'+day,JSON.stringify({date:day,games:['country','pop','nfl','mlb'],locked:true,legacy:false}));const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[instant]));}static now(){return new RealDate(instant).getTime();}};},plan.date+'T20:00:00Z');
 await page.route('**/analytics.js',route=>route.abort());
 await page.goto('/world/');
 await page.getByRole('button',{name:'Got it',exact:true}).click();
 await expect(page.locator('.daily-theme,.football-theme')).toContainText(plan.theme);
 await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<2;i++){
  await expect(page.locator('[data-choice]')).toHaveCount(4);
  await expect(page.locator('ol.board').first().locator(':scope > li.row')).toHaveCount(5);
  await page.getByRole('button',{name:payload.questions[i].answer,exact:true}).click();
  await expect(page.locator('.outcome')).toHaveText('Correct');
  await page.getByRole('button',{name:'Next round',exact:true}).click();
 }
 const decoy=payload.countryGames.oddOneOut.oddOut.country;
 await page.locator('[data-odd-choice]').filter({hasText:decoy}).click();
 await expect(page.locator('.outcome')).toHaveText('Correct');
 await page.getByRole('button',{name:'Next round',exact:true}).click();
 for(let pos=0;pos<4;pos++){
  let current=await page.locator('.sort-row').evaluateAll((rows,target)=>rows.map(r=>Number(r.dataset.item)).indexOf(target),pos);
  while(current>pos){await page.locator(`.sort-row[data-pos="${current}"] [data-step="-1"]`).click();current--;}
 }
 await page.getByRole('button',{name:'Submit ranking',exact:true}).click();
 await expect(page.locator('.points-earned')).toContainText('4 / 4');
 await page.getByRole('button',{name:'Next round',exact:true}).click();
 const board=payload.questions[3];
 await expect(page.locator('.country-board > li')).toHaveCount(board.boardLimit);
 if(board.sourceScope==='the European Union')await expect(page.locator('.question-context h3')).toContainText('in the European Union');
 if(board.sourceScope==='Islands')await expect(page.locator('.question-context h3')).toContainText('island countries');
 await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit);
 for(const [flag,name] of board.rows.slice(0,5)){
  await page.getByRole('combobox',{name:'Guess a country',exact:true}).fill(name);
  const options=page.locator('[data-country-suggestion]');await expect(options.first()).toBeVisible();
  let found=false;
  for(const option of await options.all())if(await option.locator('span').innerText()===flag){await option.click();found=true;break;}
  expect(found).toBe(true);
 }
 await expect(page.locator('.points-earned')).toContainText('5 / 5');
 await expect(page.locator('.country-board .country-slot')).toHaveCount(0);
 await expect(page.locator('body')).not.toContainText(/hectare|ton-km|passenger-km|biomass/i);
 await page.getByRole('button',{name:'See score',exact:true}).click();
 await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Review answers',exact:true}).click();await page.locator('[data-review-answer="0"]').click();
 await expect(page.locator('.reveal')).toBeVisible();
 await page.getByRole('button',{name:'Back to score',exact:true}).click();
 await page.reload();await expect(page.getByRole('heading',{name:'15 / 15',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
});

