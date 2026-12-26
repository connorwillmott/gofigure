const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {games,backend,scorer,catalog,answers,text}=require('../content/curated-2026-12-20-publication/browser-common.cjs');
const {normalize,canonicalCountry,boardPicker}=text;

function check(game,payload){
 const rounds=scorer.puzzlesFor(game,payload);
 // A new text input must be wired and audited explicitly before publication.
 assert.deepEqual(rounds.map(q=>q.type),['choice','choice','odd-one-out','ranking','country-board'],payload.id);
 const q=rounds[4],world=game==='country';
 const original=backend.fingerprint(payload,game);
 if(['nfl','mlb'].includes(game)&&!payload.guessNames?.length){
  payload.guessNames=require('../dist/'+game+'/'+(payload.playerCatalog||(game==='nfl'&&payload.entity==='team'?'teams.json':'players.json')));
 }
 const entries=catalog(payload,game),extra=answers.menuNames(payload,game);
 const picker=boardPicker(entries,q,extra,answers.enabled(payload,game));
 const key=world?canonicalCountry:normalize;
 const winners=new Set(q.rows.slice(0,q.boardLimit).map(row=>key(row[1])));
 const byName=new Map(entries.map(e=>[key(e.name),e]));
 const flags=new Set(entries.map(e=>e.flag).filter(Boolean));
 // Some team lists map the official short name to itself. Count that team
 // once, but never count a second spelling as another plausible alternative.
 const blocked=new Set((q.askForDetail||[]).map(key));
 for(const aliases of [payload.aliases,payload.literalAliases]){
  for(const [alias,target] of Object.entries(aliases||{})){
   if(key(alias)!==key(target))blocked.add(key(alias));
  }
 }
 const alternatives=new Set();
 for(const [name,entry] of byName){
  if(name&&!blocked.has(name)&&!winners.has(name)&&!(world&&q.rows.slice(0,q.boardLimit).some(r=>r[0]===entry.flag)))alternatives.add(name);
 }
 assert.deepEqual(picker.suggest(''),[]);
 assert.deepEqual(picker.suggest('   '),[]);
 for(const row of q.rows.slice(0,q.boardLimit)){
  assert.ok(byName.has(key(row[1]))||(world&&flags.has(row[0])),payload.id+' missing board entry');
 }
 for(const name of extra){
  const k=key(name);
  assert.ok(!blocked.has(k)&&!byName.has(k)&&!winners.has(k)&&!alternatives.has(k),payload.id+' duplicate or alias');
  assert.equal(picker.resolve(name,false).reason,'unmatched');
  assert.equal(picker.resolve(name,true).entry?.menuOnly,true);
  assert.ok(picker.suggest(name).some(e=>e.name===name));
  alternatives.add(k);
 }
 const required=Math.max(8,q.boardLimit);
 assert.ok(alternatives.size>=required,payload.id+' needs more distinct off-board names');
 if(entries.length<500){
  let usable=0;
  for(const name of alternatives){
   const item=byName.get(name);
   if(!item||(picker.resolve(item.name,false).entry===item&&picker.suggest(item.name).includes(item)))usable++;
   if(usable>=required)break;
  }
  assert.equal(usable,required,payload.id+' needs unambiguous alternatives');
 }
 // Exercise the actual search and resolution for every small catalog. The
 // league-wide lists have separate coverage for membership and spelling.
 if(entries.length<500){
  const keys=new Set([...winners,...[...alternatives].slice(0,8)]);
  for(const k of keys){
   const e=byName.get(k);
   if(!e)continue;
   for(const term of [e.name,...e.aliases||[],...e.literalAliases||[]]){
    const previous=text.catalogGuessResult(term,entries,q.askForDetail);
    assert.deepEqual(picker.resolve(term,false),previous);
    if(previous.entry===e)assert.ok(picker.suggest(term).includes(e),payload.id+' searchable term');
   }
  }
 }
 assert.equal(backend.fingerprint(payload,game),original);
}

for(const {id,calendar,href} of games.definitions)test(id+' has searchable, mixed catalogs on every public date',()=>{
 const schedule=require('../dist'+calendar);
 const html=fs.readFileSync('dist'+href+'index.html','utf8');
 assert.match(html,/src="\/text\.js/);
 if(id!=='country')assert.match(html,/src="\/answer-catalogs\.js/);
 const dates=schedule.releases||schedule.releaseSchedule;
 assert.ok(dates.length);
 for(const {date} of dates)check(id,backend.release(id,date).payload);
 if(id==='country'){
  const scheduled=new Set(dates.map(d=>d.edition));
  for(const entry of [...schedule.editions,...schedule.themeEditions]){
   if(!scheduled.has(entry.id))check(id,require('../dist/content/'+entry.file));
  }
 }
});

test('ties use names, never answer order, and raw input keeps existing prefix and clarification rules',()=>{
 const entries=[{name:'Évora',aliases:['Evora city']},{name:'Évian'},{name:'Évreux'}];
 const picker=boardPicker(entries,{boardLimit:1,askForDetail:['ev']},['Evolve']);
 assert.deepEqual(picker.suggest('ev'),[]);
 assert.deepEqual(picker.suggest('évo').slice(0,2).map(e=>e.name),['Evolve','Évora']);
 assert.equal(picker.resolve('evo',false).entry.name,'Évora');
 assert.equal(picker.resolve('Evora city',false).entry.name,'Évora');
 assert.equal(picker.resolve('ev',false).reason,'clarification');
});

test('previously limited boards require two letters for prefixes but allow exact short aliases',()=>{
 const entries=[{name:'Arizona'},{name:'Arkansas'},{name:'Alaska',aliases:['a']}];
 const picker=boardPicker(entries,{boardLimit:1,suggestions:false});
 assert.deepEqual(picker.suggest('a'),[entries[2]]);
 assert.deepEqual(picker.suggest('ar'),entries.slice(0,2));
 assert.deepEqual(picker.suggest('z'),[]);
});
