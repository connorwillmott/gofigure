const test = require('node:test');
const assert = require('node:assert/strict');
const scoring = require('../dist/scoring.js');
const stateApi = require('../dist/state.js');
const {progress} = require('../dist/games.js');

const freshRound = (options = ['A', 'B', 'C', 'D']) => ({options, guesses: [], score: null});
const submit = (round, selection, roundIndex = 0, scoringVersion = 2) =>
  scoring.submitChoice({round, selection, roundIndex, scoringVersion, answer: round.options.at(-1)});

for (let index = 0; index < 3; index++) {
  test(`round ${index + 1}: first-try correct earns two; finished answers cannot change`, () => {
    const r = freshRound();
    assert.equal(submit(r, 'D', index), true);
    assert.equal(r.score, 2);
    assert.equal(r.solved, true);
    assert.equal(submit(r, 'A', index), false);
    assert.deepEqual(r.choiceAttempts, ['D']);
    assert.equal(r.score, 2);
  });

  test(`round ${index + 1}: first miss stays unanswered; second correct earns one`, () => {
    const r = freshRound();
    submit(r, 'A', index);
    assert.equal(r.score, null);
    assert.equal(submit(r, 'A', index), false, 'duplicate taps cannot use the second attempt');
    assert.equal(submit(r, 'not an option', index), false);
    assert.equal(r.choiceAttempts.length, 1);
    const restored = JSON.parse(JSON.stringify(r));
    submit(restored, 'D', index);
    assert.equal(restored.score, 1);
    assert.equal(restored.solved, true);
    assert.equal(restored.outcome, 'Correct on second try');
  });

  test(`round ${index + 1}: two misses earn zero; no third attempt`, () => {
    const r = freshRound();
    submit(r, 'A', index);
    submit(r, 'B', index);
    assert.equal(r.score, 0);
    assert.equal(r.solved, false);
    assert.equal(submit(r, 'D', index), false);
    assert.deepEqual(r.choiceAttempts, ['A', 'B']);
  });
}

test('odd-one-out numeric options follow the same attempt rules', () => {
  const r = freshRound([0, 1, 2, 3, 'odd-out']);
  submit(r, 0, 2);
  assert.equal(r.score, null);
  submit(r, 'odd-out', 2);
  assert.equal(r.score, 1);
});

test('give-up after a miss stays at zero and cannot be changed', () => {
  const r = freshRound();
  submit(r, 'A');
  Object.assign(r, {score: 0, solved: false, outcome: 'Gave up'});
  assert.equal(submit(r, 'D'), false);
  assert.equal(r.score, 0);
});

test('old games retain one-attempt rules and their original round maximums', () => {
  for (let index = 0; index < 3; index++) {
    const wrong = freshRound(), correct = freshRound();
    submit(wrong, 'A', index, 1);
    assert.equal(wrong.score, 0);
    assert.equal(submit(wrong, 'D', index, 1), false);
    submit(correct, 'D', index, 1);
    assert.equal(correct.score, index + 1);
  }
});

test('fresh games store their scoring rules; home understands both scoring versions', () => {
  const fresh = stateApi.createFreshState([1,2,3,4,5], freshRound);
  assert.equal(fresh.scoringVersion, 2);
  const completed = (scores, scoringVersion) => ({scoringVersion, index: 5,
    rounds: scores.map(score => ({guesses: [], score}))});
  assert.deepEqual(progress(completed([2,2,2,4,5], 2)), {status: 'played', score: 15});
  assert.deepEqual(progress(completed([1,1,1,4,5], 2)), {status: 'played', score: 12});
  assert.deepEqual(progress(completed([1,2,3,4,5], 1)), {status: 'played', score: 15});
  assert.equal(progress(completed([2,2,3,4,5], 2)).status, 'new');
});
