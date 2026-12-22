const {test,expect}=require('@playwright/test');
const {release}=require('../../lib/social/catalog');
const instant='2026-12-22T20:00:00Z';
for(const width of [390,1280])for(const game of ['pop','nature'])test(`${game}: expanded picker, submission and reveal at ${width}px`,async({page})=>{
  const payload=release(game,'2026-12-22').payload,q=payload.questions[4],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:width===390?740:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/posthog\.com/,r=>r.abort());
  await page.addInitScript(({instant})=>{
    const Real=Date;window.Date=class extends Real{constructor(...args){super(...(args.length?args:[instant]));}static now(){return new Real(instant).getTime();}};
    localStorage.setItem('gofigure-daily-four-v1:2026-12-22',JSON.stringify({date:'2026-12-22',games:['pop','nature','nfl','mlb'],locked:true}));
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.__share=text}});
  },{instant});
  await page.goto('/'+game+'/');
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<4;i++){
    await page.getByRole('button',{name:'Give up',exact:true}).click();
    await page.getByRole('button',{name:'Next round',exact:true}).click();
  }
  const input=page.getByRole('combobox',{name:'Guess an answer'});
  await expect(input).toBeVisible();
  const guessHelp=page.locator('#guess-help'),status=page.locator('.guess-status');
  await input.fill('zzzzzz');await input.press('Enter');
  await expect(guessHelp).toContainText('5 guesses left');
  await expect(status).toContainText('No guess used');
  await input.fill(game==='pop'?'Jmaes Bond':'Snow leoprad');await input.press('Enter');
  await expect(guessHelp).toContainText('5 guesses left');
  await expect(page.getByRole('option',{name:game==='pop'?'James Bond':'Snow leopard',exact:true})).toBeVisible();
  if(game==='nature'){
    await input.fill('panther');await input.press('Enter');
    await expect(status).toContainText('Be more specific');
    await expect(guessHelp).toContainText('5 guesses left');
  }
  const miss=game==='pop'?'Auric Goldfinger':'Ocelot';
  await input.fill(game==='pop'?'Gold':'Ocel');
  await page.getByRole('option',{name:miss,exact:true}).click();
  await expect(status).toContainText('Not on the board');
  await expect(guessHelp).toContainText('4 guesses left');
  // A unique partial name submits on Enter; a clicked suggestion submits once.
  const prefix=game==='pop'?'James Bon':'Snow leop';
  const first=game==='pop'?'James Bond':'Snow leopard';
  await input.fill(prefix);await input.press('Enter');
  await expect(status).toContainText(first);
  await expect(status).toContainText('1 found');
  await expect(guessHelp).toContainText('3 guesses left');
  await input.fill(first);await input.press('Enter');
  await expect(status).toContainText('already tried');
  await expect(guessHelp).toContainText('3 guesses left');
  const others=q.rows.filter(r=>r[1]!==first).slice(0,3);
  for(let i=0;i<others.length;i++){
    await input.fill(others[i][1]);
    if(i===0){await input.press('ArrowDown');await input.press('Enter');}
    else await page.getByRole('option',{name:others[i][1],exact:true}).click();
  }
  await expect(page.locator('.points-earned')).toContainText('4 / 5');
  await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);
  await page.getByRole('button',{name:'See score',exact:true}).click();
  await expect(page.getByRole('heading',{name:'4 / 15',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Share score',exact:true}).click();
  expect(await page.evaluate(()=>window.__share)).toContain('/'+game);
  await page.reload();
  await expect(page.getByRole('heading',{name:'4 / 15',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Review answers',exact:true}).click();
  await page.locator('[data-review-answer="4"]').click();
  await expect(page.locator('.country-board>li')).toHaveCount(q.boardLimit);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  expect(errors).toEqual([]);
});
