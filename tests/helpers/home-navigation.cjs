/* Follow the public in-page entry on Home; game headers retain their shortcut. */
async function openLeaderboard(page){
 if(new URL(page.url()).pathname==='/')await page.locator('#home-leaderboard [data-open-board]').first().click();
 else await page.getByRole('link',{name:'Leaderboard',exact:true}).click();
}
async function openHomeSignIn(page){
 const toggle=page.locator('[data-home-account-toggle]');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await page.locator('[data-home-sign-in]').click();
}
module.exports={openLeaderboard,openHomeSignIn};
