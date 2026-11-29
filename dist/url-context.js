// Strip public query parameters before any app script can use them as navigation state.
(() => {
  const query = new URLSearchParams(location.search);
  const isLocalReviewHost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  const reviewMode = isLocalReviewHost && query.get("review") === "1";
  window.GoFigureUrlContext = {
    reviewMode,
    requested: reviewMode ? query.get("game") : null,
    shareReferral: query.get("ref") === "scorecard"
  };
  if (!reviewMode && location.search) {
    window.history.replaceState(null, "", `${location.pathname || "/"}${location.hash}`);
  }
})();
