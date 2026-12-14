const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const games=read('content/pop-culture/editions.json'),review=read('content/upcoming-review/pop-review.json'),facts=read('content/pop-culture/upcoming-source-facts.json'),schedule=read('dist/pop/schedule.json');
test('upcoming Pop review covers ten complete dates and all fifty rounds',()=>{
 const releases=schedule.releases.filter(r=>r.date>'2026-12-05'&&r.date<='2026-12-15');assert.equal(releases.length,10);assert.equal(releases.at(-1).date,'2026-12-15');assert.equal(review.records.length,50);
 for(const r of releases)assert.deepEqual(review.records.filter(x=>x.edition===r.edition).map(x=>x.round),[1,2,3,4,5]);
});
test('already played Pop payloads and schedule assignments stay fixed',()=>{
 assert.equal(Object.keys(review.protectedPublishedPayloadSha256).length,3);
 for(const [file,expected] of Object.entries(review.protectedPublishedPayloadSha256))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),expected,file);
 assert.deepEqual(schedule.releases.slice(0,3),review.protectedScheduleEntries);
});
test('Frozen board replays the official song album, excluding reprises and duplicate covers',()=>{
 const g=games.find(g=>g.id==='POP-013'),q=g.questions[4];
 const titles=facts.frozenSongAlbum.tracks.filter(t=>!t.reprise&&!t.cover).map(t=>t.title);
 assert.equal(facts.frozenSongAlbum.tracks.length,10);assert.equal(new Set(titles).size,8);assert.deepEqual(q.rows.map(r=>r[1]),titles);assert.equal(q.boardLimit,8);
 assert.match(q.boardHintNote,/no reprises.*cover.*score/);assert.ok(!g.questions.slice(0,4).some(q=>q.rows.some(r=>titles.includes(r[1]))));
});
test('Frozen ranking replays independent original-film release records without reusing Tangled2010',()=>{
 const q=games.find(g=>g.id==='POP-013').questions[3];
 for(const [,name,year] of q.rows)assert.equal(Number(year),facts.originalFilmReleases[name].year);
 assert.ok(!q.rows.some(r=>r[1]==='Tangled'));assert.equal(q.rankingDirection,'ascending');
});
test('Office final board is the complete scoped department roster, not one episode’s visitors',()=>{
 const q=games.find(g=>g.id==='POP-011').questions[4];
 assert.deepEqual(new Set(q.rows.map(r=>r[1])),new Set(facts.officeSeasonOneStaff.map(r=>r.name)));assert.match(q.boardHintNote,/Season 1.*office-based/);
 assert.deepEqual(facts.officeSeasonOneStaff.reduce((counts,r)=>(counts[r.department]=(counts[r.department]||0)+1,counts),{}),{sales:4,accounting:3,reception:1});
});
test('every board and complete four-row ranking dataset differs from every other day, including past days',()=>{
 for(const type of ['country-board','ranking']){const seen=new Map();for(const g of games){const q=g.questions.find(q=>q.type===type),sig=JSON.stringify(q.rows.map(r=>type==='ranking'?[r[1],r[2]]:r[1]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));assert.ok(!seen.has(sig),`${g.id} repeats ${seen.get(sig)}`);seen.set(sig,g.id);}}
 assert.deepEqual(review.repetition.exactRepeatedQuestionsBoardsOrRankingDatasets,[]);
});
const normalize=require('../dist/text.js').normalize;
function copiedBoardAnswers(g){
 const q=g.questions[4],early=g.questions.slice(0,4);
 const prose=normalize(early.map(q=>[q.prompt,q.answer,q.detail,q.questionNote,q.rankingTitle,q.attribution,...(q.options||[]),...q.rows.flat(),q.oddOut?.country].filter(Boolean).join(' ')).join(' '));
 const mentions=value=>(' '+prose+' ').includes(' '+normalize(value)+' ');
 return q.rows.filter(([,name])=>{
  // Merely naming the artist does not reveal that a self-titled album qualifies.
  if(['Beyoncé','The Beatles'].includes(name))return early.some(q=>[...(q.options||[]),...q.rows.map(r=>r[1])].some(n=>normalize(n)===normalize(name)));
  const names=[name,...Object.entries(g.aliases).filter(([,target])=>target===normalize(name)).map(([alias])=>alias)];
  return names.some(mentions);
 }).map(r=>r[1]);
}
test('future Pop boards cannot earn all five points by copying earlier options and reveals',()=>{
 const future=new Set(schedule.releases.filter(r=>r.date>'2026-12-05'&&r.date<='2026-12-15').map(r=>r.edition));
 for(const g of games.filter(g=>future.has(g.id)))assert.ok(copiedBoardAnswers(g).length<5,`${g.id} gives away ${copiedBoardAnswers(g).join(', ')}`);
 for(const id of ['POP-003','POP-005','POP-008','POP-010'])assert.ok(copiedBoardAnswers(games.find(g=>g.id===id)).length<=3,id);
});
test('Friends board asks for independently sourced actors and accepts their surnames',()=>{
 const g=games.find(g=>g.id==='POP-010');assert.deepEqual(new Set(g.questions[4].rows.map(r=>r[1])),new Set(Object.keys(facts.friendsMainCast)));
 for(const [alias,target] of [['aniston','jennifer aniston'],['cox','courteney cox'],['kudrow','lisa kudrow'],['leblanc','matt leblanc'],['perry','matthew perry'],['schwimmer','david schwimmer']])assert.equal(g.aliases[alias],target);
 assert.equal(copiedBoardAnswers(g).length,0);
});
test('Beyonce film ranking replays four independent studio releases and leaves only two album footholds',()=>{
 const g=games.find(g=>g.id==='POP-008'),q=g.questions[3];for(const [,name,year] of q.rows)assert.equal(Number(year),facts.beyonceFilmReleases[name].year);
 assert.equal(q.rows.length,4);assert.equal(copiedBoardAnswers(g).length,2);assert.match(q.questionNote,/2019/);
});
