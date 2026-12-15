const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {release}=require('../lib/social/catalog'),{grade}=require('../lib/social/scorer'),text=require('../dist/text');
const read=p=>JSON.parse(fs.readFileSync(p)),manifest=read('content/nature-board-corrections/publication.json');
test('future Nature corrections retain every original payload and preserve the first four Fruit rounds',()=>{
 const proof=read('content/new-games-launch/source-review.json');for(const r of read('content/new-games-launch/nature/schedule.json').releases){const bytes=fs.readFileSync('dist/nature/'+r.file);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),proof.payloads[r.edition]);}
 const before=release('nature','2026-12-14'),fruit=release('nature','2026-12-15');assert.equal(before.payload.id,'NAT-911');assert.equal(fruit.payload.revision,4);assert.deepEqual(fruit.payload.questions.slice(0,4),read(manifest.revisions[0].oldFile).questions.slice(0,4));assert.equal(release('nature','2026-12-17').payload.id,'NAT-916');
});
for(const date of ['2026-12-15','2026-12-17'])test(`Nature ${date} is server-gradable, accepts all names and aliases, and offers no answer-menu shortcut`,()=>{
 const g=release('nature',date).payload,q=g.questions[4],catalog=g.guessNames.map(name=>({name,aliases:Object.keys(g.aliases).filter(a=>g.aliases[a]===text.normalize(name))}));
 const transcript={version:2,rounds:g.questions.slice(0,3).map((q,i)=>({attempts:[i===2?'odd-out':q.answer],gaveUp:false})).concat([{order:g.questions[3].order,gaveUp:false},{guesses:[0,1,2,3,4],gaveUp:false}])};assert.equal(grade('nature',g,transcript).points,15);
 for(const row of q.rows)assert.equal(text.resolveCatalogGuess(row[1],catalog)?.name,row[1]);
 for(const [alias,target]of Object.entries(g.aliases))assert.equal(text.normalize(text.resolveCatalogGuess(alias,catalog)?.name||''),target,alias);
 assert.deepEqual(text.boardSuggestions('a',catalog,q.boardLimit,q.suggestions),[]);
 assert.ok(q.rows.length>=7&&q.rows.length<=10);assert.equal(q.rows.length,q.boardLimit);
});
test('grouped fruit synonyms share one scoring identity while food nonallergens remain off the board',()=>{
 const fruit=release('nature','2026-12-15').payload,catalog=fruit.guessNames.map(name=>({name,aliases:Object.keys(fruit.aliases).filter(a=>fruit.aliases[a]===text.normalize(name))}));for(const alias of ['clementine','mandarin','satsuma'])assert.equal(text.resolveCatalogGuess(alias,catalog).name,'Tangerines & tangelos');
 const body=release('nature','2026-12-17').payload;for(const alias of ['gluten','lactose','oyster','coconut'])assert.ok(!body.questions[4].rows.some(r=>text.normalize(r[1])===(body.aliases[alias]||alias)));
});
