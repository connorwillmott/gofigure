const {test,expect}=require('@playwright/test');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../../dist');
const themes=JSON.parse(fs.readFileSync(path.join(root,'theme-content/manifest.json'))).themes;
async function openBoard(page,theme='school-days') {
  await page.goto(`/assist-review/?theme=${theme}`);
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await page.getByRole('button',{name:'Jump to round 5',exact:true}).click();
  await expect(page.getByText('Round 5 of 5',{exact:true})).toBeVisible();
}
async function guess(page,name){await page.getByRole('combobox',{name:'Guess a country',exact:true}).fill(name);await page.locator('[data-country-suggestion]').first().click();await page.getByRole('button',{name:'Guess',exact:true}).click();}
for(const t of themes) test(`${t.title}: continents only, full scoring and no shortlist`,async({page},info)=>{
  await page.setViewportSize({width:375,height:720});await page.emulateMedia({reducedMotion:'reduce'});
  const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content',t.file))).questions[3];
  await openBoard(page,t.themeId);
  await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit);
  await expect(page.locator('.country-slot')).toHaveCount(board.boardLimit);
  await expect(page.locator('.board-assists,#board-shortlist,[data-board-assist]')).toHaveCount(0);
  expect(await page.locator('.continent-clue').first().evaluate(el=>getComputedStyle(el).color)).toBe('rgb(104, 107, 105)');
  await page.screenshot({path:info.outputPath('continents-only.png'),fullPage:true});
  for(let i=0;i<5;i++) {
    await guess(page,board.rows[i][1]);
    if(i<4) {
      await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit-i-1);
      await expect(page.locator('#guess-help')).not.toContainText('deducted');
    }
    if(i===1) {
      await page.reload();await expect(page.locator('.country-answer.is-hit')).toHaveCount(2);
      await expect(page.locator('.board-assists,#board-shortlist,[data-board-assist]')).toHaveCount(0);
    }
  }
  await expect(page.locator('.points-earned')).toContainText('5 / 5');
  await expect(page.locator('.reveal')).toContainText('You found 5');
  await expect(page.locator('.reveal')).not.toContainText('deducted');
  await page.getByRole('button',{name:'See score',exact:true}).click();
  await expect(page.getByRole('heading',{name:'5 / 15',exact:true})).toBeVisible();
});
test('miss feedback remains free and can be switched off in review controls',async({page})=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'assist-content/school-days.json')));
  await openBoard(page);
  const outsider=Object.entries(data.countries).find(([code,c])=>c.rank>20);
  await guess(page,outsider[1].name);await expect(page.getByRole('status')).toContainText(`#${outsider[1].rank}`);
  await page.locator('#prototype-rank-feedback').uncheck();
  const other=Object.entries(data.countries).find(([code,c])=>c.rank>30&&code!==outsider[0]);
  await guess(page,other[1].name);await expect(page.getByRole('status')).toHaveText('Not on the board.');
  await page.getByRole('button',{name:'Give up',exact:true}).click();await expect(page.locator('.points-earned')).toContainText('0 / 5');
});
