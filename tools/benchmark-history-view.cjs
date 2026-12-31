// Run from the checkout under test. No account, browser, or network access.
const assert = require('node:assert/strict');
const path = require('node:path');
const games = require(path.resolve('dist/games'));
const history = require(path.resolve('dist/history'));
const date = games.pacificDate();
const selections = games.definitions.map(g => ({...g, date, status: 'available', edition: 'new', storageKey:'new-' + g.id}));
global.GoFigureSocial = {user:{id:'fixture'}, results:{}};
global.GoFigureDailySelection = {
  read: () => ({locked:true, games:['nfl','mlb','pop','history']}),
  isScored: game => ['nfl','mlb','pop','history'].includes(game)
};
function fixture(size) {
  const records = {};
  for(let i=0;i<size;i++){
    const game=['nfl','mlb','pop','history'][i%4];
    const day=new Date(Date.parse(date)-86400000*(1+Math.floor(i/4))).toISOString().slice(0,10);
    const release=game+':'+day;
    records[release]={game,release,edition:['NFL','MLB','POP','HIS'][i%4]+'-'+(10000+i),date:day,completedAt:day+'T20:00:00Z',score:10};
  }
  const raw=JSON.stringify({version:1,records});
  return {length:1,key:()=>history.STORAGE_KEY,getItem:k=>k===history.STORAGE_KEY?raw:null};
}
function exercise(storage) {
  games.syncHistory(selections,{storage});
  const summary=games.dailySummary(selections,{storage});
  const html=games.cards(selections.slice(0,4),{storage})+games.cards(selections.slice(4),{storage});
  const streak=history.streak(storage);
  return [summary,html,streak];
}
const median = a => a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
for(const size of [20,600,1200,2400]) {
  let cold=[],warm=[];
  for(let trial=0;trial<8;trial++) {
    const store=fixture(size);
    const t0=performance.now();
    const first=exercise(store);
    const t1=performance.now();
    const next=exercise(store);
    const t2=performance.now();
    assert.deepEqual(first,next);
    assert.equal(first[2].best,size/4);
    if(trial){cold.push(t1-t0);warm.push(t2-t1);}
  }
  console.log({size, coldMs: +median(cold).toFixed(3), warmMs: +median(warm).toFixed(3)});
}
