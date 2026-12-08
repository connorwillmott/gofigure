const {test, expect} = require('@playwright/test');
const {storageKey} = require('../../dist/games.js');
const cases = [
  ['country', '/world/', 'country-games', 'THEME-out-of-office', require('../../dist/content/themes/out-of-office.json')],
  ['nfl', '/nfl/', 'football', 'NFL-016', require('../../dist/nfl/day-16.json')],
  ['pop', '/pop/', 'pop-culture', 'POP-007', require('../../dist/pop/games/pop-007.json')]
];

async function prepare(page, item) {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.route(/posthog\.com/, route => route.abort());
  await page.addInitScript(style => {
    const RealDate = Date;
    window.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : ['2026-12-05T20:00:00Z'])); }
    };
    localStorage.setItem(`gofigure-how-to-play-seen-v1-${style}`, 'seen');
    window.__completions = [];
    window.GoFigureAnalytics = {track(name, properties) {
      if (name === 'question_completed') window.__completions.push(properties);
    }};
  }, item[2]);
  await page.goto(item[1]);
  await page.evaluate(() => { window.GoFigureAnalytics.track = (name, properties) => {
    if (name === 'question_completed') window.__completions.push(properties);
  }; });
}

for (const width of [375, 1280]) for (const item of cases) {
  test(`${item[0]} ${width}px: second chances persist, score correctly and reveal only after the final answer`, async ({page}) => {
    const [id, , , edition, payload] = item;
    const key = storageKey(id, edition, payload);
    const answers = payload.questions.slice(0, 2).map(q => q.answer);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({width, height: 760});
    await prepare(page, item);
    await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
    await expect(page.locator('.choice-status')).toContainText('2 points first try');
    await page.getByRole('button', {name: answers[0], exact: true}).click();
    await expect(page.locator('.points-earned')).toContainText('2 / 2');
    await page.getByRole('button', {name: 'Next round', exact: true}).click();

    const wrong = page.locator('[data-choice]').filter({hasNotText: answers[1]}).first();
    const selected = await wrong.textContent();
    await wrong.click();
    await expect(page.locator('.choice-status')).toContainText('One more try · 1 point');
    await expect(page.getByRole('button', {name: selected, exact: true})).toBeDisabled();
    await expect(page.locator('.result-heading,.reveal,#next')).toHaveCount(0);
    expect(await page.evaluate(() => window.__completions.length)).toBe(1);
    await page.getByRole('button', {name: selected, exact: true}).dispatchEvent('click');
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).rounds[1].choiceAttempts.length, key)).toBe(1);
    await page.reload();
    await expect(page.locator('.choice-status')).toContainText('One more try');
    await expect(page.getByRole('button', {name: selected, exact: true})).toBeDisabled();
    await page.getByRole('button', {name: answers[1], exact: true}).click();
    await expect(page.locator('.outcome')).toHaveText('Correct · second try');
    await expect(page.locator('.points-earned')).toContainText('1 / 2');
    await page.getByRole('button', {name: 'Next round', exact: true}).click();

    const roundThree = id === 'country' ? payload.countryGames.oddOneOut : payload.questions[2];
    const correctOdd = roundThree.oddOut.country;
    await page.locator('[data-odd-choice]').filter({hasNotText: correctOdd}).first().click();
    await expect(page.locator('.choice-status')).toContainText('One more try');
    await expect(page.locator('.odd-order')).toHaveCount(0);
    await page.locator('[data-odd-choice]:enabled').filter({hasNotText: correctOdd}).first().click();
    await expect(page.locator('.points-earned')).toContainText('0 / 2');
    await expect(page.locator('.odd-order')).toBeVisible();
    await page.getByRole('button', {name: 'Next round', exact: true}).click();
    for (let i = 3; i < 5; i++) {
      await page.getByRole('button', {name: 'Give up', exact: true}).click();
      await page.getByRole('button', {name: i === 4 ? 'See score' : 'Next round', exact: true}).click();
    }
    await expect(page.getByRole('heading', {name: '3 / 15', exact: true})).toBeVisible();
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    expect(saved.scoringVersion).toBe(2);
    expect(saved.rounds.map(r => r.score)).toEqual([2, 1, 0, 0, 0]);
    await page.getByRole('button', {name: 'Review answers', exact: true}).click();await page.locator('[data-review-answer="0"]').click();
    await page.getByRole('button', {name: 'Review round 2', exact: true}).click();
    await expect(page.locator('.points-earned')).toContainText('1 / 2');
    await expect(page.locator('[data-choice]')).toHaveCount(0);
    await page.getByRole('button', {name: 'Back to score', exact: true}).click();
    await page.getByRole('link', {name: '← All games', exact: true}).click();
    await expect(page.locator(`[data-game="${id}"]`)).toContainText('3/15');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(errors).toEqual([]);
  });
}

for (const item of cases) test(`${item[0]}: give up after a first miss earns zero`, async ({page}) => {
  await prepare(page, item);
  await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
  await page.locator('[data-choice]').filter({hasNotText: item[4].questions[0].answer}).first().click();
  await page.getByRole('button', {name: 'Give up', exact: true}).click();
  await expect(page.locator('.points-earned')).toContainText('0 / 2');
  await expect(page.locator('.outcome')).toHaveText('Answer revealed');
  await page.getByRole('button', {name: 'Next round', exact: true}).click();
  await page.getByRole('button', {name: 'Give up', exact: true}).click();
  await page.getByRole('button', {name: 'Next round', exact: true}).click();
  const q = item[0] === 'country' ? item[4].countryGames.oddOneOut : item[4].questions[2];
  await page.locator('[data-odd-choice]').filter({hasNotText: q.oddOut.country}).first().click();
  await page.locator('[data-odd-choice]').filter({hasText: q.oddOut.country}).click();
  await expect(page.locator('.outcome')).toHaveText('Correct · second try');
  await expect(page.locator('.points-earned')).toContainText('1 / 2');
});

for (const item of cases) test(`${item[0]}: games already started keep one-attempt rules`, async ({page}) => {
  await prepare(page, item);
  await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
  const key = storageKey(item[0], item[3], item[4]);
  await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    delete saved.scoringVersion;
    localStorage.setItem(key, JSON.stringify(saved));
  }, key);
  await page.reload();
  await expect(page.locator('.choice-status')).toHaveCount(0);
  await page.locator('[data-choice]').filter({hasNotText: item[4].questions[0].answer}).first().click();
  await expect(page.locator('.points-earned')).toContainText('0 / 1');
  await page.getByRole('button', {name: 'Next round', exact: true}).click();
  await page.getByRole('button', {name: item[4].questions[1].answer, exact: true}).click();
  await expect(page.locator('.points-earned')).toContainText('2 / 2');
  await page.getByRole('button', {name: 'Next round', exact: true}).click();
  const q = item[0] === 'country' ? item[4].countryGames.oddOneOut : item[4].questions[2];
  await page.locator('[data-odd-choice]').filter({hasText: q.oddOut.country}).click();
  await expect(page.locator('.points-earned')).toContainText('3 / 3');
});
