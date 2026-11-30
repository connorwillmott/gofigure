(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GoFigureScoring = api;
})(typeof globalThis === "undefined" ? this : globalThis, function() {
  const POINTS_BY_ROUND = Object.freeze([1, 2, 3, 4, 5]);
  const MAX_GAME_POINTS = POINTS_BY_ROUND.reduce((sum, points) => sum + points, 0);
  const maxPointsForRound = index => POINTS_BY_ROUND[index] || 0;
  const roundPoints = round => Number.isFinite(round?.score) ? round.score : 0;

  function scoreFreeForm(roundIndex, converted, wrongGuesses = 0) {
    const maximum = maxPointsForRound(roundIndex);
    const cap = converted ? Math.min(2, maximum) : maximum;
    const remaining = Math.max(0, maximum - Math.max(0, wrongGuesses));
    return Math.min(cap, remaining);
  }

  function scoreChoice(roundIndex, solved, converted = false, wrongGuesses = 0) {
    return solved ? scoreFreeForm(roundIndex, converted, wrongGuesses) : 0;
  }

  function scoreCountryBoard(roundIndex, hits) {
    return Math.min(maxPointsForRound(roundIndex), Math.max(0, Number(hits) || 0));
  }

  return {POINTS_BY_ROUND, MAX_GAME_POINTS, maxPointsForRound, roundPoints, scoreFreeForm, scoreChoice, scoreCountryBoard};
});
