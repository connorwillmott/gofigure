(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GoFigureBoardAssists = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function() {
  function missFeedback(data, code, boardLimit, fallback = 'Not on the board.') {
    const entry = data?.countries?.[code];
    return entry ? `${entry.name} is #${entry.rank} — outside the top ${boardLimit}.` : fallback;
  }
  return {missFeedback};
});
