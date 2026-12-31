const {test, expect} = require('@playwright/test');
const fs = require('node:fs');
const date = '2026-12-31';
const catalogs = fs.readFileSync(require.resolve('../../dist/answer-catalogs'), 'utf8');

for (const [sport, idleSteps, first, second] of [
  ['nfl', 0, 'Julio Jones', 'Mohamed Sanu'],
  ['nfl', 1, 'Julio Jones', 'Mohamed Sanu'],
  ['mlb', 3, 'Jorge Polanco', 'Nelson Cruz']
]) test(sport+' builds one player catalog with '+idleSteps+' idle steps before the board', async ({page}) => {
  await page.route('https://**/*', r=>r.abort());
  await page.route('**/social-config.js*', r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.route('**/answer-catalogs.js*', r=>r.fulfill({
    contentType:'application/javascript',
    body: catalogs + `
      window.expansions=0;
      const expandNames=GoFigureAnswerCatalogs.namesFor;
      GoFigureAnswerCatalogs.namesFor=(...args)=>{window.expansions++;return expandNames(...args);};
    `
  }));
  await page.clock.setFixedTime(new Date(date+'T18:00:00Z'));
  await page.addInitScript(({date,idleSteps})=>{
    localStorage.setItem('gofigure-how-to-play-seen-v1','seen');
    localStorage.setItem('gofigure-daily-four-v1:'+date,JSON.stringify({date,locked:true,games:['country','pop','nfl','mlb']}));
    window.idleQueue=[];
    window.requestIdleCallback=idleSteps ? fn=>window.idleQueue.push(fn) : undefined;
  },{date,idleSteps});
  await page.goto('/'+sport+'/');
  const count = () => page.evaluate(()=>window.expansions);
  await expect(page.locator('#start')).toBeVisible();
  expect(await count()).toBe(0);
  await page.locator('#start').click();
  for(let i=0;i<4;i++){
    await page.locator('#give-up').click();
    if(i<3)await page.locator('#next').click();
  }
  expect(await count()).toBe(0);
  await page.evaluate(n=>{for(let i=0;i<n;i++)window.idleQueue.shift()();},idleSteps);
  expect(await count()).toBe(idleSteps ? 1 : 0);
  await page.locator('#next').click();
  await page.evaluate(()=>window.idleQueue.splice(0).forEach(fn=>fn()));
  expect(await count()).toBe(1);
  const submit=async name=>{
    const input=page.getByRole('combobox');
    await input.fill(name);
    await input.press('Enter');
  };
  await submit(first);
  await expect(page.locator('.guess-status')).toContainText('1 found');
  await page.reload();
  await expect(page.locator('#guess-help')).toContainText('4 guesses left');
  expect(await count()).toBe(1);
  await submit(first);
  await expect(page.locator('#guess-help')).toContainText('4 guesses left');
  await submit(second);
  await expect(page.locator('.guess-status')).toContainText('2 found');
  await page.locator('#give-up').click();
  await page.locator('#next').click();
  await expect(page.locator('[data-final-score]')).toHaveText('2');
  await page.reload();
  await expect(page.locator('[data-final-score]')).toHaveText('2');
  expect(await count()).toBe(0);
});
