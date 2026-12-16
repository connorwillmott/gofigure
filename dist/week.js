// Load the daily catalog index, then fetch only the selected game's content.
window.GoFigureCatalog = (async () => {
  const getJSON = async url => {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
    return response.json();
  };
  const urlContext = window.GoFigureUrlContext || (() => {
    const query = new URLSearchParams(location.search);
    const isLocalReviewHost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    const reviewMode = isLocalReviewHost && query.get("review") === "1";
    if (!reviewMode && location.search) history.replaceState(null, "", `${location.pathname || "/"}${location.hash}`);
    return {
      reviewMode,
      requested: reviewMode ? query.get("game") : null,
      shareReferral: query.get("ref") === "scorecard"
    };
  })();
  const {reviewMode, requested, shareReferral} = urlContext;
  const manifest = await getJSON("/content/manifest.json");
  const editions = [...(manifest.editions || []), ...(manifest.themeEditions || [])];
  if (!editions.length) throw new Error("The daily game catalog is empty.");
  const pacificDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: manifest.timeZone || "America/Los_Angeles",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const firstDay = Date.parse(`${manifest.cycleStartDate}T00:00:00Z`);
  const currentDay = Date.parse(`${pacificDate}T00:00:00Z`);
  const dayIndex = Math.floor((currentDay - firstDay) / 86400000);
  const selectedEntry = editions.find(item => item.id === requested);
  const useReleaseSchedule = !!manifest.releaseStartDate && pacificDate >= manifest.releaseStartDate;
  let scheduledEntry = null;
  if (useReleaseSchedule) {
    const release = (manifest.releaseSchedule || []).find(item => item.date === pacificDate);
    if (release) scheduledEntry = editions.find(item => item.id === release.edition) || null;
  }
  const legacyEntry = dayIndex >= 0 && dayIndex < editions.length ? editions[dayIndex] : null;
  const defaultEntry = useReleaseSchedule ? scheduledEntry : legacyEntry;
  const edition = requested === "playtest" ? "playtest" : selectedEntry?.id || defaultEntry?.id || null;
  const file = edition === "playtest" ? manifest.playtestFile : (selectedEntry || defaultEntry)?.file;
  if (!file) {
    document.querySelector("#game").innerHTML = '<section class="welcome"><h2>Today’s game is not scheduled yet</h2><p>We’re lining up the next approved edition. Please check back soon.</p></section>';
    return { manifest, edition: null, gameDate: pacificDate, payload: null, editionIds: editions.map(item => item.id), shareReferral: false };
  }
  const payload = await getJSON(`/content/${file}`);
  return {
    manifest,
    edition,
    gameDate: pacificDate,
    payload,
    editionIds: editions.map(item => item.id),
    shareReferral
  };
})().catch(error => {
  if (!window.GoFigureUrlContext?.reviewMode) window.GoFigureAnalytics?.track("game_load_failed", {game_id: "country", stage: "catalog", reason: error?.name === "TypeError" ? "network" : "service", will_retry: false});
  console.error("Go Figure catalog could not load:", error);
  const game = document.querySelector("#game");
  game.innerHTML = '<p role="alert">Today’s puzzle could not load. Check your connection and reload the page.</p>';
  throw error;
});
