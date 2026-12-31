// From the candidate checkout run node tools/benchmark-leaderboard-rows.cjs [base checkout].
const path = require('node:path');
const assert = require('node:assert/strict');
const scores = require(path.resolve(process.argv[2] || '.', 'dist/leaderboard-scores.js'));
const avatars = require('../dist/avatars');
const data = {start:'2026-12-23', end:'2026-12-23', possible:60};
for (const count of [5, 21, 201]) {
  const rows = Array.from({length:count}, (_,i) => ({
    name:'Test '+i, rank:i+1, points:40, played:4,
    games:['country','nfl','pop','mlb'].map(game => ({game, points:10, played:1, possible:15}))
  }));
  // The expanded home preview calls both helpers per row. Includes score
  // disclosure and fallback avatar markup, excludes DOM work and layout.
  function render() {
    return rows.map((row,index) => {
      const rank = scores.rank(row,{scope:'friends', day:'today', data});
      const view = scores.viewKey('friends','all','today',data);
      const part = scores.score(row,{possible:60,prefix:'preview',index,view});
      return rank + avatars.render(null,row.name) + part.value + part.details;
    });
  }
  const expected = render();
  const samples = [];
  for (let i=0; i<20; i++) {
    const start = performance.now();
    const markup = render();
    if (i>=5) samples.push(performance.now()-start);
    assert.deepEqual(markup,expected);
  }
  console.log(count, 'rows, median ms', samples.sort((a,b)=>a-b)[7].toFixed(3));
}
