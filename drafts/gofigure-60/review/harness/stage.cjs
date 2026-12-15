// Materialize ONLY editions that passed every admission gate. Never deploys.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),c=require('./common.cjs'),p=require('./provenance.cjs');
const output='content/gofigure-60-publication',base=c.read(path.join(c.review,'baseline.json')),decisions=c.read(path.join(c.review,'admission-decisions.json'));
const worldOrder=['world-01','world-02','world-03','world-04','world-06','world-08','world-07','world-05','world-09','world-10'];
const all=c.entries().sort((a,b)=>a.group==='world'&&b.group==='world'?worldOrder.indexOf(a.key)-worldOrder.indexOf(b.key):0),reports=fs.readdirSync(c.review).filter(f=>/^browser-.*\.json$/.test(f)).map(f=>c.read(path.join(c.review,f)));
const write=(file,value)=>{fs.mkdirSync(path.dirname(path.join(c.root,file)),{recursive:true});fs.writeFileSync(path.join(c.root,file),JSON.stringify(value,null,2)+'\n');};
if(JSON.stringify(c.uiDependencies())!==JSON.stringify(base.uiDependencies))throw Error('A loaded UI dependency changed since review began');
if(c.uiHash()!==base.uiHash)throw Error('Shared UI changed since review began; refresh UI checks');
const current=c.calendars();if(JSON.stringify(current)!==JSON.stringify(base.calendars))throw Error('Calendars changed since review began');
for(const [file,hash]of Object.entries(base.publicJSON))if(p.fileHash(file)!==hash)throw Error('Existing public content changed: '+file);
const sources={},editions=[],quarantine=[],calendars=structuredClone(current);
 const intake=c.read(path.join(c.review,'intake.json'));
for(const item of all){
 const input=c.candidate(item),decision=decisions.editions.find(d=>d.key===item.key);if(!decision)throw Error('Missing root decision '+item.key);
 if(decision.candidateSha256!==p.fileHash('drafts/gofigure-60/review/candidates/'+item.group+'/'+item.key+'.json'))throw Error('Root review is stale '+item.key);
 if(decision.status!=='PASS'){
  const record={key:item.key,theme:input.theme,candidateSha256:p.fileHash('drafts/gofigure-60/review/candidates/'+item.group+'/'+item.key+'.json'),reasons:decision.reasons,sourceEditorial:p.report(item),published:false};
  write('drafts/gofigure-60/review/quarantine/'+item.key+'.json',record);quarantine.push({key:item.key,reasons:decision.reasons});continue;
 }
 if(intake.results.find(r=>r.key===item.key)?.candidateHash!==c.digest(input))throw Error('Stale draft validator '+item.key);
 if(intake.results.find(r=>r.key===item.key)?.runtimeHash!==c.digest(c.prepare(item,input)))throw Error('Stale runtime validator '+item.key);
 if(intake.results.find(r=>r.key===item.key)?.schemaIssues.length)throw Error('Draft validator failed '+item.key);
 if(decision.sourceReviewHash!==c.digest(p.report(item)))throw Error('Source editorial review changed '+item.key);
 if(!p.verdict(item).startsWith('PASS'))throw Error('Root cannot bypass source HOLD '+item.key);
 const tests=[];for(const mode of ['correct','mixed'])for(const width of [390,1280]){
  const run=reports.flatMap(r=>r.results).find(r=>r.key===item.key&&r.mode===mode&&r.viewport.width===width&&r.candidateHash===c.digest(input)&&r.uiHash===base.uiHash&&r.runtimeHash===c.digest(c.prepare(item,input))&&!r.published);
  if(!run)throw Error('Missing current UI gate '+item.key+' '+mode+' '+width);tests.push(run);
 }
 const runtime=c.prepare(item,input);delete runtime.reviewStatus;delete runtime.authoringHoldReasons;
 const qs=item.game==='country'?[runtime.questions[0],runtime.questions[1],runtime.countryGames.oddOneOut,runtime.questions[4],runtime.questions[3]]:runtime.questions;
 for(let n=1;n<=5;n++){
  const key='gf60-'+item.key+'-q'+n,source=p.bundle(item,n);if(decision.sourceVersions[key]!==source.version)throw Error('Source version changed '+key);sources[key]=source;qs[n-1].sourceKeys=[key];qs[n-1].sourceVersions={[key]:source.version};
 }
 // World has two representations of Q3; both must carry identical provenance.
 if(item.game==='country')runtime.questions[2]={...runtime.countryGames.oddOneOut,type:'free'};
 let picker=null;if(['nfl','mlb'].includes(item.game)){
  const names=runtime.guessNames;delete runtime.guessNames;
  const file='dist/'+item.game+'/'+runtime.playerCatalog,source=output+'/published/'+item.group+'/players/'+path.basename(file);write(source,names);write(file,names);picker={public:file,source,sha256:p.fileHash(file)};
 }
 const filename=runtime.id.toLowerCase()+'.json',publicFile=item.game==='country'?'dist/content/handoff/'+filename:'dist/'+item.game+'/games/'+filename,source=output+'/published/'+item.group+'/'+filename;
 write(publicFile,runtime);write(source,runtime);
 const calendar=calendars[item.game],key=item.game==='country'?'releaseSchedule':'releases',previous=calendar[key].at(-1),date=new Date(previous.date+'T12:00Z');date.setUTCDate(date.getUTCDate()+1);const day=date.toISOString().slice(0,10);
 let release,manifestEntry;
 if(item.game==='country'){
  release={date:day,edition:runtime.id};manifestEntry={id:runtime.id,index:Math.max(...calendar.editions.concat(calendar.themeEditions).map(e=>e.index))+1,file:'handoff/'+filename,theme:runtime.theme};calendar.themeEditions.push(manifestEntry);
 }else if(['nfl','mlb'].includes(item.game))release={id:runtime.id,day:Math.max(...calendar.releases.map(r=>r.day||0))+1,file:'games/'+filename,date:day};
 else release={date:day,edition:runtime.id,theme:runtime.theme,file:'games/'+filename,number:previous.number+1};
 calendar[key].push(release);
 editions.push({key:item.key,game:item.game,id:runtime.id,theme:runtime.theme,release,...(manifestEntry?{manifestEntry}:{}),payload:{public:publicFile,source,sha256:p.fileHash(publicFile),contentHash:c.digest(runtime)},picker,candidateSha256:p.fileHash('drafts/gofigure-60/review/candidates/'+item.group+'/'+item.key+'.json'),candidateHash:c.digest(input),reviewRuntimeHash:c.digest(c.prepare(item,input)),uiTests:tests,rootReview:decision});
}
write(output+'/sources.json',{schemaVersion:1,basis:'Saved provider responses/extractions and independently replayed facts; original retrieval dates are retained. Hashes do not themselves certify factual accuracy.',sources});
write(output+'/release.json',{schemaVersion:1,reviewedAt:'2026-12-14',handoff:base.handoff,baselineCommit:base.commit,uiHash:base.uiHash,uiDependencies:base.uiDependencies,baselineCalendars:base.calendars,protectedPublicJSON:base.publicJSON,editions,quarantine,requested:60,admitted:editions.length,shortfall:60-editions.length});
// Use the existing publishers, with the additive handoff layer, for all calendars.
for(const script of ['publish_daily_lineups.py','publish_pop_culture.py','publish_new_games.py'])cp.execFileSync('python3',['scripts/'+script],{cwd:c.root,stdio:'inherit'});
for(const game of ['nfl','mlb'])write('dist/'+game+'/schedule.json',calendars[game]);
console.log(JSON.stringify({admitted:editions.length,quarantined:quarantine.length,byGame:Object.fromEntries(['country','pop','history','nature','nfl','mlb'].map(game=>[game,editions.filter(e=>e.game===game).length])),lastDates:Object.fromEntries(Object.entries(calendars).map(([game,calendar])=>[game,(calendar.releaseSchedule||calendar.releases).at(-1).date]))},null,2));
