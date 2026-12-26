const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {release,fingerprint}=require('../lib/social/catalog'),answers=require('../dist/answer-catalogs'),text=require('../dist/text');
function pool(p,game){const aliases=new Map();for(const[a,t]of Object.entries(p.aliases||{})){const k=text.normalize(t);if(!aliases.has(k))aliases.set(k,[]);aliases.get(k).push(a);}return answers.namesFor(p,game).map(name=>({name,aliases:aliases.get(text.normalize(name))||[]}));}
for(const game of ['nfl','mlb'])test(`${game}: every scheduled player board searches the shared league-wide catalog without altering payloads`,()=>{
 const schedule=JSON.parse(fs.readFileSync('dist/'+game+'/schedule.json')),global=require('../dist/'+game+'/player-search'),keys=new Set(global.map(text.normalize));assert.ok(global.length>9000);assert.equal(keys.size,global.length);
 for(const row of schedule.releases){const p=structuredClone(release(game,row.date).payload);if(!Array.isArray(p.guessNames)||!p.guessNames.length)p.guessNames=JSON.parse(fs.readFileSync('dist/'+game+'/'+(p.playerCatalog||(p.entity==='team'?'teams.json':'players.json'))));const before=JSON.stringify(p),hash=fingerprint(p,game),names=answers.namesFor(p,game),set=new Set(names.map(text.normalize)),aliasKeys=new Set(Object.keys(p.aliases||{}).map(text.normalize));
  assert.equal(answers.enabled(p,game),true,p.id);
  if(p.entity==='player'){assert.ok(names.length>9000,p.id);for(const n of global){const k=text.normalize(n);assert.ok(set.has(k)||aliasKeys.has(k),p.id+' missing '+n);}}
  else{assert.ok(['team','coach','manager','college'].includes(p.entity));assert.deepEqual(names,p.guessNames);}
  for(const correct of p.questions[4].rows.slice(0,p.questions[4].boardLimit))assert.ok(set.has(text.normalize(correct[1])),p.id+' missing board name '+correct[1]);
  assert.equal(JSON.stringify(p),before);assert.equal(fingerprint(p,game),hash);
 }
});
test('today: NFL and MLB show off-theme players, accept unique prefixes and keep typos free',()=>{
 for(const[game,prefix,correct,decoy,typo]of [['nfl',"Ja'Marr Ch","Ja'Marr Chase",'Patrick Mahomes',"JaMarr Chsae"],['mlb','Pete Alon','Pete Alonso','Shohei Ohtani','Pete Alosno']]){
  const p=release(game,'2026-12-23').payload,c=pool(p,game);assert.equal(answers.enabled(p,game),true);assert.equal(p.questions[4].suggestions,false);
  assert.equal(text.resolveCatalogGuess(prefix,c)?.name,correct);assert.ok(text.boardSuggestions(prefix,c,8,'browse').some(x=>x.name===correct));
  assert.ok(text.boardSuggestions(decoy,c,8,'browse').some(x=>x.name===decoy));assert.ok(!p.questions[4].rows.some(x=>x[1]===decoy));
  assert.equal(text.resolveCatalogGuess(typo,c),null);assert.ok(text.boardSuggestions(typo,c,8,'browse').some(x=>x.name===correct));
 }
});
test('History state boards always allow all fifty states; other History subjects retain their input rules',()=>{
 const p=release('history','2026-12-23').payload,c=pool(p,'history');assert.equal(p.entity,'state');assert.equal(answers.enabled(p,'history'),true);assert.equal(c.length,50);
 assert.equal(text.resolveCatalogGuess('Calif',c)?.name,'California');assert.equal(text.resolveCatalogGuess('New',c),null);assert.ok(text.boardSuggestions('New',c,8,'browse').length>=4);
 assert.ok(text.boardSuggestions('Alas',c,8,'browse').some(x=>x.name==='Alaska'));assert.ok(!p.questions[4].rows.some(x=>x[1]==='Alaska'));
 assert.equal(answers.enabled({...p,entity:'president'},'history'),false);
});

test('Ancient Greece browses only its published event list without changing saved game identity',()=>{
 const p=release('history','2026-12-24').payload,hash=fingerprint(p,'history');
 assert.equal(p.id,'CURATED-HISTORY-021');
 assert.equal(answers.enabled(p,'history'),true);
 assert.deepEqual(answers.namesFor(p,'history'),p.guessNames);
 const catalog=pool(p,'history'),q=p.questions[4];
 assert.deepEqual(text.boardSuggestions('',catalog,q.boardLimit,'browse'),[]);
 for(const name of p.guessNames){
  assert.ok(text.boardSuggestions(name.slice(0,3),catalog,q.boardLimit,'browse').some(x=>x.name===name));
 }
 assert.equal(answers.enabled({...p,id:'another-edition'},'history'),false);
 assert.equal(fingerprint(p,'history'),hash);
});

test('Dec 26 History searches only published guesses, including aliases and off-board names',()=>{
 const p=release('history','2026-12-26').payload,hash=fingerprint(p,'history');
 const q=p.questions[4],catalog=pool(p,'history');
 assert.equal(p.id,'CURATED-HISTORY-002');
 assert.equal(answers.enabled(p,'history'),true);
 assert.deepEqual(catalog.map(x=>x.name),p.guessNames);
 assert.equal(catalog.length-q.rows.length,8);
 assert.deepEqual(text.boardSuggestions('',catalog,q.boardLimit,'browse'),[]);
 for(const item of catalog){
  for(const term of [item.name,...item.aliases]){
   assert.ok(text.boardSuggestions(term,catalog,q.boardLimit,'browse').some(x=>x.name===item.name));
  }
 }
 assert.equal(fingerprint(p,'history'),hash);
});
