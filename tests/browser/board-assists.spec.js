const {test,expect}=require('@playwright/test');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../../dist');
const themes=JSON.parse(fs.readFileSync(path.join(root,'theme-content/manifest.json'))).themes;
const codeForRow=row=>[...row[0]].map(c=>String.fromCharCode(c.codePointAt(0)-127397)).join('');
async function openBoard(page,theme='school-days') {
  await page.goto(`/assist-review/?theme=${theme}`);
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await page.getByRole('button',{name:'Jump to round 5',exact:true}).click();
  await expect(page.getByText('Round 5 of 5',{exact:true})).toBeVisible();
}
async function guess(page,name){await page.getByRole('combobox',{name:'Guess a country',exact:true}).fill(name);await page.locator('[data-country-suggestion]').first().click();await page.getByRole('button',{name:'Guess',exact:true}).click();}
for(const t of themes) test(`${t.title}: shortlist works for all five guesses and continents are default`,async({page},info)=>{
  await page.setViewportSize({width:375,height:720});await page.emulateMedia({reducedMotion:'reduce'});
  const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content',t.file))).questions[3];
  await openBoard(page,t.themeId);
  await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit);
  await expect(page.locator('.country-slot')).toHaveCount(board.boardLimit);
  await expect(page.locator('[data-board-assist="continents"], [data-board-assist="reveal"]')).toHaveCount(0);
  const description=await page.locator('.continent-clue').first().boundingBox();
  const name=await page.locator('.country-board .country').first().boundingBox();
  expect(description.x).toBeGreaterThan(name.x);
  expect(await page.locator('.continent-clue').first().evaluate(el=>getComputedStyle(el).color)).toBe('rgb(104, 107, 105)');
  await page.screenshot({path:info.outputPath('default-continents.png'),fullPage:true});
  await page.locator('.board-assists > summary').click();
  await page.locator('[data-board-assist="shortlist"]').click();
  const select=page.getByRole('combobox',{name:'Choose from country shortlist',exact:true});
  await expect(select).toBeVisible();
  const order=await select.locator('[data-shortlist-code]').evaluateAll(nodes=>nodes.map(n=>n.value));
  expect(order.length).toBeGreaterThanOrEqual(15);
  for (let i=0;i<5;i++) {
    await expect(select).toBeVisible();
    await select.selectOption(codeForRow(board.rows[i]));
    await expect(page.locator('#guess-help')).toContainText(`${5-i} ${i===4 ? "guess" : "guesses"} left`);
    await page.getByRole('button',{name:'Guess',exact:true}).click();
    if(i<4) {
      await expect(select).toBeVisible();
      await expect(select).toHaveValue('');
      await expect(select.locator('[data-shortlist-code]:disabled')).toHaveCount(i+1);
      await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit-i-1);
      await expect(page.locator('#guess-help')).toContainText('1 hint point');
    }
    if(i===1) {
      await page.reload();
      await expect(select).toBeVisible();
      expect(await select.locator('[data-shortlist-code]').evaluateAll(nodes=>nodes.map(n=>n.value))).toEqual(order);
      await expect(select.locator('[data-shortlist-code]:disabled')).toHaveCount(2);
    }
  }
  await expect(page.locator('.points-earned')).toContainText('4 / 5');
  await expect(page.locator('.reveal')).toContainText('You found 5');
  await expect(page.locator('.reveal')).toContainText('1 hint point deducted');
  await expect(page.locator('.country-answer.is-hit')).toHaveCount(5);
  await expect(page.locator('.hint-reveal-note')).toHaveCount(0);
  await page.getByRole('button',{name:'See score',exact:true}).click();
  await expect(page.getByRole('heading',{name:'4 / 15',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('free continents retain five-point scoring and prototype progress cannot overwrite the original',async({page})=>{
  const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content/school-days.json'))).questions[3];
  await page.goto('/theme-review/?theme=school-days');await page.getByRole('button',{name:'Got it',exact:true}).click();await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
  await expect(page.locator('.board-assists, .continent-clue')).toHaveCount(0);
  const original=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('go-figure-country-'))));
  await page.goto('/assist-review/?theme=school-days');await page.getByRole('button',{name:'Jump to round 5',exact:true}).click();
  for(const row of board.rows.slice(0,5))await guess(page,row[1]);
  await expect(page.locator('.points-earned')).toContainText('5 / 5');
  expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('go-figure-country-'))))).toEqual(original);
});
test('rank feedback stays free and give-up floors the shortlist deduction at zero',async({page})=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'assist-content/school-days.json')));
  await openBoard(page);
  const outsider=Object.entries(data.countries).find(([code,c])=>c.rank>20);
  await guess(page,outsider[1].name);
  await expect(page.getByRole('status')).toContainText(`#${outsider[1].rank}`);
  await page.locator('.board-assists > summary').click();
  await page.locator('[data-board-assist="shortlist"]').click();
  await page.locator('.board-assists > summary').click();
  await expect(page.locator('[data-board-assist="shortlist"]')).toBeDisabled();
  await page.getByRole('button',{name:'Give up',exact:true}).click();
  await expect(page.locator('.points-earned')).toContainText('0 / 5');
  await expect(page.locator('.reveal')).toContainText('1 hint point deducted');
});
test('desktop shortlist remains visible after multiple selections',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await openBoard(page);
  await page.locator('.board-assists summary').click();await page.locator('[data-board-assist="shortlist"]').click();
  const select=page.locator('#board-shortlist');
  for(const code of ['IN','CN']) {
    await select.selectOption(code);await page.getByRole('button',{name:'Guess',exact:true}).click();await expect(select).toBeVisible();
  }
  await expect(page.locator('#guess-help')).toContainText('1 hint point');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
