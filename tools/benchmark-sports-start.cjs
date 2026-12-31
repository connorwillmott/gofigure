// Run from the candidate tree with the baseline checkout as the first argument.
// Script execution after the catalog is ready, through DOM updates (no paint).
const {chromium} = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const games = (process.env.GAMES || 'nfl,mlb').split(',');
const date = process.env.DAY || '2026-12-31';
const rates = (process.env.RATES || '1,4').split(',').map(Number);
const pause = Number(process.env.PAUSE ?? 400);
const n = Number(process.env.N || 5);
const roots = process.argv.slice(2).concat('.');
const origin = 'http://127.0.0.1';

async function run(browser, dir, game, rate) {
  const root = path.resolve(dir, 'dist');
  const page = await browser.newPage({serviceWorkers:'block', viewport:{width:390,height:844}, reducedMotion:'reduce'});
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate});
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1024;
    };
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const {origin:host,pathname} = new URL(route.request().url());
      const file = path.resolve(root, '.'+pathname, pathname.endsWith('/')?'index.html':'');
      if (host !== origin || !file.startsWith(root + path.sep)) return route.abort();
      const script = body => route.fulfill({contentType:'application/javascript',body});
      if (['/social-config.js','/analytics-config.js','/analytics.js'].includes(pathname)) return script('');
      if (pathname === '/game.js') return script('window.launchGame=()=>'+fs.readFileSync(file,'utf8'));
      return fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
    });
    await page.clock.setFixedTime(new Date(date+'T18:00:00Z'));
    await page.addInitScript(date => {
      localStorage.setItem('gofigure-how-to-play-seen-v1','seen');
      localStorage.setItem('gofigure-four-format-note-v1','done');
      localStorage.setItem('gofigure-daily-four-v1:'+date, JSON.stringify({date,games:['country','nfl','mlb','pop'],locked:true}));
    },date);
    await page.goto(origin+'/'+game+'/');
    await page.evaluate(async () => {
      await GoFigureSocial.ready;
      if (!(await GoFigureCatalog).payload) throw Error('Missing daily catalog');
    });
    const baseline = await heap();
    const welcome = await page.evaluate(async () => {
      const start = performance.now();
      await window.launchGame();
      if (!document.querySelector('#start')) throw Error('Missing start');
      return performance.now()-start;
    });
    const welcomeHeap = (await heap())-baseline;
    const flow = await page.evaluate(async pause => {
      const idle = [];
      const schedule = window.requestIdleCallback.bind(window);
      window.requestIdleCallback = callback => schedule(deadline => {
        const t = performance.now();
        callback(deadline);
        idle.push(performance.now()-t);
      });
      const click = selector => {
        const button = document.querySelector(selector);
        if (!button) throw Error('Missing button '+selector);
        button.click();
      };
      const begin = performance.now();
      await document.querySelector('#start').onclick();
      for (let i=0; i<4; i++) {
        click('#give-up');
        if (i<3) click('#next');
      }
      const rounds = performance.now()-begin;
      if (pause) await new Promise(resolve => setTimeout(resolve,pause));
      const board = performance.now();
      click('#next');
      const end = performance.now();
      if (!document.querySelector('#country-guess-form')) throw Error('Missing board');
      const idleTotal = idle.reduce((a,b)=>a+b,0);
      return {board:end-board,play:rounds+idleTotal+end-board,idleTotal,maxIdle:Math.max(0,...idle)};
    },pause);
    const boardHeap = (await heap())-baseline;
    const points = await page.evaluate(async () => {
      const {payload} = await GoFigureCatalog;
      for (const row of payload.questions[4].rows.slice(0,5)) {
        const form = document.querySelector('#country-guess-form');
        form.elements.guess.value = row[1];
        form.elements.guess.dispatchEvent(new Event('input'));
        form.requestSubmit();
      }
      document.querySelector('#next').click();
      return document.querySelector('[data-final-score]').textContent;
    });
    assert.equal(points,'5');
    assert.deepEqual(errors,[]);
    return {welcome, board:flow.board, welcomeThroughBoard:welcome+flow.play, welcomeHeap, boardHeap, idle:flow.idleTotal, maxIdle:flow.maxIdle};
  } finally { await page.close(); }
}
(async()=>{
  const browser = await chromium.launch({channel:'chrome', args:['--disable-background-networking','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    for (const game of games) for (const rate of rates) {
      const samples = new Map(roots.map(dir => [dir,[]]));
      for (let i=-1; i<n; i++) for (const dir of (i%2?[...roots].reverse():roots)) {
        const result = await run(browser,dir,game,rate);
        if (i>=0) samples.get(dir).push(result);
      }
      for (const [dir,rows] of samples) {
        const median = Object.fromEntries(Object.keys(rows[0]).map(k=>[k,+rows.map(r=>r[k]).sort((a,b)=>a-b)[n>>1].toFixed(2)]));
        console.log(JSON.stringify({game,date,rate,dir,n,pause,median}));
      }
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
