const {test,expect}=require('@playwright/test');
const {release}=require('../../lib/social/catalog');

test.use({hasTouch:true,isMobile:true,viewport:{width:320,height:667}});
for(const reverse of [false,true])test('Light shows the temperature prompt and scores the '+(reverse?'reverse':'published')+' order',async({page})=>{
 const p=release('nature','2026-12-26').payload;
 expect(p.id).toBe('CURATED-NATURE-010');
 await page.clock.setFixedTime(new Date('2026-12-26T20:00:00Z'));
 await page.addInitScript(()=>localStorage.setItem('gofigure-daily-four-v1:2026-12-26',JSON.stringify({date:'2026-12-26',games:['nature','history','nfl','mlb'],locked:true})));
 await page.route('**/social-config.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.GoFigureSocialConfig={enabled:false};'}));
 await page.route(/posthog\.com/,r=>r.abort());
 await page.goto('/nature/');
 const tap=name=>page.getByRole('button',{name,exact:true}).tap();
 await tap('Got it');await tap('Start puzzle');
 for(let i=0;i<3;i++){await tap('Give up');await tap('Next round');}
 const heading=page.locator('.round h2');
 await expect(heading).toHaveText('Rank these glow colours by the temperature of the object giving off the light, lowest temperature first.');
 expect(await heading.evaluate(h=>h.scrollHeight<=h.clientHeight+1&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const order=[...p.questions[3].order];
 if(reverse)order.reverse();
 for(const [position,item] of order.entries()){
  const row=page.locator('.sort-row[data-item="'+item+'"]');
  const current=Number(await row.getAttribute('data-pos'));
  for(let i=current;i>position;i--)await row.locator('button[data-step="-1"]').tap();
 }
 await tap('Submit ranking');
 const expected=reverse?0:4;
 await expect(page.locator('.points-earned .sr-only')).toHaveText(expected+' of 4 points earned');
 const {grade}=require('../../lib/social/scorer');
 const rounds=[{attempts:[],gaveUp:true},{attempts:[],gaveUp:true},{attempts:[],gaveUp:true},
  {order,gaveUp:false},{guesses:[],gaveUp:true}];
 expect(grade('nature',p,{version:2,rounds}).roundPoints[3]).toBe(expected);
 await tap('Next round');
 const input=page.getByRole('combobox');
 await input.fill('sound');
 await expect(page.getByRole('option').first()).toBeVisible();
});
