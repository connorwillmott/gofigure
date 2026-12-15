// Intake and replay checks; a successful schema check is not factual approval.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const c=require('./common.cjs'),{rankingIndices,rankingScore}=require(c.root+'/dist/formats');
const out=path.join(c.review,'intake.json'),all=c.entries(),active=c.active();
const fingerprint=q=>(q.rows||[]).map(r=>[c.norm(r[1]),c.number(r[2])??c.norm(r[2])]);
const prior=active.flatMap(g=>c.scorer.puzzlesFor(g.game,g.payload).map((q,i)=>({game:g.game,date:g.date,edition:g.edition,round:i+1,theme:g.payload.theme,year:q.year,answer:q.answer,rows:fingerprint(q)})));
const results=[];
for(const item of all){
 const input=c.candidate(item),g=c.prepare(item,input),qs=c.canonical(item,g),pool=c.catalog(g,item.game),issues=[],overlap=[];
 const check=(condition,message)=>{if(!condition)issues.push(message);};
 check(qs.length===5,'Needs exactly five active questions');
 check(JSON.stringify(qs.map(q=>q?.type))===JSON.stringify(['choice','choice','odd-one-out','ranking','country-board']),'Wrong active question order');
 for(const [i,q]of qs.entries()){
  const label='Q'+(i+1);check(/^https:\/\//.test(q.source||''),label+' missing HTTPS source');check(!!q.attribution,label+' missing attribution');check(!!q.detail,label+' missing reveal detail');check(Array.isArray(q.rows),label+' missing rows');
  if(i<2){check(q.options?.length===4,label+' needs four choices');check(new Set(q.options?.map(c.norm)).size===4,label+' has duplicate choices');check(q.options?.filter(s=>s===q.answer).length===1,label+' answer missing or repeated');if(!q.hideRows)check(q.rows.length>=4,label+' has fewer than four clue rows');if(q.questionNote)check(!c.norm(q.questionNote).includes(c.norm(q.answer)),label+' context gives away answer');}
  if(i===2){check(q.rows.length>=4&&q.rows.length<=6,label+' needs five to seven choices including odd answer');check(!!q.oddOut?.country,label+' missing odd answer');check(!q.rows.some(r=>c.norm(r[1])===c.norm(q.oddOut?.country)),label+' repeats odd answer in ordinary choices');}
  if(i===3){const correct=rankingIndices(q);check(q.rows.length===4,label+' needs four ranked entities');check(correct.length===4&&new Set(correct).size===4&&correct.every(n=>Number.isInteger(n)&&n>=0&&n<4),label+' ranking order is not a permutation');}
  if(i===4){check(item.game==='country'?q.boardLimit<=q.rows.length&&q.rows.length<=10:q.boardLimit===q.rows.length,label+' board/reference length invalid');check(q.boardLimit>=7&&q.boardLimit<=10||q.boardLimit===6&&q.closedSetReason,label+' needs a complete top7–10 or documented closed set');check(new Set(q.rows.map(r=>c.norm(r[1]))).size===q.rows.length,label+' repeats an answer');check(pool.length>q.boardLimit,label+' picker effectively contains only answers');for(const r of q.rows.slice(0,q.boardLimit)){const resolved=c.text.resolveCatalogGuess(r[1],pool),key=item.game==='country'?c.text.canonicalCountry:c.norm;check(resolved&&key(resolved.name)===key(r[1]),label+' cannot accept '+r[1]);}}
  const rows=fingerprint(q),set=new Set(rows.map(JSON.stringify));
  for(const p of prior){const shared=p.rows.filter(r=>set.has(JSON.stringify(r)));if(shared.length>=3)overlap.push({round:i+1,previous:{game:p.game,edition:p.edition,date:p.date,round:p.round,theme:p.theme,answer:p.answer,year:p.year},shared:shared.length,newRows:rows.length,previousRows:p.rows.length,exact:shared.length===rows.length&&shared.length===p.rows.length});}
 }
 try{const rounds=qs.map((q,i)=>i<2?{attempts:[q.answer],gaveUp:false}:i===2?{attempts:['odd-out'],gaveUp:false}:i===3?{order:rankingIndices(q),gaveUp:false}:{guesses:[0,1,2,3,4],gaveUp:false});const result=c.scorer.grade(item.game,g,{version:2,rounds});check(result.points===15,'Server full-correct transcript does not score15');const reverse=[...rankingIndices(qs[3])].reverse();check(rankingScore(reverse,rankingIndices(qs[3])).points===0,'Reverse ranking does not score0');}
 catch(e){issues.push('Server grading: '+e.message);}
 results.push({key:item.key,game:item.game,id:g.id,theme:g.theme,candidateHash:c.digest(input),runtimeHash:c.digest(g),schemaIssues:issues,overlap});
}
const baseline=path.join(c.review,'baseline.json');
if(!fs.existsSync(baseline)){
 const paths=cp.execFileSync('git',['ls-files','dist'],{cwd:c.root,encoding:'utf8'}).trim().split('\n').filter(f=>f.endsWith('.json'));
 fs.writeFileSync(baseline,JSON.stringify({commit:cp.execFileSync('git',['rev-parse','HEAD'],{cwd:c.root,encoding:'utf8'}).trim(),handoff:'b54e8d75f8c673a8b9741f32be15d64e1188aced',uiHash:c.uiHash(),calendars:c.calendars(),publicJSON:Object.fromEntries(paths.map(file=>[file,c.digest(fs.readFileSync(path.join(c.root,file)))]))},null,2)+'\n');
}
fs.writeFileSync(out,JSON.stringify({generated:new Date().toISOString(),activeEditions:active.length,activeRounds:prior.length,uiHash:c.uiHash(),results},null,2)+'\n');
console.log(JSON.stringify({editions:results.length,schemaPassing:results.filter(r=>!r.schemaIssues.length).length,issues:results.filter(r=>r.schemaIssues.length).map(r=>({key:r.key,issues:r.schemaIssues})),overlapCandidates:results.filter(r=>r.overlap.length).map(r=>({key:r.key,matches:r.overlap.length,exact:r.overlap.filter(x=>x.exact).length}))},null,2));
