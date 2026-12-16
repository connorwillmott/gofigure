// History has its own immutable, Pacific-midnight daily calendar.
window.GoFigureCatalog = (async () => {
  const read = async file => {
    const response = await fetch(`/history/${file}`, {cache: 'no-cache'});
    if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`);
    return response.json();
  };
  const schedule = await read('schedule.json');
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: schedule.timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  const release = schedule.releases.find(item => item.date === today);
  const manifest = {releaseSchedule: schedule.releases.map(({edition,date}) => ({edition,date})),timeZone:schedule.timeZone};
  if (!release) {
    document.querySelector('#game').innerHTML = '<section class="welcome"><h2>Today’s History game is not scheduled yet</h2><p>Check back soon for the next daily puzzle.</p></section>';
    return {manifest,sport:'pop-culture',gameId:'history',gameName:'History',introArt:'/history/intro.svg',introAlt:'History illustration',edition:null,gameDate:today,payload:null};
  }
  const payload = await read(release.file);
  if (payload.id !== release.edition) throw new Error('The scheduled edition does not match its game data.');
  return {manifest,sport:'pop-culture',gameId:'history',gameName:'History',introArt:'/history/intro.svg',introAlt:'History illustration',edition:payload.id,gameDate:release.date,payload,shareReferral:!!window.GoFigureUrlContext?.shareReferral};
})().catch(error => {
  if (!window.GoFigureUrlContext?.reviewMode) window.GoFigureAnalytics?.track("game_load_failed", {game_id: "history", stage: "catalog", reason: error?.name === "TypeError" ? "network" : "service", will_retry: false});
  console.error('Go Figure History could not load:',error);
  document.querySelector('#game').innerHTML = '<p role="alert">The History puzzle couldn’t load. Check your connection and reload.</p>';
  return {payload:null};
});
