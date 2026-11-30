const {test,expect}=require('@playwright/test');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../../dist');
const themes=JSON.parse(fs.readFileSync(path.join(root,'theme-content/manifest.json'))).themes;
async function openBoard(page,theme='school-days') {
  await page.goto(`/assist-review/?theme=${theme}`);
  const got=page.getByRole('button',{name:'Got it',exact:true});
  await expect(got).toBeVisible();await got.click();
  await page.getByRole('button',{name:'Jump to round 5',exact:true}).click();
  await expect(page.getByText('Round 5 of 5',{exact:true})).toBeVisible();
}
async function guess(page,name){await page.getByRole('combobox',{name:'Guess a country',exact:true}).fill(name);await page.locator('[data-country-suggestion]').first().click();await page.getByRole('button',{name:'Guess',exact:true}).click();}
for(const t of themes) test(`${t.title}: all three hints, scoring, and reload`,async({page},info)=>{
  await page.setViewportSize({width:375,height:720});await page.emulateMedia({reducedMotion:'reduce'});
  const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content',t.file))).questions[3];
  await openBoard(page,t.themeId);
  await page.locator('.board-assists > summary').click();
  for(const type of ['shortlist','continents','reveal']) {
    if (await page.locator('.board-assists').getAttribute('open') === null) await page.locator('.board-assists > summary').click();
    await page.locator(`[data-board-assist="${type}"]`).click();
  }
  await expect(page.locator('.is-hint-reveal')).toHaveCount(1);
  await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit-1);
  expect(await page.locator('[data-shortlist-code]').count()).toBeGreaterThanOrEqual(15);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const before=await page.locator('[data-shortlist-code]').evaluateAll(nodes=>nodes.map(n=>n.dataset.shortlistCode));
  await page.reload();
  const after=await page.locator('[data-shortlist-code]').evaluateAll(nodes=>nodes.map(n=>n.dataset.shortlistCode));
  expect(after).toEqual(before);
  await expect(page.locator('#guess-help')).toContainText('3 hint points');
  // The revealed country cannot consume a guess or earn points.
  await guess(page,board.rows[0][1]);
  await expect(page.getByRole('status')).toContainText('No guess used');
  await expect(page.locator('#guess-help')).toContainText('5 guesses left');
  // Selecting a shortlist option fills the input but does not submit it.
  const row=board.rows[1];
  await page.locator('.board-assists > summary').click();
  await page.locator('[data-shortlist-code]').filter({hasText:row[1]}).first().click();
  await expect(page.locator('#guess-help')).toContainText('5 guesses left');
  await page.getByRole('button',{name:'Guess',exact:true}).click();
  for(const row of board.rows.slice(2,6))await guess(page,row[1]);
  await expect(page.locator('.points-earned')).toContainText('2 / 5');
  await expect(page.locator('.reveal')).toContainText('You found 5');
  await expect(page.locator('.reveal')).toContainText('3 hint points deducted');
  await expect(page.locator('.country-answer.is-hit')).toHaveCount(5);
  await expect(page.locator('.hint-reveal-note')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('assisted-result.png'),fullPage:true});
  await page.getByRole('button',{name:'See score',exact:true}).click();
  await expect(page.getByRole('heading',{name:'2 / 15',exact:true})).toBeVisible();
  await page.reload();await expect(page.getByRole('heading',{name:'2 / 15',exact:true})).toBeVisible();
});
test('unassisted play keeps five points and prototype progress cannot overwrite the original',async({page})=>{
  const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content/school-days.json'))).questions[3];
  await page.goto('/theme-review/?theme=school-days');await page.getByRole('button',{name:'Got it',exact:true}).click();await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
  await expect(page.locator('.board-assists')).toHaveCount(0);
  const original=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('go-figure-country-'))));
  await page.goto('/assist-review/?theme=school-days');await page.getByRole('button',{name:'Jump to round 5',exact:true}).click();
  for(const row of board.rows.slice(0,5))await guess(page,row[1]);
  await expect(page.locator('.points-earned')).toContainText('5 / 5');
  expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('go-figure-country-'))))).toEqual(original);
  await page.goto('/theme-review/?theme=school-days');
  await expect(page.getByText('Round 5 of 5',{exact:true})).toBeVisible();
  await expect(page.locator('.board-assists')).toHaveCount(0);
  await expect(page.locator('#guess-help')).toContainText('5 guesses left');
});
test('free miss ranks include countries beyond the displayed top ten and can be switched off',async({page})=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'assist-content/school-days.json')));
  const outsider=Object.entries(data.countries).find(([code,c])=>c.rank>20);
  await openBoard(page);
  await guess(page,outsider[1].name);
  await expect(page.getByRole('status')).toContainText(`#${outsider[1].rank}`);
  await page.locator('.board-assists > summary').click();await page.locator('#assist-rank-feedback').uncheck();
  const other=Object.entries(data.countries).find(([code,c])=>c.rank>30&&code!==outsider[0]);
  await guess(page,other[1].name);
  await expect(page.getByRole('status')).toHaveText('Not on the board.');
  await expect(page.locator('#guess-help')).toContainText('3 guesses left');
});

test('give-up floors paid-hint scores at zero and prices cannot be charged twice',async({page})=>{
  await openBoard(page);
  for (const type of ['shortlist','continents','reveal']) {
    if (await page.locator('.board-assists').getAttribute('open')===null)await page.locator('.board-assists > summary').click();
    await page.locator(`[data-board-assist="${type}"]`).click();
  }
  await page.locator('.board-assists > summary').click();
  await expect(page.locator('[data-board-assist="shortlist"]')).toBeDisabled();
  await page.getByRole('button',{name:'Give up',exact:true}).click();
  await expect(page.locator('.points-earned')).toContainText('0 / 5');
  await expect(page.locator('.reveal')).toContainText('3 hint points deducted');
});

test('desktop shortlist remains readable and a single hint deducts exactly one point',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content/school-days.json'))).questions[3];
  await openBoard(page);
  await page.locator('.board-assists summary').click();
  await page.locator('[data-board-assist="shortlist"]').click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  for(const row of board.rows.slice(0,5))await guess(page,row[1]);
  await expect(page.locator('.points-earned')).toContainText('4 / 5');
  await expect(page.locator('.reveal')).toContainText('1 hint point deducted');
});
