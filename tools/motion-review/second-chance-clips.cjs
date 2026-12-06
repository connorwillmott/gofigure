const {chromium} = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..');
const payload = require(root + '/dist/content/themes/out-of-office.json');
(async () => {
  const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  const context = await browser.newContext({viewport: {width: 390, height: 760}, isMobile: true, hasTouch: true,
    recordVideo: {dir: root + '/work/motion-review/second-chance-video', size: {width: 390, height: 760}}});
  const page = await context.newPage();
  await page.route(/posthog\.com/, route => route.abort());
  await page.addInitScript(() => {
    const RealDate = Date;
    window.Date = class extends RealDate {constructor(...args) {super(...(args.length ? args : ['2026-12-05T20:00:00Z']));}};
    localStorage.setItem('gofigure-how-to-play-seen-v1-country-games', 'seen');
  });
  await page.goto('http://127.0.0.1:4188/country/');
  await page.getByRole('button', {name: 'Start puzzle', exact: true}).tap();
  await page.waitForTimeout(1000);
  await page.locator('.choice-status').evaluate(el => el.scrollIntoView({block: 'start', behavior: 'smooth'}));
  await page.waitForTimeout(1000);
  const correct = payload.questions[0].answer;
  await page.locator('[data-choice]').filter({hasNotText: correct}).first().tap();
  await page.waitForTimeout(1500);
  await page.screenshot({path: path.resolve(root, '../../outputs/gofigure-second-chance-retry.png')});
  await page.getByRole('button', {name: correct, exact: true}).tap();
  await page.waitForTimeout(1800);
  await page.screenshot({path: path.resolve(root, '../../outputs/gofigure-second-chance-result.png')});
  await context.close();
  const source = await page.video().path();
  fs.writeFileSync(root + '/work/motion-review/second-chance-clip.json', JSON.stringify({source}));
  await browser.close();
  console.log(source);
})().catch(error => { console.error(error); process.exitCode = 1; });
