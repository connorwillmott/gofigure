(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GoFigureState = api;
})(typeof globalThis === "undefined" ? this : globalThis, function() {
  function createFreshState(puzzles, startRound) {
    return {version: 5, scoringVersion: 2, index: 0, rounds: puzzles.map(startRound)};
  }

  function restoreSavedState({storage, storageKey, previousKeys, edition, puzzles, startRound, rankingIndices, maxPointsForRound, scoreCountryBoard}) {
    let previousKey = null;
    try {
      let raw = storage.getItem(storageKey);
      if (!raw) for (const oldKey of previousKeys) {
        raw = storage.getItem(oldKey);
        if (raw) { previousKey = oldKey; break; }
      }
      const saved = JSON.parse(raw);
      if (!(saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.index <= puzzles.length && Array.isArray(saved.rounds) && saved.rounds.length === puzzles.length && saved.rounds.every(round => Array.isArray(round.guesses) && [null, 0, 1, 2, 3, 4, 5].includes(round.score)))) return null;

      const needsScoringMigration = saved.version !== 5;
      // Games already started keep their original rules and earned scores.
      saved.scoringVersion = saved.scoringVersion === 2 ? 2 : 1;
      if (!saved.version) {
        for (const round of saved.rounds) {
          round.solved = round.score > 0;
          if (round.solved) round.score += 2;
        }
        saved.version = 2;
      }
      for (const round of saved.rounds) delete round.hintsUsed;
      for (const round of saved.rounds) if (round.outcome === "Gave up" && round.score === null) round.score = 0;
      saved.version = 5;
      if (previousKey === `go-figure-country-v3-${edition}`) {
        [saved.rounds[3], saved.rounds[4]] = [saved.rounds[4], saved.rounds[3]];
        if (saved.index === 4) saved.index = 3;
        saved.analyticsCompleted = false;
        try { storage.setItem(storageKey, JSON.stringify(saved)); } catch {}
      } else if (previousKey === `go-figure-country-v2-${edition}` || previousKey === `go-figure-country-v1-${edition}`) {
        saved.rounds = [...saved.rounds.slice(0, 2), ...puzzles.slice(2).map(startRound)];
        saved.index = Math.min(saved.index, 2);
        saved.analyticsCompleted = false;
      }
      if (needsScoringMigration || previousKey) {
        for (const [index, round] of saved.rounds.entries()) {
          if (round.score === null) continue;
          const wasGivenUp = round.outcome === "Gave up";
          if (index < 3) {
            round.score = round.solved ? maxPointsForRound(index, saved.scoringVersion) : 0;
            if (!wasGivenUp) round.outcome = round.solved ? "Correct" : "Incorrect";
          } else if (index === 3) {
            const submitted = round.submittedOrder || round.order;
            const correct = rankingIndices(puzzles[3]);
            const right = Array.isArray(submitted) ? submitted.reduce((count, rowIndex, position) => count + (rowIndex === correct[position] ? 1 : 0), 0) : 0;
            round.score = wasGivenUp ? 0 : right;
            round.solved = round.score === maxPointsForRound(index, saved.scoringVersion);
            if (!wasGivenUp) round.outcome = round.solved ? "Correct" : round.score ? "Partial credit" : "Incorrect";
            round.pairReport = `${round.score} of ${correct.length} countries in the right position.`;
          } else {
            round.score = scoreCountryBoard(index, Array.isArray(round.hits) ? round.hits.length : round.score);
            round.solved = round.score === maxPointsForRound(index, saved.scoringVersion);
            if (!wasGivenUp) round.outcome = round.solved ? "Five hits" : round.score ? "Partial credit" : "Incorrect";
            round.pairReport = `You found ${round.score} of ${puzzles[index].boardLimit} countries on the board.`;
          }
        }
        try { storage.setItem(storageKey, JSON.stringify(saved)); } catch {}
      }
      return saved;
    } catch {
      return null;
    }
  }

  return {createFreshState, restoreSavedState};
});
