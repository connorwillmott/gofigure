const {test}=require('node:test'),assert=require('node:assert/strict');const api=require('../dist/games.js');
for(const [game,name,route]of [['country','World','world'],['pop','Pop Culture','pop'],['nfl','NFL','nfl'],['mlb','MLB','mlb']])test(`${name} shares the same title/date/score/results format and its own URL`,()=>{
 const rounds=[{score:2,solved:true},{score:1,solved:true},{score:0},{score:3},{score:5}];
 const options={game,date:'2026-12-08',theme:'Today’s theme',rounds};
 const text=api.gameShareText(options);
 assert.deepEqual(text.split('\n'),[`Go Figure: ${name} · Dec 8, 2026`,'Today’s theme','I scored 11/15. Can you beat me?','🟩 🟨 ❌ 🟨 🟩',`https://playgofigure.com/${route}/?ref=scorecard`]);
 assert.equal(api.gameShareText({...options,rounds:rounds.map(r=>({...r,solved:false}))}),text);
 assert.doesNotMatch(text,/RF-|NFL-\d|MLB-\d|game=|day=/);
});
test('legacy completed games retain their original round caps when shared',()=>{
 const text=api.gameShareText({game:'country',date:'2026-12-08',rounds:[1,2,3,4,5].map(score=>({score})),pointsByRound:[1,2,3,4,5]});assert.match(text,/15\/15/);assert.match(text,/🟩 🟩 🟩 🟩 🟩/);
});
test('all-game shares use the same public game names and date',()=>{
 const games=api.definitions.map(g=>({...g,name:'old internal label',status:'played',score:11}));const text=api.dailyShareText({games,points:44,possible:60},'2026-12-08');assert.match(text,/^Go Figure · Dec 8, 2026/);for(const name of ['World','Pop Culture','NFL','MLB'])assert.ok(text.includes(name+': 11/15'));assert.ok(text.endsWith('https://playgofigure.com/?ref=scorecard'));
});
