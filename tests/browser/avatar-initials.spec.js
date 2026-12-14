const {test,expect}=require('@playwright/test');
const path=require('node:path');
const dist=path.resolve(__dirname,'../../dist');

for(const width of [320,390,1280])for(const family of ['Avenir Next','Arial']){
 test(`avatar capitals are visually centered at ${width}px in ${family}`,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.setContent('<body class="game-hub"><main></main></body>');
  for(const file of ['game-menu.css','friends/friends.css','achievements.css','avatars.css'])await page.addStyleTag({path:path.join(dist,file)});
  await page.addScriptTag({path:path.join(dist,'avatars.js')});
  await page.evaluate(family=>{
   const a=(name,extra='')=>GoFigureAvatars.render(null,name,extra);
   document.querySelector('main').innerHTML=
    '<div class="friends-shell"><section class="friends-panel"><div class="profile-identity has-avatar"><button class="avatar-edit-button">'+a('Connor Willmott','avatar-profile')+'</button></div></section></div>'+
    '<div class="avatar-account-control">'+a('Alex')+'</div>'+
    '<div class="avatar-editor"><div class="avatar-current">'+a('Maya Jones')+'</div><div class="avatar-grid"><button>'+a('Jordan Taylor')+'</button></div></div>'+
    '<div class="leaderboard-player">'+a('@numbers_guy')+'</div>';
   document.querySelectorAll('.gf-avatar').forEach(n=>n.style.fontFamily='"'+family+'",Arial,sans-serif');
  },family);
  const centers=await page.locator('.avatar-lettering text').evaluateAll(nodes=>nodes.map(text=>{
   const style=getComputedStyle(text),ctx=document.createElement('canvas').getContext('2d');ctx.font=style.font;
   const m=ctx.measureText(text.textContent),x=text.x.baseVal[0].value+(m.actualBoundingBoxRight-m.actualBoundingBoxLeft-m.width)/2,
    y=text.y.baseVal[0].value+text.dy.baseVal[0].value-(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,
    ink=new DOMPoint(x,y).matrixTransform(text.getScreenCTM()),circle=text.closest('.gf-avatar').getBoundingClientRect();
   return {name:text.textContent,dx:ink.x-circle.x-circle.width/2,dy:ink.y-circle.y-circle.height/2,tracking:style.letterSpacing};
  }));
  expect(centers).toHaveLength(5);
  for(const c of centers){expect(Math.abs(c.dx),c.name+' horizontal').toBeLessThan(1.1);expect(Math.abs(c.dy),c.name+' vertical').toBeLessThan(1.1);expect(c.tracking).toBe('normal');}
  await expect(page.locator('.gf-avatar').first()).toHaveAttribute('aria-hidden','true');
 });
}
