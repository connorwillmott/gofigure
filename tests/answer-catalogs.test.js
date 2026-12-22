const {test}=require('node:test');
const assert=require('node:assert/strict');
const {release,fingerprint}=require('../lib/social/catalog');
const games=require('../dist/games');
const fs=require('node:fs');
const catalogs=require('../dist/answer-catalogs');
const text=require('../dist/text');

function pool(payload,game){
  return catalogs.namesFor(payload,game).map(name=>({name,aliases:Object.entries(payload.aliases||{}).filter(([,target])=>text.normalize(target)===text.normalize(name)).map(([alias])=>alias),literalAliases:Object.entries(payload.literalAliases||{}).filter(([,target])=>text.normalize(target)===text.normalize(name)).map(([alias])=>alias)}));
}
for(const game of ['pop','nature'])test(`${game}: all queued boards have broad autocomplete without changing scoring identities`,()=>{
  const definition=games.definitions.find(x=>x.id===game);
  const schedule=JSON.parse(fs.readFileSync('dist'+definition.calendar));
  const queued=schedule.releases.filter(r=>r.date>='2026-12-22');
  assert.ok(queued.length>20);
  for(const r of queued){
    const payload=release(game,r.date).payload,before=JSON.stringify(payload),hash=fingerprint(payload,game),q=payload.questions[4];
    assert.ok(catalogs.enabled(payload,game),payload.id);
    const expanded=pool(payload,game),names=expanded.map(x=>text.normalize(x.name));
    assert.equal(new Set(names).size,names.length,payload.id+' duplicate names');
    assert.ok(expanded.length>=Math.max(30,q.boardLimit*3),payload.id+' insufficient alternatives');
    assert.equal(text.boardSuggestionMode(expanded,q.boardLimit,'browse'),'browse');
    for(const row of q.rows.slice(0,q.boardLimit)){
      assert.equal(text.resolveCatalogGuess(row[1],expanded,q.askForDetail)?.name,row[1],payload.id+' '+row[1]);
      assert.ok(text.boardSuggestions(row[1],expanded,q.boardLimit,'browse',q.askForDetail).some(x=>x.name===row[1]),payload.id+' '+row[1]);
    }
    const original=pool({...payload,id:'UNEXPANDED'},game);
    for(const [alias,target]of Object.entries(payload.aliases||{})){
      const beforeResolution=text.catalogGuessResult(alias,original,q.askForDetail);
      const afterResolution=text.catalogGuessResult(alias,expanded,q.askForDetail);
      assert.equal(afterResolution.entry?.name,beforeResolution.entry?.name,payload.id+' alias '+alias);
      assert.equal(afterResolution.reason,beforeResolution.reason,payload.id+' alias reason '+alias);
    }
    for(const term of q.askForDetail||[])assert.equal(text.catalogGuessResult(term,expanded,q.askForDetail).reason,'clarification');
    assert.equal(JSON.stringify(payload),before);
    assert.equal(fingerprint(payload,game),hash);
    assert.notEqual(catalogs.namesFor(payload,game),payload.guessNames);
  }
});
test('today: partial names, typos and legitimate misses work in both boards',()=>{
  const pop=release('pop','2026-12-22').payload,pc=pool(pop,'pop');
  assert.equal(text.resolveCatalogGuess('Moneyp',pc)?.name,'Eve Moneypenny');
  assert.equal(text.resolveCatalogGuess('James Bon',pc)?.name,'James Bond');
  assert.ok(text.boardSuggestions('Gold',pc,7,'browse').some(x=>x.name==='Auric Goldfinger'));
  assert.ok(!pop.questions[4].rows.some(r=>r[1]==='Auric Goldfinger'));
  assert.equal(text.resolveCatalogGuess('Jmaes Bond',pc),null);
  assert.ok(text.boardSuggestions('Jmaes Bond',pc,7,'browse').some(x=>x.name==='James Bond'));
  const nature=release('nature','2026-12-22').payload,nc=pool(nature,'nature');
  assert.equal(text.resolveCatalogGuess('cougar',nc)?.name,'Puma');
  assert.equal(text.resolveCatalogGuess('Snow leop',nc)?.name,'Snow leopard');
  assert.equal(text.catalogGuessResult('panther',nc,nature.questions[4].askForDetail).reason,'clarification');
  assert.ok(text.boardSuggestions('l',nc,7,'browse').length>1);
  assert.ok(text.boardSuggestions('ocel',nc,7,'browse').some(x=>x.name==='Ocelot'));
  assert.equal(text.resolveCatalogGuess('zzzzzz',nc),null);
  assert.deepEqual(text.boardSuggestions('',nc,7,'browse'),[]);
});
test('unregistered editions and other games retain their original input rules',()=>{
  const p=release('pop','2026-12-22').payload;
  for(const game of ['country','history','nfl','mlb']){
    assert.equal(catalogs.enabled(p,game),false);assert.deepEqual(catalogs.namesFor(p,game),p.guessNames);
  }
  const unregistered={...p,id:'FUTURE-UNREVIEWED'};
  assert.equal(catalogs.enabled(unregistered,'pop'),false);
  assert.deepEqual(catalogs.namesFor(unregistered,'pop'),p.guessNames);
  assert.equal(text.boardSuggestionMode([{name:'Lion'}],7,false),'recall');
});
