// Read-only admission guard. Run source replays separately when evidence changes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f))),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),fileHash=f=>hash(fs.readFileSync(path.join(root,f)));
const c=require('../drafts/gofigure-60/review/harness/common.cjs'),p=require('../drafts/gofigure-60/review/harness/provenance.cjs'),{rankingIndices}=require('../dist/formats');
function audit({overrides={},releaseLock=false}={}){
 const bytes=file=>Object.hasOwn(overrides,file)?Buffer.from(overrides[file]):fs.readFileSync(path.join(root,file)),read=file=>JSON.parse(bytes(file)),fileHash=file=>hash(bytes(file));
 const plan=read('content/gofigure-60-publication/release.json'),registry=read('content/gofigure-60-publication/sources.json').sources,calendarFiles=new Set(c.games.definitions.map(g=>'dist'+g.calendar));
 const originals=read('drafts/gofigure-60/review/original-integrity.json');assert.equal(originals.handoff,plan.handoff);for(const [name,receipt]of Object.entries(originals.files))assert.equal(fileHash(name),receipt.sha256,'Original handoff changed');
 if(releaseLock){assert.equal(c.uiHash(),plan.uiHash,'Shared UI changed since release review');assert.deepEqual(c.uiDependencies(),plan.uiDependencies,'Loaded UI dependencies changed since release review');}
 assert.equal(plan.requested,60);assert.equal(plan.admitted,plan.editions.length);assert.equal(plan.shortfall,plan.quarantine.length);assert.equal(plan.admitted+plan.shortfall,60);
 assert.equal(new Set([...plan.editions,...plan.quarantine].map(r=>r.key)).size,60);
 for(const [file,expected]of Object.entries(plan.protectedPublicJSON))if(!calendarFiles.has(file))assert.equal(fileHash(file),expected,'Existing public payload changed '+file);
 for(const entry of plan.editions){
  const item=c.entries().find(i=>i.key===entry.key),candidateFile='drafts/gofigure-60/review/candidates/'+item.group+'/'+item.key+'.json',candidate=c.candidate(item);
  assert.equal(fileHash(candidateFile),entry.candidateSha256,'Reviewed candidate changed');assert.equal(c.digest(c.prepare(item,candidate)),entry.reviewRuntimeHash,'Reviewed runtime transform changed');assert.ok(p.verdict(item).startsWith('PASS'));assert.equal(entry.rootReview.status,'PASS');assert.equal(entry.rootReview.candidateSha256,entry.candidateSha256,'Stale root verdict');assert.equal(entry.rootReview.sourceReviewHash,c.digest(p.report(item)),'Source editorial review changed');assert.ok(entry.rootReview.overlapReview);
  for(const record of [entry.payload,entry.picker].filter(Boolean)){assert.equal(fileHash(record.source),record.sha256,'Approval source changed');assert.equal(fileHash(record.public),record.sha256,'Publication differs');}
  const payload=read(entry.payload.public),expected=c.prepare(item,candidate);delete expected.reviewStatus;delete expected.authoringHoldReasons;if(entry.picker)delete expected.guessNames;
  const withoutVersions=value=>Array.isArray(value)?value.map(withoutVersions):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([key])=>!['sourceKeys','sourceVersions'].includes(key)).map(([key,v])=>[key,withoutVersions(v)])):value;
  assert.deepEqual(withoutVersions(payload),withoutVersions(expected),'Published facts or runtime fields differ from reviewed candidate');assert.equal(payload.id,entry.id);assert.equal(c.digest(payload),entry.payload.contentHash);
  const puzzles=c.scorer.puzzlesFor(entry.game,payload);assert.deepEqual(puzzles.map(q=>q.type),['choice','choice','odd-one-out','ranking','country-board']);
  for(let i=0;i<5;i++){
   const q=puzzles[i],key='gf60-'+entry.key+'-q'+(i+1),source=registry[key];assert.ok(source,'Missing source key');assert.deepEqual(q.sourceKeys,[key]);assert.equal(q.sourceVersions[key],source.version);assert.equal(entry.rootReview.sourceVersions[key],source.version,'Root source review is stale');assert.equal(q.source,source.url);
   assert.deepEqual(source,p.bundle(item,i+1),'Source bundle changed; replay/re-review required');
   if(i<2)assert.equal(q.options.filter(x=>x===q.answer).length,1);
   if(i===2)assert.ok(q.rows.length>=4&&q.rows.length<=6);
   if(i===3)assert.equal(new Set(rankingIndices(q)).size,4);
   if(i===4){assert.ok(q.boardLimit>=7&&q.boardLimit<=10);const g=entry.picker?{...payload,guessNames:read(entry.picker.public)}:payload,pool=c.catalog(g,entry.game);assert.ok(pool.length>q.boardLimit);for(const r of q.rows.slice(0,q.boardLimit))assert.ok(c.text.resolveCatalogGuess(r[1],pool),'Unresolvable board answer '+r[1]);}
  }
  const rounds=puzzles.map((q,i)=>i<2?{attempts:[q.answer],gaveUp:false}:i===2?{attempts:['odd-out'],gaveUp:false}:i===3?{order:rankingIndices(q),gaveUp:false}:{guesses:[0,1,2,3,4],gaveUp:false});assert.equal(c.scorer.grade(entry.game,payload,{version:2,rounds}).points,15);
  for(const mode of ['correct','mixed'])for(const width of [390,1280])assert.ok(entry.uiTests.some(r=>r.mode===mode&&r.viewport.width===width&&r.candidateHash===c.digest(candidate)&&r.uiHash===plan.uiHash&&r.runtimeHash===entry.reviewRuntimeHash),'Missing current UI approval');
 }
 for(const definition of c.games.definitions){
  const game=definition.id,calendar=require('../lib/calendar-revision').historical('dist'+definition.calendar,read('dist'+definition.calendar)),before=plan.baselineCalendars[game],key=game==='country'?'releaseSchedule':'releases',additions=plan.editions.filter(e=>e.game===game);
  assert.deepEqual(calendar[key].slice(0,before[key].length),before[key],'Established dates changed');
  assert.deepEqual(calendar[key].slice(before[key].length,before[key].length+additions.length),additions.map(e=>e.release));
  for(const [k,v]of Object.entries(before))if(![key,'themeEditions'].includes(k))assert.deepEqual(calendar[k],v,'Calendar metadata changed');
  if(game==='country'){assert.deepEqual(calendar.themeEditions.slice(0,before.themeEditions.length),before.themeEditions);assert.deepEqual(calendar.themeEditions.slice(before.themeEditions.length,before.themeEditions.length+additions.length),additions.map(e=>e.manifestEntry),'New World manifest routing changed');}
  for(const entry of additions){const resolved=c.games.releaseFor(game,calendar,entry.release.date);assert.equal('dist'+resolved?.file,entry.payload.public,'Reviewed release path changed');}
  const ids=calendar[key].map(r=>r.edition||r.id);assert.equal(ids.length,new Set(ids).size);
  for(let i=before[key].length;i<calendar[key].length;i++){const day=new Date(calendar[key][i-1].date+'T12:00Z');day.setUTCDate(day.getUTCDate()+1);assert.equal(calendar[key][i].date,day.toISOString().slice(0,10));const r=c.games.releaseFor(game,calendar,calendar[key][i].date);assert.ok(r);assert.equal(read('dist'+r.file).id,r.edition);}
 }
 for(const held of plan.quarantine){assert.ok(held.reasons.length);assert.ok(!plan.editions.some(e=>e.key===held.key));}
 return {admitted:plan.admitted,quarantined:plan.shortfall,rounds:plan.admitted*5,sources:Object.keys(registry).length,establishedPayloadsProtected:Object.keys(plan.protectedPublicJSON).length-calendarFiles.size};
}
if(require.main===module)console.log(JSON.stringify(audit({releaseLock:process.argv.includes('--release-lock')}),null,2));module.exports={audit};
