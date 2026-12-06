(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GoFigureScoring = api;
})(typeof globalThis === "undefined" ? this : globalThis, function() {
  const POINTS_BY_ROUND = Object.freeze([2, 2, 2, 4, 5]);
  const LEGACY_POINTS_BY_ROUND = Object.freeze([1, 2, 3, 4, 5]);
  const MAX_GAME_POINTS = POINTS_BY_ROUND.reduce((sum, points) => sum + points, 0);
  const maxPointsForRound = (index, scoringVersion = 2) => (scoringVersion === 2 ? POINTS_BY_ROUND : LEGACY_POINTS_BY_ROUND)[index] || 0;
  const roundPoints = round => Number.isFinite(round?.score) ? round.score : 0;

  function scoreFreeForm(roundIndex, converted, wrongGuesses = 0, scoringVersion = 2) {
    const maximum = maxPointsForRound(roundIndex, scoringVersion);
    const cap = converted ? Math.min(2, maximum) : maximum;
    const remaining = Math.max(0, maximum - Math.max(0, wrongGuesses));
    return Math.min(cap, remaining);
  }

  function scoreChoice(roundIndex, solved, converted = false, wrongGuesses = 0, scoringVersion = 2) {
    return solved ? scoreFreeForm(roundIndex, converted, wrongGuesses, scoringVersion) : 0;
  }

  // Store the attempt before rendering, so reloads and repeated taps cannot
  // restore an eliminated option or award points more than once.
  function submitChoice({round, roundIndex, selection, answer, scoringVersion = 2}) {
    if (round.score !== null) return false;
    const attempts = round.choiceAttempts || [];
    if (!round.options.includes(selection) || attempts.includes(selection)) return false;
    const secondChance = scoringVersion === 2 && roundIndex < 3;
    if (secondChance && attempts.length >= 2) return false;
    round.choiceAttempts = [...attempts, selection];
    round.solved = selection === answer;
    round.score = round.solved
      ? scoreChoice(roundIndex, true, round.converted, secondChance ? attempts.length : round.guesses.length, scoringVersion)
      : secondChance && attempts.length === 0 ? null : 0;
    if (round.score !== null) round.outcome = round.solved ? (secondChance && attempts.length ? "Correct on second try" : round.converted ? "Correct with choices" : "Correct") : "Incorrect";
    return true;
  }

  function scoreCountryBoard(roundIndex, hits) {
    return Math.min(maxPointsForRound(roundIndex), Math.max(0, Number(hits) || 0));
  }

  return {POINTS_BY_ROUND, LEGACY_POINTS_BY_ROUND, MAX_GAME_POINTS, maxPointsForRound, roundPoints, scoreFreeForm, scoreChoice, submitChoice, scoreCountryBoard};
});
