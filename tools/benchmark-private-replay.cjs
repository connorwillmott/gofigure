// From the candidate checkout run node tools/benchmark-private-replay.cjs /path/to/base.
// All requests are intercepted. No remote service or real account is used.
const {chromium} = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
if (!process.argv[2]) throw Error('Pass the baseline checkout path');
const base = path.resolve(process.argv[2]);
const origin = 'http://localhost', uid = '10000000-0000-4000-8000-000000000001', date = '2026-12-23';

async function run(browser, root, {count, rate=1, lag=50, mode='private'}) {
  const page = await browser.newPage({serviceWorkers:'block'});
  const errors = [], calls = {};
  let attempts = 0;
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(t=>{
    window.Date = class extends Date {
      constructor(...args) { super(...(args.length ? args : [t])); }
      static now() { return t; }
    };
  }, Date.parse(date+'T20:00:00Z'));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), file = url.pathname;
    if (url.origin !== origin) return route.abort();
    if (file === '/blank') return route.fulfill({contentType:'text/html', body:'<!doctype html>'});
    if (file === '/social-config.js') return route.fulfill({contentType:'text/javascript',
      body:"window.GoFigureSocialConfig={enabled:true,url:'http://localhost/fake',publishableKey:'fixture'}"});
    if (file.startsWith('/analytics')) return route.fulfill({contentType:'text/javascript',body:''});
    if (file === '/api/social') {
      const action = url.searchParams.get('action');
      calls[action] = (calls[action] || 0)+1;
      if (action === 'results') {
        attempts++;
        if (mode === 'drop' && attempts === 3) return route.abort('connectionreset');
      }
      await new Promise(resolve => setTimeout(resolve,lag));
      const status = mode === 'today' ? 'accepted' : mode === 'mixed' && attempts%7 === 0 ? 'existing' : 'private';
      const responses = {
        results:{status, points:10}, history:[], imports:[], blocks:[],
        'daily-selection':{date, games:['country','pop','nfl','mlb'], locked:true},
        profile:{id:uid, name:'Fixture', needsName:false}
      };
      return route.fulfill({json:responses[action] || {rows:[]}});
    }
    if (file.startsWith('/fake')) return route.fulfill({json:{id:uid}});
    if (file.endsWith('.json')) await new Promise(resolve=>setTimeout(resolve,lag));
    return route.fulfill({path:path.join(root,'dist',file==='/'?'index.html':file)});
  });
  await page.goto(origin+'/blank');
  await page.evaluate(({count,uid,date,mode})=>{
    const names = ['country','pop','history','nature','nfl','mlb'];
    for (let i=0; i<count; i++) {
      const game = names[i%6], days = mode==='today' ? 0 : 1+Math.floor(i/6);
      const day = new Date(Date.parse(date)-86400000*days).toISOString().slice(0,10);
      const pending = {game,date:day,owner:uid,edition:game+'-'+i,contentHash:'fixture',transcript:{version:2,rounds:[]}};
      localStorage.setItem('gf-account:'+uid+':social-pending:'+game+':'+day,JSON.stringify(pending));
    }
    const user = {id:uid,email:'fixture@example.invalid',role:'authenticated',aud:'authenticated'};
    const exp = Math.floor(Date.now()/1000)+3600;
    localStorage.setItem('gf-auth-session-v1',JSON.stringify({
      access_token:'e30.'+btoa(JSON.stringify({sub:uid,exp}))+'.fixture',refresh_token:'fixture',
      expires_at:exp,expires_in:3600,token_type:'bearer',user
    }));
  },{count,uid,date,mode});
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate});
  await page.goto(origin+'/');
  await page.waitForFunction(()=>document.querySelectorAll('#daily-games a.game-action[data-progress=new]').length===6);
  const expected = mode==='drop' ? 1 : 0;
  const pending = n=>Object.keys(localStorage).filter(k=>k.includes('social-pending:')).length===n;
  await page.waitForFunction(pending,expected);
  // Allow refreshes triggered by the last result to settle before counting.
  await page.waitForTimeout(1100);
  assert.equal(await page.evaluate(pending,expected),true);
  assert.equal(attempts,count);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({build:root===base?'base':'candidate',count,rate,lag,mode,
    total:Object.values(calls).reduce((a,b)=>a+b,0),calls}));
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',args:['--disable-background-networking',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    for (const scenario of [{count:0},{count:6},{count:42},{count:42,rate:4,lag:100,mode:'drop'},
      {count:6,mode:'today'},{count:42,mode:'mixed'}]) {
      const candidate = process.cwd();
      const pair = [base,candidate];
      const order = scenario.count===42 && !scenario.mode ? [...pair,candidate,base,...pair] : pair;
      for (const root of order) await run(browser,root,scenario);
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
