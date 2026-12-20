const {test, expect} = require('@playwright/test');
const edition = require('../../dist/content/editions/RF-001.json');

async function chooseAnswer(page, answer) {
  await page.getByRole('button', {name: answer, exact: true}).click();
  await expect(page.getByRole('status')).toContainText('Correct');
  await expect(page.locator('.points-earned')).toBeVisible();
  await page.getByRole('button', {name: 'Next round'}).click();
}

async function dismissInstructions(page) {
  const dialog = page.locator('#how-to-play-dialog');
  if (await dialog.isVisible()) await page.getByRole('button', {name: 'Got it'}).click();
}

function correctRankingOrder(rows) {
  const distinct = rows.map((row, index) => index)
    .filter((index, _, all) => !all.slice(0, index).some(previous => rows[previous][2] === rows[index][2]));
  return [distinct[0], distinct[1], distinct[Math.floor(distinct.length / 2)], distinct.at(-1)]
    .filter((value, index, all) => all.indexOf(value) === index);
}

async function arrangeRanking(page, order) {
  for (const [position, country] of order.entries()) {
    while (true) {
      const currentOrder = await page.locator('.sort-row').evaluateAll(rows => rows.map(row => Number(row.dataset.item)));
      const currentPosition = currentOrder.indexOf(country);
      if (currentPosition === position) break;
      await page.locator(`.sort-row[data-pos="${currentPosition}"] button[data-step="-1"]`).click();
    }
  }
}

test('a player can complete all five rounds, earn a scorecard, and resume after reload', async ({page}) => {
  await page.addInitScript(() => {
    window.__shares = [];
    Object.defineProperty(navigator, 'share', {configurable: true, value: async data => window.__shares.push(data)});
    Object.defineProperty(navigator, 'canShare', {configurable: true, value: () => true});
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => {window.__copiedScorecard = text;}}});
  });
  await page.goto('/world/?game=RF-001&review=1');
  const instructions = page.locator('#how-to-play-dialog');
  await expect(instructions).toBeVisible();
  await expect(page.locator('#how-to-play-content')).toContainText('Compare the country figures');
  await page.getByRole('button', {name: 'Got it'}).click();
  await page.getByRole('button', {name: 'How to play'}).click();
  await expect(instructions).toBeVisible();
  await page.getByRole('button', {name: 'Got it'}).click();
  await expect(page.getByRole('button', {name: 'Start puzzle'})).toBeVisible();
  await page.getByRole('button', {name: 'Start puzzle'}).click();

  await expect(page.getByText('Round 1 of 5')).toBeVisible();
  await chooseAnswer(page, edition.questions[0].answer);
  await expect(page.getByText('Round 2 of 5')).toBeVisible();
  await chooseAnswer(page, edition.questions[1].answer);

  await expect(page.getByRole('heading', {name: 'Pick the country outside the top five'})).toBeVisible();
  const oddAnswer = edition.countryGames.oddOneOut.oddOut.country;
  await page.locator('[data-odd-choice]').filter({hasText: oddAnswer}).click();
  await expect(page.getByRole('status')).toContainText('Correct');
  await expect(page.locator('.odd-order')).toBeVisible();
  await page.getByRole('button', {name: 'Next round'}).click();

  await expect(page.getByRole('heading', {name: 'Rank from highest to lowest'})).toBeVisible();
  await expect(page.locator('.sort-row')).toHaveCount(4);
  await arrangeRanking(page, correctRankingOrder(edition.questions[4].rows));
  await page.getByRole('button', {name: 'Submit ranking'}).click();
  await expect(page.locator('.ranking-comparison')).toBeVisible();
  await expect(page.locator('.points-earned')).toContainText('4 / 4 points');
  await expect(page.locator('.reveal')).toBeVisible();
  await page.getByRole('button', {name: 'Next round'}).click();

  await expect(page.getByRole('heading', {name: 'Find up to 5 of 7 countries'})).toBeVisible();
  const boardRows = edition.questions[3].rows.slice(0, 5);
  for (const [flag, name] of boardRows) {
    const input = page.getByRole('combobox', {name: 'Guess a country'});
    await input.fill(name);
    const suggestions = page.locator('[data-country-suggestion]');
    await expect(suggestions.first()).toBeVisible();
    let match;
    for (const option of await suggestions.all()) {
      if (await option.locator('span').innerText() === flag) {
        match = option;
        break;
      }
    }
    expect(match, `country picker should offer ${name}`).toBeTruthy();
    await match.click();
  }
  await expect(page.getByRole('status')).toContainText('Five hits');
  await expect(page.locator('.points-earned')).toContainText('5 / 5 points');
  await page.getByRole('button', {name: 'See score'}).click();
  await expect(page.getByRole('heading', {name: '15 / 15'})).toBeVisible();
  await expect(page.getByText(/questions solved/)).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', {name: /\/ 15/})).toBeVisible();
  await page.getByRole('button', {name: 'Share score'}).click();
  await expect(page.locator('#copy-status')).toContainText('Score copied.');
  const sharedData = await page.evaluate(() => ({shares: window.__shares, copied: window.__copiedScorecard}));
  expect(sharedData.shares).toHaveLength(1);
  expect(sharedData.shares[0].text).toContain('Can you beat me?');
  expect(sharedData.copied).toContain('Can you beat me?');
  expect(sharedData.copied).toContain('https://playgofigure.com/world/');
  expect(sharedData.shares[0].text).toBe(sharedData.copied);
  expect(sharedData.shares[0]).not.toHaveProperty('url');
  for(let i=0;i<5;i++) {
    await page.getByRole("button",{name:"Review answers",exact:true}).click();
    await page.locator(`[data-review-answer="${i}"]`).click();
    await expect(page.locator('.reveal')).toBeVisible();
    await expect(page.locator('[data-choice],#country-guess-form,#commit')).toHaveCount(0);
    await page.getByRole('button',{name:'Back to score',exact:true}).click();
    await expect(page.getByRole('heading',{name:/\/ 15/})).toBeVisible();
  }

});

test('Football leads with the daily theme and keeps instructions in the first-visit modal', async ({page}) => {
  await page.goto('/nfl/?review=1&day=1');
  const instructions = page.locator('#how-to-play-dialog');
  await expect(instructions).toBeVisible();
  await expect(page.locator('#how-to-play-content')).toContainText('Compare the figures. Choose the NFL stat.');
  await page.getByRole('button', {name: 'Got it'}).click();

  await expect(page.locator('.football-theme')).toContainText('Draft Night · 2025');
  await expect(page.locator('.football-play-diagram')).toBeVisible();
  await expect(page.getByRole('heading', {name: 'How to play'})).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Start puzzle'})).toBeVisible();

  await page.getByRole('button', {name: 'How to play'}).click();
  await expect(instructions).toBeVisible();
  await page.getByRole('button', {name: 'Got it'}).click();
  await page.getByRole('button', {name: 'Start puzzle'}).click();
  await expect(page.getByText('Round 1 of 5')).toBeVisible();
});

test('submitted answers can be reviewed without restarting or changing progress', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/world/?game=RF-001&review=1');
  await dismissInstructions(page);
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start over',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Go to round 3',exact:true})).toBeDisabled();
  await chooseAnswer(page,edition.questions[0].answer);
  await page.getByRole('button',{name:'Review round 1',exact:true}).click();
  await expect(page.locator('.outcome')).toContainText('Correct');
  await expect(page.locator('[data-choice]')).toHaveCount(0);
  await expect(page.locator('#progress')).toContainText('Reviewing round 1');
  await page.getByRole('button',{name:'Back to current round',exact:true}).click();
  await expect(page.locator('#progress')).toHaveText('Round 2 of 5');
  await page.reload();
  await expect(page.locator('#progress')).toHaveText('Round 2 of 5');
});

test('Football answer review preserves given-up scores and the completed game', async ({page}) => {
  await page.setViewportSize({width:375,height:667});
  await page.goto('/nfl/?review=1&day=1');
  await dismissInstructions(page);
  await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
  for(let i=0;i<5;i++) {
    await page.getByRole('button',{name:'Give up',exact:true}).click();
    await expect(page.locator('.points-earned')).toContainText(`0 / ${[2,2,2,4,5][i]}`);
    await page.getByRole('button',{name:i===4?'See score':'Next round',exact:true}).click();
  }
  await expect(page.getByRole('heading',{name:'0 / 15',exact:true})).toBeVisible();
  const scores = await page.locator('.result-points').allTextContents();
  await page.getByRole('button',{name:'Review answers',exact:true}).click();await page.locator('[data-review-answer="0"]').click();
  for(let i=0;i<5;i++) {
    await page.getByRole('button',{name:`Review round ${i+1}`,exact:true}).click();
    await expect(page.locator('#progress')).toHaveText(`Reviewing round ${i+1} of 5`);
    await expect(page.locator('.reveal')).toBeVisible();
    await expect(page.locator('[data-choice], #country-guess-form, #commit')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Give up',exact:true})).toHaveCount(0);
  }
  await page.getByRole('button',{name:'Back to score',exact:true}).click();
  expect(await page.locator('.result-points').allTextContents()).toEqual(scores);
  await page.reload();
  await expect(page.getByRole('heading',{name:'0 / 15',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Start over',exact:true})).toHaveCount(0);
});

test.describe('short phone viewport', () => {
  test.use({viewport: {width: 375, height: 500}, isMobile: true, hasTouch: true});

  test('expanding, dragging and entering guesses keep scrolling predictable', async ({page, context}) => {
    await page.goto('/world/?game=RF-001&review=1');
    await dismissInstructions(page);
    await page.getByRole('button', {name: 'Start puzzle'}).tap();

    const more = page.locator('#expand');
    await more.scrollIntoViewIfNeeded();
    const initialTop = (await more.boundingBox()).y;
    await more.tap();
    await expect(page.locator('#extra-countries')).toBeVisible();
    expect((await more.boundingBox()).y).toBeCloseTo(initialTop, 0);
    await more.tap();
    await expect(page.locator('#extra-countries')).toBeHidden();
    expect((await more.boundingBox()).y).toBeCloseTo(initialTop, 0);

    for (let round = 0; round < 3; round++) {
      await page.getByRole('button', {name: 'Give up'}).tap();
      await expect(page.locator('#answer')).toBeInViewport({ratio: 1});
      await page.getByRole('button', {name: 'Next round'}).tap();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    }

    const handles = page.locator('.drag-handle');
    await handles.last().scrollIntoViewIfNeeded();
    const firstCountry = await page.locator('.sort-row').first().getAttribute('data-item');
    const first = await handles.first().boundingBox();
    const last = await handles.last().boundingBox();
    const touch = await context.newCDPSession(page);
    const x = Math.round(first.x + first.width / 2);
    const startY = Math.round(first.y + first.height / 2);
    const endY = Math.round(last.y + last.height * .85);
    await touch.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y: startY}]});
    for (let step = 1; step <= 8; step++) {
      const y = Math.round(startY + (endY - startY) * step / 8);
      await touch.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x, y}]});
    }
    await touch.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await touch.detach();
    await expect(page.locator('.sort-row').last()).toHaveAttribute('data-item', firstCountry);
    await expect(page.locator('.is-dragging')).toHaveCount(0);
    const [firstPlace, secondPlace, thirdPlace, fourthPlace] = correctRankingOrder(edition.questions[4].rows);
    await arrangeRanking(page, [firstPlace, secondPlace, fourthPlace, thirdPlace]);
    // The drag above used raw CDP touch events. Use a normal activation here so
    // Playwright doesn't stack a second synthetic touch sequence on that session.
    await page.getByRole('button', {name: 'Submit ranking'}).click();
    expect(await page.locator('[data-score-counter]').textContent()).toBe('3');
    await expect(page.getByRole('status')).toHaveText('5 of 6 pairs in the right order.');
    await expect(page.locator('.points-earned')).toContainText('3 / 4 points');
    await expect(page.getByText('Partial credit for each pair in the right order.')).toBeInViewport({ratio: 1});
    await expect(page.locator('.ranking-result.right')).toHaveCount(2);
    await expect(page.locator('#answer')).toBeInViewport({ratio: 1});
    await page.getByRole('button', {name: 'Next round'}).click();

    const input = page.getByRole('combobox', {name: 'Guess a country'});
    const menu = page.getByRole('listbox', {name: 'Country suggestions'});
    await input.fill('uni');
    await expect(menu).toBeInViewport({ratio: 1});
    await page.setViewportSize({width: 320, height: 330});
    await input.scrollIntoViewIfNeeded();
    await expect(menu).toBeInViewport({ratio: 1});

    const pageTop = await page.evaluate(() => scrollY);
    await input.press('ArrowUp');
    await expect(menu.getByRole('option', {selected: true})).toHaveText(/Tunisia/);
    expect(await menu.evaluate(list => list.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBe(pageTop);

    await input.fill('China');
    const originalInput = await input.elementHandle();
    await menu.getByRole('option', {name: 'China', exact: true}).click();
    await expect(input).toBeFocused();
    expect(await originalInput.evaluate(field => field === document.activeElement)).toBe(true);
    await expect(page.locator('#guess-help')).toContainText('4 guesses left');
    await expect(page.getByRole('status')).toHaveText('China is #1 · 1 found.');
    await expect(page.locator('.country-board .country-answer').first()).toBeInViewport({ratio: 1});

    await page.getByRole('button', {name: 'Give up'}).click();
    await expect(page.locator('#answer')).toBeInViewport({ratio: 1});
    await page.getByRole('button', {name: 'See score'}).click();
    await expect(page.getByRole('heading', {name: /\/ 15/})).toBeInViewport({ratio: 1});
    await expect(page.locator('.result-row').filter({hasText: edition.questions[4].answer})).toContainText('5 of 6 pairs in the right order.');
    await expect(page.getByRole('button', {name: 'Share score'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});

for (const size of [9, 10]) {
  test(`country board preserves all ${size} answers before and after give-up`, async ({page}) => {
    const payload = structuredClone(edition);
    payload.questions[3].boardLimit = size;
    await page.route('**/content/editions/RF-001.json', route => route.fulfill({json: payload}));
    await page.setViewportSize({width: 390, height: 844});
    await page.goto('/world/?game=RF-001&review=1');
    await dismissInstructions(page);
    await page.getByRole('button', {name: 'Start puzzle'}).click();
    for (let round = 0; round < 4; round++) {
      await page.getByRole('button', {name: 'Give up', exact: true}).click();
      await page.getByRole('button', {name: 'Next round'}).click();
    }
    await expect(page.getByRole('heading', {name: `Find up to 5 of ${size} countries`})).toBeVisible();
    await expect(page.locator('.country-board > li')).toHaveCount(size);
    await page.getByRole('button', {name: 'Give up', exact: true}).click();
    await expect(page.locator('.country-board > li')).toHaveCount(size);
    await expect(page.locator('.country-board .country-slot')).toHaveCount(0, {timeout: 6000});
    const help = page.getByRole('button', {name: 'How to play'});
    expect(await help.evaluate(el => getComputedStyle(el).position)).toBe('static');
    await help.click();
    await expect(page.locator('#how-to-play-dialog')).toBeVisible();
  });
}

test('board Enter accepts a unique prefix but never spends a guess on unresolved input',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/world/?game=RF-001&review=1');await dismissInstructions(page);await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<4;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();await page.getByRole('button',{name:'Next round',exact:true}).click();}
 const input=page.getByRole('combobox',{name:'Guess a country'}),remaining=page.locator('#guess-help');
 for(const query of ['United','Untied States','zzzzzz']){await input.fill(query);await input.press('Enter');await expect(remaining).toContainText('5 guesses left');await expect(page.locator('.guess-status')).toContainText('No guess used');}
 await input.fill('United');await input.blur();await page.locator('#country-guess-form button').click();await expect(page.locator('[data-country-suggestion]').first()).toBeVisible();await expect(remaining).toContainText('5 guesses left');
 await input.fill('United Sta');await input.press('Enter');await expect(remaining).toContainText('4 guesses left');await expect(page.locator('.country-board')).toContainText('United States');
 await input.fill('United States');await input.press('Enter');await expect(remaining).toContainText('4 guesses left');await expect(page.locator('.guess-status')).toContainText('already tried');
 await input.fill('Zambia');await input.press('Enter');await expect(remaining).toContainText('3 guesses left');
});

test('submitted answers keep Next round visible in a short phone viewport',async({page})=>{
 await page.setViewportSize({width:390,height:500});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/world/?game=RF-001&review=1');await dismissInstructions(page);await page.getByRole('button',{name:'Start puzzle',exact:true}).click();
 for(let i=0;i<5;i++){await page.getByRole('button',{name:'Give up',exact:true}).click();const next=page.locator('#next');const box=await next.boundingBox();expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(500);await next.click();}
});

test('shared instructions show once while each game retains its help button',async({page})=>{
 await page.goto('/world/?game=RF-001&review=1');await expect(page.locator('#how-to-play-dialog')).toBeVisible();await page.getByRole('button',{name:'Got it',exact:true}).click();
 for(const url of ['/nfl/?review=1&day=1','/pop/?review=1','/mlb/?review=1&day=1']){await page.goto(url);await expect(page.getByRole('button',{name:'Start puzzle',exact:true})).toBeVisible();await expect(page.locator('#how-to-play-dialog')).not.toBeVisible();await page.getByRole('button',{name:'How to play',exact:true}).click();await expect(page.locator('#how-to-play-dialog')).toBeVisible();await page.getByRole('button',{name:'Got it',exact:true}).click();}
});
