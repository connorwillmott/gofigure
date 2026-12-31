// Run this script with each checkout as the working directory.
// Time syncHistory with synthetic local responses and in-memory Web Storage.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const client = fs.readFileSync('src/social/client.js', 'utf8');
const session = {user: {id: 'fixture'}, access_token: 'local-only'};
const sdk = {auth: {getSession: async () => ({data: {session}}), onAuthStateChange() {}}};
const gameIds = ['nfl','pop','country','mlb'];
const editionCodes = ['NFL','POP','RF','MLB'];

function row(index) {
  const date = new Date(Date.UTC(2026,11,30-Math.floor(index/4))).toISOString().slice(0,10);
  const game = gameIds[index%4];
  const edition = editionCodes[index%4] + '-' + String(Math.floor(index/4)+1).padStart(3, '0');
  return {game, edition, date, points:index%16, acceptedAt:date+'T20:00:00Z', id:game+':'+date};
}

async function measure(accepted, imported, overlap, latency = 0) {
  const rows = Array.from({length:accepted}, (_, i) => row(i));
  const imports = Array.from({length:imported}, (_, i) => {
    const {game,edition,points} = row(i<overlap ? i : accepted+i);
    return {game,edition,date:null,score:points};
  });
  let offset, received;
  const map = new Map();
  const storage = {
    getItem:k => map.get(k) ?? null,
    setItem:(k,v) => map.set(k,v),
    get length() {return map.size;},
    key:i => [...map.keys()][i] ?? null
  };
  const context = {
    require: name => name === '@supabase/supabase-js' ? {createClient:() => sdk}
      : require(path.resolve('src/social', name)),
    localStorage:storage, sessionStorage:storage, GoFigureHistory:{},
    GoFigureSocialConfig:{enabled:true,url:'https://example.invalid',publishableKey:'fixture'},
    async fetch(url) {
      if (latency) await new Promise(resolve => setTimeout(resolve, latency));
      if (url.includes('action=history')) {
        const batch = rows.slice(offset, offset+100);
        offset += batch.length;
        return {ok:true,json:async () => batch};
      }
      assert.ok(url.includes('action=imports'));
      return {ok:true,json:async () => {received=performance.now();return imports;}};
    },
    AbortSignal,URLSearchParams,setTimeout:(fn,ms) => setTimeout(fn,ms).unref(),
    document:{querySelectorAll:() => []},addEventListener(){}
  };
  context.window = context;
  vm.runInNewContext(client, context);
  const api = context.GoFigureSocial;
  await api.ready;
  const samples = [], tail = [];
  for (let i=0; i<=5; i++) {
    // Preserve accepted records and overlapping legacy imports across syncs.
    // Clear only for the first-import case to repeat the same work.
    if (!overlap && imported) map.clear();
    offset=0;
    const start=performance.now();
    await api.syncHistory();
    const end=performance.now();
    if (i) {samples.push(end-start);tail.push(end-received);}
    const {records} = JSON.parse(map.get('gf-account:fixture:go-figure-history-v1'));
    assert.equal(Object.keys(records).length, accepted+imported-overlap);
    assert.equal(Object.keys(api.results).length, accepted);
  }
  const median = a => +a.sort((a,b)=>a-b)[2].toFixed(2);
  console.log(JSON.stringify({accepted,imported,overlap,latency,syncMs:median(samples),afterImportsMs:median(tail)}));
}

(async () => {
  for (const args of [[20,10,10],[500,100,100],[2400,0,0],[2400,500,500],
    [2400,500,0],[10000,1000,1000],[2400,500,500,50]]) await measure(...args);
})().catch(error => {console.error(error);process.exitCode=1;});
