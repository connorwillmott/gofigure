// Run from the repository root, once per game and version in separate processes.
// node --expose-gc tools/benchmark-board-picker.cjs nfl [path/to/baseline-text.js]
const path = require('node:path');
const {release} = require('../lib/social/catalog');
const answers = require('../dist/answer-catalogs');
const [game, file = 'dist/text.js'] = process.argv.slice(2);
const text = require(path.resolve(file));
const queries = {
  nfl: ['j','ja','jam','jama','jamar','jamarr','jamarr c','jamarr ch','jamarr chsae','zzzzzz'],
  mlb: ['p','pe','pet','pete','pete a','pete al','pete alo','pete alon','pete alosno','zzzzzz']
}[game];
if (!queries || !global.gc) throw Error('Use node --expose-gc and specify nfl or mlb');
const payload = release(game,'2026-12-23').payload;
const aliases = new Map();
for (const [alias,target] of Object.entries(payload.aliases || {})) {
  const key = text.normalize(target);
  if (!aliases.has(key)) aliases.set(key,[]);
  aliases.get(key).push(alias);
}
const catalog = answers.namesFor(payload,game).map(name=>({
  name, code:'', flag:'', aliases:aliases.get(text.normalize(name)) || [], literalAliases:[]
}));
function build() {
  return text.boardPicker(catalog,payload.questions[4],answers.menuNames(payload,game),answers.enabled(payload,game));
}
function median(samples) {
  const sorted = [...samples].sort((a,b)=>a-b);
  return +((sorted[Math.floor((sorted.length-1)/2)] + sorted[Math.floor(sorted.length/2)])/2).toFixed(3);
}
function heap() {
  global.gc();
  return process.memoryUsage().heapUsed;
}
// One warmup and five fresh pickers. Count initialization in each sequence.
function warmup() {
  const picker = build();
  for (const query of queries) picker.suggest(query);
}
warmup();
const builds = [], keys = [], sequences = [];
for (let i=0;i<5;i++) {
  const start = performance.now();
  const picker = build();
  builds.push(performance.now()-start);
  for (const query of queries) {
    const t = performance.now();
    picker.suggest(query);
    keys.push(performance.now()-t);
  }
  sequences.push(performance.now()-start);
}
// Approximate additional live heap per picker, independent of the input
// catalog. Keep references past the second GC. Tiny differences are noise.
global.benchPickers = [build(),build()];
const before = heap();
for (let i=0;i<8;i++) global.benchPickers.push(build());
const retainedKiB = Math.round((heap()-before)/8/1024);
console.log({game,file,names:catalog.length,buildMs:median(builds),keyMs:median(keys),
  tenKeysIncludingBuildMs:median(sequences),retainedKiB});
