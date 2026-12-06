const {test, expect} = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const schedule = require('../../dist/nfl/review-schedule.json');
for (const release of schedule.releases) {
  const payload = JSON.parse(fs.readFileSync(path.join(__dirname, '../../dist/nfl', release.file)));
  test(`NFL day ${release.day}: complete all rounds on a phone`, async ({page}) => {
    await page.setViewportSize({width: 375, height: 700});
    await page.emulateMedia({reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`/nfl/?review=1&day=${release.day}`);
    await page.getByRole('button', {name: 'Got it', exact: true}).click();
    await expect(page.locator('.football-theme')).toContainText(payload.theme);
    await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
    const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    for (const question of payload.questions.slice(0, 2)) {
      await expect(page.locator('.question-context')).toContainText(String(question.year));
      await noOverflow();
      await page.getByRole('button', {name: question.answer, exact: true}).click();
      await expect(page.locator('.outcome')).toHaveText('Correct');
      await page.getByRole('button', {name: 'Next round', exact: true}).click();
    }
    await expect(page.locator('.round h2')).toHaveText('Who had the fewest?');
    await noOverflow();
    await page.locator('[data-odd-choice]').filter({hasText: payload.questions[2].oddOut.country}).click();
    await expect(page.locator('.outcome')).toHaveText('Correct');
    await expect(page.locator('.odd-order .row')).toHaveCount(6);
    await page.getByRole('button', {name: 'Next round', exact: true}).click();
    const ranking = payload.questions[3];
    await expect(page.locator('.question-context')).toContainText(String(ranking.year));
    await expect(page.locator('.question-context')).not.toContainText('countries');
    for (const [position, item] of ranking.order.entries()) {
      for (;;) {
        const order = await page.locator('.sort-row').evaluateAll(rows => rows.map(row => Number(row.dataset.item)));
        const current = order.indexOf(item);
        if (current === position) break;
        await page.locator(`.sort-row[data-pos="${current}"] button[data-step="-1"]`).click();
      }
    }
    await page.getByRole('button', {name: 'Submit ranking', exact: true}).click();
    await expect(page.locator('.points-earned')).toContainText('4 / 4 points');
    await expect(page.locator('.ranking-result')).toHaveCount(8);
    await noOverflow();
    await page.getByRole('button', {name: 'Next round', exact: true}).click();
    const board = payload.questions[4];
    await expect(page.locator('.question-context h3')).toHaveText(board.boardTitle);
    await expect(page.locator('.country-board .row')).toHaveCount(board.boardLimit);
    await noOverflow();
    const usesHints = payload.theme.startsWith('Draft Night') || [7, 17, 18, 27, 31].includes(release.day);
    await expect(page.locator('.country-board .rank img')).toHaveCount(usesHints ? (board.boardTeamHints || []).flat().length : 0);
    if (!usesHints) {
      await expect(page.locator('.country-board img')).toHaveCount(0);
      await expect(page.locator('.question-context')).not.toContainText('Logos show');
    }
    if ([24, 27, 35].includes(release.day)) await page.screenshot({path: path.join(__dirname, '../../test-results', `nfl-day-${release.day}-board.png`), fullPage: true});
    for (const row of board.rows.slice(0, 5)) {
      await page.getByRole('combobox').fill(row[1]);
      await page.getByRole('button', {name: 'Guess', exact: true}).click();
      if (!usesHints && row !== board.rows[4]) await expect(page.locator('.country-answer:not(.is-hit) img')).toHaveCount(0);
    }
    await expect(page.locator('.points-earned')).toContainText('5 / 5 points');
    await expect(page.locator('.country-board .country')).toHaveCount(board.boardLimit);
    for (const row of board.rows) await expect(page.locator('.country-board')).toContainText(row[1]);
    await noOverflow();
    await page.getByRole('button', {name: 'See score', exact: true}).click();
    await expect(page.getByRole('heading', {name: '15 / 15', exact: true})).toBeVisible();
    expect(errors).toEqual([]);
  });
}

for (const width of [320, 1280]) {
  test(`NFL misses and give-up at ${width}px preserve a six-team board and NFL share URL`, async ({page}) => {
    await page.setViewportSize({width, height: 780});
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => {window.copiedScore = text;}}});
      Object.defineProperty(navigator, 'share', {configurable: true, value: undefined});
    });
    await page.goto('/nfl/?review=1&day=12');
    await page.getByRole('button', {name: 'Got it', exact: true}).click();
    await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
    for (let round = 0; round < 4; round++) {
      await page.getByRole('button', {name: 'Give up', exact: true}).click();
      await expect(page.locator('.points-earned')).toContainText(`0 / ${[2,2,2,4,5][round]}`);
      await page.getByRole('button', {name: 'Next round', exact: true}).click();
    }
    await expect(page.locator('.question-context h3')).toHaveText('Teams Brady beat in a Super Bowl');
    await expect(page.locator('.country-board .row')).toHaveCount(6);
    await expect(page.locator('.country-board')).toHaveAttribute('aria-label', 'Teams Brady beat in a Super Bowl');
    await page.getByRole('button', {name: 'Give up', exact: true}).click();
    await expect(page.locator('.country-board .row')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.getByRole('button', {name: 'See score', exact: true}).click();
    await expect(page.getByRole('heading', {name: '0 / 15', exact: true})).toBeVisible();
    await expect(page.locator('#game')).not.toContainText('null');
    await page.getByRole('button', {name: 'Share score', exact: true}).click();
    expect(await page.evaluate(() => window.copiedScore)).toContain('https://playgofigure.com/nfl/');
  });
}

test('NFL review desk shows the prioritized mixed queue and stable game links', async ({page}) => {
  await page.goto('/nfl/review/');
  await expect(page.locator('#release-order a')).toHaveCount(38);
  await expect(page.locator('#published a')).toHaveCount(2);
  await expect(page.locator('#release-order a').first()).toContainText('3 · Throwback to 2018');
  await expect(page.locator('#release-order a').first()).toHaveAttribute('href', '/nfl/?review=1&day=9');
  await page.locator('#release-order a').first().click();
  await page.getByRole('button', {name: 'Got it', exact: true}).click();
  await expect(page.locator('.football-theme')).toContainText('Throwback to 2018');
});

test('NFL picker submits tapped players and resolves a sole partial-name match once', async ({page}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/nfl/?review=1&day=23');
  await page.getByRole('button', {name: 'Got it', exact: true}).click();
  await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
  for (let round = 0; round < 4; round++) {
    await page.getByRole('button', {name: 'Give up', exact: true}).click();
    await page.getByRole('button', {name: 'Next round', exact: true}).click();
  }
  const input = page.getByRole('combobox');
  await input.fill('Dalton Sch');
  await expect(page.locator('[data-country-suggestion]')).toHaveCount(1);
  await expect(page.locator('[data-country-suggestion]')).toContainText('Dalton Schultz');
  await input.press('Enter');
  await expect(page.locator('#guess-help')).toContainText('4 guesses left');
  // Schultz is below the top seven: resolve the name but still grade it normally.
  await expect(page.locator('.guess-status')).toContainText('Not on the board');
  await input.fill('Travis Kel');
  await page.locator('[data-country-suggestion]').filter({hasText: 'Travis Kelce'}).click();
  await expect(page.locator('#guess-help')).toContainText('3 guesses left');
  await expect(page.locator('.is-hit')).toContainText('Travis Kelce');
  await input.fill('Travis Kel');
  await page.locator('[data-country-suggestion]').filter({hasText: 'Travis Kelce'}).click();
  await expect(page.locator('#guess-help')).toContainText('3 guesses left');
  await expect(page.locator('.guess-status')).toContainText('already tried');
});

test('NFL ranking rewards a correct relative order even when every position shifts', async ({page}) => {
  const payload=JSON.parse(fs.readFileSync(path.join(__dirname,'../../dist/nfl/day-23.json')));
  await page.setViewportSize({width:375,height:700});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/nfl/?review=1&day=23');
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<3;i++) {
    await page.getByRole('button',{name:'Give up',exact:true}).click();
    await page.getByRole('button',{name:'Next round',exact:true}).click();
  }
  const correct=payload.questions[3].order;
  const shifted=[correct[3],...correct.slice(0,3)];
  for(const [position,item] of shifted.entries()) {
    for(;;) {
      const order=await page.locator('.sort-row').evaluateAll(rows=>rows.map(r=>Number(r.dataset.item)));
      const current=order.indexOf(item);
      if(current===position)break;
      await page.locator(`.sort-row[data-pos="${current}"] button[data-step="-1"]`).click();
    }
  }
  await page.getByRole('button',{name:'Submit ranking',exact:true}).click();
  await expect(page.locator('.points-earned')).toContainText('2 / 4 points');
  await expect(page.locator('.outcome')).toHaveText('3 of 6 pairs in the right order.');
  await expect(page.locator('.ranking-result.right')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.points-earned')).toContainText('2 / 4 points');
  await expect(page.locator('.outcome')).toHaveText('3 of 6 pairs in the right order.');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
