const {test,expect}=require('@playwright/test');
const country=require('../../dist/content/themes/connected-world.json');
async function setDay(page,instant){await page.addInitScript(instant=>{const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[instant]));}static now(){return new RealDate(instant).getTime();}};},instant);}
test('public country homepage serves the approved theme with shared banner and board context',async({page})=>{
  await setDay(page,'2026-12-01T20:00:00Z');
  await page.setViewportSize({width:375,height:720});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/country/');
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await expect(page.locator('.daily-theme h2')).toHaveText('Connected World');
  await expect(page.locator('.daily-theme')).toHaveCSS('background-color','rgb(255, 211, 75)');
  await expect(page.locator('.atlas-route')).toBeVisible();
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
  const board=country.questions[3];
  await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit);
  const input=page.getByRole('combobox',{name:'Guess a country',exact:true});
  await input.fill('Denmar');await input.press('Enter');
  await expect(page.locator('.guess-status')).toContainText('Denmark is #1');
  await input.fill('United States');await page.getByRole('option',{name:'United States',exact:true}).click();
  await expect(page.locator('.guess-status')).toContainText(`United States is #${board.assistData.countries.US.rank}`);
  await page.getByRole('button',{name:'Give up',exact:true}).click();
  await page.getByRole('button',{name:'See score',exact:true}).click();
  await expect(page.getByRole('heading',{name:'1 / 15',exact:true})).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
test('public NFL homepage uses the approved mixed order and expanded player catalog',async({page})=>{
  await setDay(page,'2026-12-02T20:00:00Z');
  await page.goto('/nfl/');
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await expect(page.locator('.daily-theme h2')).toHaveText('Eagles');
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
  await page.getByRole('combobox',{name:'Guess a player',exact:true}).fill('DeVonta Sm');
  await expect(page.getByRole('option',{name:/DeVonta Smith/})).toBeVisible();
  await page.getByRole('option',{name:/DeVonta Smith/}).click();
  await expect(page.locator('#guess-help')).toContainText('4 guesses left');
  await expect(page).toHaveURL(/\/nfl\/$/);
});
