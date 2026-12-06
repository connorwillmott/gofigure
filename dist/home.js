(()=>{const api=window.GoFigureGames,container=document.querySelector('#daily-games');let refreshing=false,shownDate;
async function refresh(){if(refreshing)return;refreshing=true;try{const focused=container.contains(document.activeElement)?document.activeElement.dataset.gameId:null;const games=await api.loadDailyGames();shownDate=api.pacificDate();container.innerHTML=api.cards(games);if(focused)container.querySelector(`[data-game-id="${focused}"]`)?.focus({preventScroll:true});document.querySelector('#today').textContent=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'long',month:'short',day:'numeric'}).format(new Date());api.bindTracking(container,'home');}finally{refreshing=false;}}
container.style.setProperty('--game-count',api.definitions.length);
container.innerHTML=api.cards(api.definitions.map(game=>({...game,status:'loading'})));
refresh();window.GoFigureAnalytics?.track('hub_opened',{date:api.pacificDate()});
window.addEventListener('storage',refresh);window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});setInterval(()=>{if(!document.hidden&&api.pacificDate()!==shownDate)refresh();},60000);
})();
