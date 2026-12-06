const {test, expect} = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const dataDir = path.resolve(__dirname, '../../dist/theme-content');
const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, 'manifest.json')));

async function layoutCheck(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const help = page.getByRole('button', {name: 'How to play', exact: true});
  expect(await help.evaluate(el => getComputedStyle(el).position)).toBe('static');
  // An answer's contents must remain within the usable canvas, including long units.
  expect(await page.locator('#game').evaluate(el => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
}

for (const width of [375, 1280]) {
  for (const theme of manifest.themes) {
    test(`${theme.title}: five rounds at ${width}px`, async ({page}, testInfo) => {
      await page.setViewportSize({width, height: width === 375 ? 720 : 900});
      await page.emulateMedia({reducedMotion: 'reduce'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const payload = JSON.parse(fs.readFileSync(path.join(dataDir, theme.file)));
      await page.goto(`/theme-review/?theme=${theme.themeId}`);
      const modal = page.locator('#how-to-play-dialog');
      await expect(modal).toBeVisible();
      await page.getByRole('button', {name: 'Got it', exact: true}).click();
      await expect(page.locator('.daily-theme h2')).toHaveText(theme.title);
      await expect(page.locator('.theme-review-title')).toHaveCount(0);
      await page.getByRole('button', {name: 'Start puzzle', exact: true}).click();
      for (let round = 0; round < 2; round++) {
        await expect(page.getByText(`Round ${round + 1} of 5`, {exact: true})).toBeVisible();
        await layoutCheck(page);
        await page.screenshot({path: testInfo.outputPath(`round-${round + 1}.png`), fullPage: true});
        await expect(page.locator('.board > .row:visible')).toHaveCount(5);
        await expect(page.locator('.football-choice-figures .rank')).toHaveCount(0);
        expect(await page.locator('.football-choice-figures .country').first().evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(120);
        await page.getByRole('button', {name: 'Show 5 more countries', exact: true}).click();
        await expect(page.locator('#extra-countries')).toBeVisible();
        expect(await page.locator('#extra-countries .country').evaluateAll(cells => cells.every(cell => cell.getBoundingClientRect().width > 120))).toBe(true);
        await layoutCheck(page);
        await page.getByRole('button', {name: 'Show fewer countries', exact: true}).click();
        const correct = payload.questions[round].answer;
        if (round === 0) {
          await page.getByRole('button', {name: correct, exact: true}).click();
          await expect(page.getByRole('status')).toHaveText('Correct');
        } else {
          const wrong = payload.questions[round].options.find(option => option !== correct);
          await page.getByRole('button', {name: wrong, exact: true}).click();
          await expect(page.locator('.choice-status')).toContainText('One more try');
          const secondWrong = payload.questions[round].options.find(option => option !== correct && option !== wrong);
          await page.getByRole('button', {name: secondWrong, exact: true}).click();
          await expect(page.getByRole('status')).toHaveText('Not quite');
        }
        await page.getByRole('button', {name: 'Show 5 more countries', exact: true}).click();
        await expect(page.locator('#extra-countries')).toBeVisible();
        expect(await page.locator('#extra-countries .country').evaluateAll(cells => cells.every(cell => cell.getBoundingClientRect().width > 120))).toBe(true);
        await layoutCheck(page);
        await expect(page.locator('.measure-details')).not.toHaveAttribute('open', '');
        await page.locator('.measure-details summary').click();
        await expect(page.locator('.measure-details p')).toBeVisible();
        await page.getByRole('button', {name: 'Next round', exact: true}).click();
      }
      await layoutCheck(page);
      await page.screenshot({path: testInfo.outputPath('round-3.png'), fullPage: true});
      await page.locator('[data-odd-choice]').filter({hasText: payload.countryGames.oddOneOut.oddOut.country}).click();
      await expect(page.getByRole('status')).toHaveText('Correct');
      await expect(page.locator('.odd-order .row')).toHaveCount(6);
      await layoutCheck(page);
      await page.getByRole('button', {name: 'Next round', exact: true}).click();
      await page.screenshot({path: testInfo.outputPath('round-4.png'), fullPage: true});
      const ranking = payload.questions[4];
      for (let position = 0; position < 4; position++) {
        while (true) {
          const current = await page.locator('.sort-row').evaluateAll(rows => rows.map(row => Number(row.dataset.item)));
          const index = current.indexOf(position);
          if (index === position) break;
          await page.locator(`.sort-row[data-pos="${index}"] button[data-step="-1"]`).click();
        }
      }
      await layoutCheck(page);
      await page.getByRole('button', {name: 'Submit ranking', exact: true}).click();
      await expect(page.getByRole('status')).toHaveText('Perfect order');
      await expect(page.locator('.ranking-result')).toHaveCount(8);
      await page.screenshot({path: testInfo.outputPath('round-4-result.png'), fullPage: true});
      await layoutCheck(page);
      await page.getByRole('button', {name: 'Next round', exact: true}).click();
      const board = payload.questions[3];
      await expect(page.getByRole('heading', {name: `Find up to 5 of ${board.boardLimit} countries`, exact: true})).toBeVisible();
      await expect(page.locator('.country-board > li')).toHaveCount(board.boardLimit);
      await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit);
      await layoutCheck(page);
      await page.screenshot({path: testInfo.outputPath('board.png'), fullPage: true});
      const input = page.getByRole('combobox', {name: 'Guess a country', exact: true});
      for (const row of board.rows.slice(0, 2)) {
        await input.fill(row[1]);
        await page.locator('[data-country-suggestion]').filter({hasText: row[1]}).first().click();
      }
      await expect(page.locator('.country-answer.is-hit')).toHaveCount(2);
      await page.reload();
      await expect(page.locator('.country-answer.is-hit')).toHaveCount(2);
      await page.getByRole('button', {name: 'Give up', exact: true}).click();
      await expect(page.locator('.country-board .country-slot')).toHaveCount(0);
      await expect(page.locator('.points-earned')).toContainText('2 / 5');
      await layoutCheck(page);
      await page.getByRole('button', {name: 'See score', exact: true}).click();
      await expect(page.getByRole('heading', {name: '10 / 15', exact: true})).toBeVisible();
      await layoutCheck(page);
      await page.getByRole('button', {name: 'How to play', exact: true}).click();
      await expect(modal).toBeVisible();
      await page.getByRole('button', {name: 'Got it', exact: true}).click();
      await page.locator('.theme-review-tools summary').click();
      await expect(page.getByRole('combobox', {name: 'Choose a country theme'})).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
}


test('themed country board submits suggestions once and gives real-rank context', async ({page}) => {
  await page.setViewportSize({width:375,height:720});
  await page.emulateMedia({reducedMotion:'reduce'});
  const payload=JSON.parse(fs.readFileSync(path.join(dataDir,'connected-world.json')));
  const board=payload.questions[3];
  await page.goto('/theme-review/?theme=connected-world');
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<4;i++) {
    await page.getByRole('button',{name:'Give up',exact:true}).click();
    await page.getByRole('button',{name:'Next round',exact:true}).click();
  }
  const input=page.getByRole('combobox',{name:'Guess a country',exact:true});
  await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit);
  expect(await page.locator('.continent-clue').first().evaluate(el=>getComputedStyle(el).color)).toBe('rgb(104, 107, 105)');
  await input.fill('Denmar');
  await expect(page.locator('[data-country-suggestion]')).toHaveCount(1);
  await input.press('Enter');
  await expect(page.locator('.guess-status')).toContainText('Denmark is #1');
  await expect(page.locator('#guess-help')).toContainText('4 guesses left');
  await input.fill('Denmark');
  await page.locator('[data-country-suggestion]').first().click();
  await expect(page.locator('.guess-status')).toContainText('already tried');
  await expect(page.locator('#guess-help')).toContainText('4 guesses left');
  await input.fill('United States');
  await page.getByRole('option',{name:'United States',exact:true}).click();
  await expect(page.locator('#guess-help')).toContainText('3 guesses left');
  await expect(page.locator('.guess-status')).toContainText(`United States is #${board.assistData.countries.US.rank}`);
  await expect(page.locator('.continent-clue')).toHaveCount(board.boardLimit-1);
  await page.reload();
  await expect(page.locator('.country-answer.is-hit')).toHaveCount(1);
  await expect(page.locator('.guess-status')).toContainText(`United States is #${board.assistData.countries.US.rank}`);
  await layoutCheck(page);
});
