/* Use the reviewed desk's exact catalog precedence and alias hydration. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'../..'),desk=require('../../drafts/curated-games-2026-12-20/review/server.cjs');
const digest=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(path.resolve(root,f))),write=(f,x)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(x,null,2)+'\n');};
const selection=read('content/curated-2026-12-20-publication/selection.json'),deferred=new Set(selection.deferredKeys);
const reviewedEntries=read('drafts/curated-games-2026-12-20/manifest.json').entries,reviewed=new Map(reviewedEntries.map(e=>[e.key,e]));
// The desk may now show admitted public copies. Always hydrate the frozen
// original manifest paths, never re-import our own publication metadata.
const items=reviewedEntries.filter(e=>!deferred.has(e.key)).map(e=>({...e,file:path.resolve(root,'drafts/curated-games-2026-12-20',e.file)}));
for(const h of selection.holidays||[])if(h.file&&fs.existsSync(path.resolve(root,h.file))){const payload=read(h.file);items.push({key:'holiday/'+h.game+'/'+payload.id,group:h.game,game:h.game,file:path.resolve(root,h.file),payload});}
const records=[];
for(const item of items){
 const candidate=read(item.file),prepared=desk.prepare({...item,payload:candidate});
 const approval=reviewed.get(item.key);if(approval&&(digest(candidate)!==approval.candidateHash||digest(prepared)!==approval.runtimeHash))throw Error('Candidate or exact catalog hydration changed since root review: '+item.key+' '+JSON.stringify({candidate:digest(candidate),expectedCandidate:approval.candidateHash,runtime:digest(prepared),expectedRuntime:approval.runtimeHash}));
 const file=path.join(__dirname,'prepared',item.group,candidate.id.toLowerCase()+'.json.gz');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,zlib.gzipSync(Buffer.from(JSON.stringify(prepared,null,2)+'\n'),{mtime:0}));
 records.push({key:item.key,group:item.group,game:item.group==='world'?'country':item.group,id:candidate.id,theme:candidate.theme,candidateFile:path.relative(root,item.file),candidateRawSha256:digest(fs.readFileSync(item.file)),candidateHash:digest(candidate),preparedFile:path.relative(root,file),preparedRawSha256:digest(fs.readFileSync(file)),preparedHash:digest(prepared),catalogNames:prepared.guessNames?.length||0});
}
write(path.join(__dirname,'inputs.json'),{method:'Exact current private server.prepare; no matcher/value recreation',helperFile:'drafts/curated-games-2026-12-20/review/server.cjs',helperSha256:digest(fs.readFileSync(path.join(root,'drafts/curated-games-2026-12-20/review/server.cjs'))),records});
console.log(JSON.stringify({materialized:records.length}));
