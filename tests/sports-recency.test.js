const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),read=file=>JSON.parse(fs.readFileSync(path.join(root,file)));
const {legacy,plan,current,additions,expectedFuture,handoff}=require('./helpers/sports-calendars');
const {release}=require('../lib/social/catalog');
const {releaseFor}=require('../dist/games.js');
for(const sport of ['nfl','mlb']){
 test(sport+' keeps every played date and frozen payload while applying the audience review',()=>{
  const calendar=current(sport),past=legacy[sport].releases.filter(r=>r.date<plan.effectiveFrom),future=calendar.releases.filter(r=>r.date>=plan.effectiveFrom),spec=plan.sports[sport];
  assert.deepEqual(calendar.releases.slice(0,past.length),past);
  assert.deepEqual(require('../lib/calendar-revision').historical(`dist/${sport}/schedule.json`,calendar).releases.filter(r=>r.date>=plan.effectiveFrom).map(r=>r.id),expectedFuture(sport));
  const old=new Map(legacy[sport].releases.map(r=>[r.id,r]));
  for(const [index,r]of calendar.releases.entries()){
   assert.equal(r.date,new Date(Date.parse(calendar.startDate+'T00:00:00Z')+index*86400000).toISOString().slice(0,10));
   assert.equal(r.file,(old.get(r.id)||additions.sports[sport].find(x=>x.id===r.id)||handoff.editions.find(x=>x.id===r.id)?.release).file);
   const playable=release(sport,r.date);assert.equal(playable.edition,r.id);
   assert.deepEqual(playable.payload,read('dist/'+sport+'/'+r.file));
   assert.equal(releaseFor(sport,calendar,r.date).edition,r.id);
  }
  assert.equal(new Set(calendar.releases.map(r=>r.id)).size,calendar.releases.length);
  assert.ok(spec.deferredIds.every(id=>!calendar.releases.some(r=>r.id===id)));
 });
 test(sport+' uses modern seasons or explicit sparse, recognizable historical exceptions',()=>{
  const spec=plan.sports[sport],future=current(sport).releases.filter(r=>r.date>=plan.effectiveFrom);let last=-99,count=0;
  for(const [index,r]of future.entries()){
   const data=read('dist/'+sport+'/'+r.file),years=data.questions.flatMap(q=>String(q.year).match(/\b(?:19|20)\d{2}\b/g)||[]).map(Number);
   assert.ok(years.length&&Math.max(...years)<=2026);
   if(Math.min(...years)<2016){const exception=spec.exceptions[r.id]||additions.sports[sport].find(x=>x.id===r.id)?.exception;assert.ok(exception);assert.ok(exception.sources.length);assert.ok(exception.familiarBoardAnswers.length>=5);assert.ok(exception.familiarBoardAnswers.every(name=>data.questions[4].rows.some(row=>row[1]===name)));assert.equal(r.themeLabel,exception.displayTheme);assert.equal(releaseFor(sport,current(sport),r.date).themeLabel,exception.displayTheme);assert.ok(index-last>=7);last=index;count++;}
  }
  assert.ok(count/future.length<=.15);
 });
}
test('older generic MLB rosters and anonymous NFL throwbacks are absent from the future calendar',()=>{
 const future=new Set(['nfl','mlb'].flatMap(s=>current(s).releases.filter(r=>r.date>=plan.effectiveFrom).map(r=>r.id)));
 for(const id of ['MLB-018','MLB-024','MLB-027','MLB-030','MLB-046','MLB-054','MLB-058','NFL-018','NFL-045','NFL-049','NFL-047'])assert.ok(!future.has(id),id);
});
test('new modernized sports additions retain their reviewed facts, names and working server grading',()=>{
 const crypto=require('crypto'),{grade}=require('../lib/social/scorer'),{rankingIndices}=require('../dist/formats');
 const author=read('content/sports-recency/author-review.json'),byId=new Map(author.games.map(g=>[g.id,g]));
 let total=0;
 for(const sport of ['nfl','mlb'])for(const record of additions.sports[sport]){
  const original=read(record.source),publicGame=read('dist/'+sport+'/'+record.file),calendar=current(sport),entry=calendar.releases.find(r=>r.id===record.id),server=release(sport,entry.date);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,record.source))).digest('hex'),record.sourceSHA256);assert.equal(record.sourceSHA256,byId.get(record.id).sha256);
  assert.deepEqual(read('dist/'+sport+'/'+publicGame.playerCatalog),original.guessNames);
  assert.deepEqual(publicGame.aliases,original.aliases);
  // Cache relocation may alter logo paths, never a figure, name, option or rule.
  const strip=value=>Array.isArray(value)?value.map(strip):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([k])=>k!=='logo').map(([k,v])=>[k,strip(v)])):value;
  assert.deepEqual(strip(publicGame.questions),strip(original.questions));assert.deepEqual(server.payload,publicGame);
  const transcript={version:2,rounds:[...publicGame.questions.slice(0,3).map((q,i)=>({attempts:[i===2?'odd-out':q.answer],gaveUp:false})),{order:rankingIndices(publicGame.questions[3]),gaveUp:false},{guesses:[0,1,2,3,4],gaveUp:false}]};
  assert.equal(grade(sport,publicGame,transcript).points,15);total++;
 }
 assert.equal(total,20);
 for(const asset of Object.values(read('content/sports-recency/logo-publication.json'))){assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'dist',asset.file))).digest('hex'),asset.sha256);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,asset.sourceFile))).digest('hex'),asset.sha256);assert.match(asset.url,/^https:\/\/www\.mlbstatic\.com\//);}
});
