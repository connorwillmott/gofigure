// Football has an independent Pacific-time calendar from the country game.
window.GoFigureCatalog = (async () => {
  const read = async file => {
    const response = await fetch(`/nfl/${file}`, {cache: "no-cache"});
    if (!response.ok) throw new Error(`Couldn't load ${file} (${response.status})`);
    return response.json();
  };
  const query = new URLSearchParams(location.search);
  const localReview = ["localhost", "127.0.0.1"].includes(location.hostname) && query.get("review") === "1";
  const schedule = await read(localReview ? "review-schedule.json" : "schedule.json");
  const requestedDay = localReview && /^\d+$/.test(query.get("day") || "") ? Number(query.get("day")) : null;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: schedule.timeZone,
    year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const release = requestedDay
    ? schedule.releases.find(item => item.day === requestedDay)
    : schedule.releases.find(item => item.date === today);
  if (!release) {
    document.querySelector("#game").innerHTML = '<section class="welcome"><h2>Today’s Football game is not scheduled yet</h2><p>Check back soon for the next edition.</p></section>';
    return {manifest: {releaseSchedule: schedule.releases}, sport: "football", edition: null, gameDate: today, payload: null};
  }
  const payload = await read(release.file);
  if (!Array.isArray(payload.guessNames) || !payload.guessNames.length) {
    payload.guessNames = await read(payload.playerCatalog || (payload.entity === "team" ? "teams.json" : "players.json"));
  }
  return {
    manifest: {releaseSchedule: schedule.releases.map(({id, date}) => ({edition: id, date}))},
    sport: "football",
    edition: release.id,
    gameDate: release.date,
    themeLabel: release.themeLabel,
    payload,
    shareReferral: false
  };
})().catch(error => {
  if (!window.GoFigureUrlContext?.reviewMode) window.GoFigureAnalytics?.track("game_load_failed", {game_id: "nfl", stage: "catalog", reason: error?.name === "TypeError" ? "network" : "service", will_retry: false});
  console.error("Go Figure Football could not load:", error);
  document.querySelector("#game").innerHTML = '<p role="alert">The Football puzzle couldn’t load. Check your connection and reload.</p>';
  return {payload: null};
});
