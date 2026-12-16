const {test,expect}=require('@playwright/test'),{fixture}=require('../helpers/completed-standing.cjs');
test('home and scorecard tomorrow previews both omit Pop Culture subtitles',async({page})=>{
 await fixture(page);await page.goto('/');const home=page.locator('#home-tomorrow');await expect(home).toBeVisible();await home.locator('summary').click();const row=home.locator('dl>div').filter({has:page.locator('dt',{hasText:'Pop Culture'})});await expect(row.locator('dd')).toHaveText('Grammy Night');
 await page.goto('/nfl/');const finish=page.locator('.day-finish-share .finish-tomorrow');await expect(finish).toBeVisible();await finish.locator('summary').click();await expect(finish.locator('dl>div').filter({has:page.locator('dt',{hasText:'Pop Culture'})}).locator('dd')).toHaveText('Grammy Night');
});
