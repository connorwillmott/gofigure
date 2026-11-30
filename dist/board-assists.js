(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GoFigureBoardAssists = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function() {
  const TYPES = Object.freeze(['shortlist', 'continents', 'reveal']);
  const cost = round => TYPES.filter(type => round.assistUsed?.[type] === true).length;
  const score = round => Math.max(0, Math.min(5, new Set(round.hits || []).size) - cost(round));
  function use(round, type, boardLimit) {
    if (!TYPES.includes(type) || round.score !== null || round.assistUsed?.[type]) return false;
    if (type === 'reveal') {
      const index = Array.from({length:boardLimit}, (_, i) => i).find(i => !(round.hits || []).includes(i) && !(round.revealed || []).includes(i));
      if (index === undefined) return false;
      round.revealed = [...(round.revealed || []), index];
    }
    round.assistUsed ||= {};
    round.assistUsed[type] = true;
    return true;
  }
  function missFeedback(data, code, boardLimit, fallback = 'Not on the board.') {
    const entry = data?.countries?.[code];
    return entry ? `${entry.name} is #${entry.rank} — outside the top ${boardLimit}.` : fallback;
  }
  return {TYPES, cost, score, use, missFeedback};
});
