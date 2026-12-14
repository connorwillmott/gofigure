const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const text=require('../dist/text.js');
const base=path.resolve(__dirname,'../content/prepared-120-publication');
const games=fs.readdirSync(path.join(base,'games/pop')).filter(file=>file.endsWith('.json')).map(file=>JSON.parse(fs.readFileSync(path.join(base,'games/pop',file))));
const catalogFor=g=>g.guessNames.map(name=>({name,aliases:Object.entries(g.aliases||{}).filter(([,target])=>text.normalize(name)===text.normalize(target)).map(([alias])=>alias)}));
test('all prepared Pop alias keys and targets use the shipped canonical identities, including held games',()=>{
 assert.equal(games.length,30);
 for(const g of games){const catalog=catalogFor(g);for(const [alias,target]of Object.entries(g.aliases||{})){
  assert.equal(alias,text.normalize(alias),`${g.id}: noncanonical alias key ${alias}`);
  assert.equal(target,text.normalize(target),`${g.id}: noncanonical target ${target}`);
  const resolved=text.resolveCatalogGuess(alias,catalog);
  assert.ok(resolved,`${g.id}: alias ${alias} is ambiguous or missing`);
  assert.equal(text.normalize(resolved.name),target,`${g.id}: alias ${alias} resolves to the wrong identity`);
 }}
});
test('normalizing alias serialization preserves the original human spelling',()=>{
 const repairs=JSON.parse(fs.readFileSync(path.join(base,'runtime-compatibility-repairs.json')));
 for(const repair of repairs.filter(r=>r.kind==='alias-key-normalization')){
  const g=games.find(g=>g.id===repair.edition),resolved=text.resolveCatalogGuess(repair.before,catalogFor(g));
  assert.ok(resolved,`${g.id}: lost spelling ${repair.before}`);
  assert.equal(text.normalize(resolved.name),repair.target);
 }
});
