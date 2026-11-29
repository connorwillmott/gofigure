// Load the daily catalog index, then fetch only the selected game's content.
window.GoFigureCatalog = (async () => {
  const game = document.querySelector("#game");
  game.textContent = "Loading today’s puzzle…";
  const getJSON = async url => {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
    return response.json();
  };
  const manifest = await getJSON("./content/manifest.json");
  const editions = manifest.editions || [];
  if (!editions.length) throw new Error("The daily game catalog is empty.");
  const pacificDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: manifest.timeZone || "America/Los_Angeles",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const firstDay = Date.parse(`${manifest.cycleStartDate}T00:00:00Z`);
  const currentDay = Date.parse(`${pacificDate}T00:00:00Z`);
  const dayIndex = Math.floor((currentDay - firstDay) / 86400000);
  const requested = new URLSearchParams(location.search).get("game");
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
    return { manifest, edition: null, gameDate: pacificDate, payload: null, demo: null, editionIds: editions.map(item => item.id), shareReferral: false };
  }
  let firstVisit = false;
  try { firstVisit = localStorage.getItem("go-figure-demo-seen-v1") !== "1"; } catch {}
  const [payload, demo] = await Promise.all([
    getJSON(`./content/${file}`),
    firstVisit ? getJSON(`./content/${manifest.demoFile || "demo.json"}`) : Promise.resolve(null)
  ]);
  return {
    manifest,
    edition,
    gameDate: pacificDate,
    payload,
    demo,
    editionIds: editions.map(item => item.id),
    shareReferral: new URLSearchParams(location.search).get("ref") === "scorecard"
  };
})().catch(error => {
  console.error("Go Figure catalog could not load:", error);
  const game = document.querySelector("#game");
  game.innerHTML = '<p role="alert">Today’s puzzle could not load. Check your connection and reload the page.</p>';
  throw error;
});
