// The pilot picker keeps each test edition available at a stable link.
window.GoFigureCatalog = (async () => {
  const read = async file => {
    const response = await fetch(`/nfl/${file}`, {cache: "no-cache"});
    if (!response.ok) throw new Error(`Couldn't load ${file} (${response.status})`);
    return response.json();
  };
  const themes = await read("pilot.json");
  const requested = new URLSearchParams(location.search).get("day");
  const requestedDay = /^\d+$/.test(requested || "") ? Number(requested) : 1;
  const pilotDay = requestedDay >= 1 && requestedDay <= themes.length ? requestedDay : 1;
  const payload = await read(`day-${pilotDay}.json`);
  payload.guessNames = await read(payload.entity === "team" ? "teams.json" : "players.json");
  const select = document.querySelector("#football-day");
  for (const [index, theme] of themes.entries()) {
    const day = index + 1;
    select.add(new Option(`Day ${day} · ${theme}`, day, false, day === pilotDay));
  }
  select.onchange = () => location.assign(`/nfl/?day=${select.value}`);
  select.disabled = false;
  return {manifest: {}, sport: "football", edition: `NFL-${pilotDay}`, pilotDay, payload};
})().catch(error => {
  console.error("Go Figure Football could not load:", error);
  document.querySelector("#game").innerHTML = '<p role="alert">The Football puzzle couldn’t load. Check your connection and reload.</p>';
  return {payload: null};
});
