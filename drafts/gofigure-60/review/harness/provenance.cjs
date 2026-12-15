// Bind each admitted round to saved source bytes, independently of its wording.
const fs=require('node:fs'),path=require('node:path'),c=require('./common.cjs');
const fileHash=file=>c.digest(fs.readFileSync(path.join(c.root,file)));
function report(item){const r=c.read(path.join(c.review,'reports',item.group+'.json'));return (r.editions||r.games).find(x=>x.reviewKey===item.key);}
function verdict(item){const r=report(item);return r.sourceEditorialStatus||r.status||r.verdict;}
function bundle(item,n){
 const prefix='drafts/gofigure-60/review/evidence/',urls=new Set,files=new Map,q=c.candidate(item).questions[n-1];urls.add(q.source);
 function add(file,expected,basis='Saved source artifact'){
  if(!file)return;if(files.has(file)){if(expected&&files.get(file).sha256!==expected)throw Error('Conflicting source receipt '+file);return;}const sha=fileHash(file);if(expected&&sha!==expected)throw Error('Source hash differs: '+file);files.set(file,{path:file,sha256:sha,basis});
 }
 let evidence;
 if(['world','nature'].includes(item.group)){
  const r=report(item).questions[n-1];
  if(item.group==='world'){
   evidence=prefix+'world/'+item.key+'-q'+n+'.verification.json';add(r.rawResponse,r.sha256);add(r.receipt);if(r.metadata)add(r.metadata,r.metadataSha256);if(r.metadataReceipt)add(r.metadataReceipt);
   if(item.key==='world-06'&&n===4){const metadata=prefix+'world/SP.POP.DPND-clarity-metadata.json',receiptFile=prefix+'world/SP.POP.DPND-clarity-metadata.receipt.json',receipt=c.read(path.join(c.root,receiptFile));add(metadata,receipt.sha256,'Official indicator age-group definition');add(receiptFile);urls.add(receipt.url);}
   const receipt=c.read(path.join(c.root,r.receipt));for(const value of [receipt.url,receipt.sourceUrl])if(value)urls.add(value);
  }else {evidence=prefix+'nature/'+item.key+'.verification.json';for(const s of r.sources){add(s.artifact,s.sha256,s.basis);urls.add(s.url);}}
 }else if(['pop','history'].includes(item.group)){
  evidence=report(item).evidencePath||prefix+item.group+'/'+item.key+'-evidence.json';const e=c.read(path.join(c.root,evidence));
  for(const s of e.snapshots||[])add(s.path,s.sha256,'Saved primary/provider extraction');
  const proof=(e.questionChecks||e.questions).find(x=>x.round===n);if(!proof)throw Error('No source check '+item.key+' Q'+n);
  for(const url of [proof.sourceUrl,...(proof.sourceUrls||[])])if(url)urls.add(url);
 }else {
  evidence=prefix+item.group+'/'+item.key+'-verification.json';const e=c.read(path.join(c.root,evidence));
  if(item.group==='mlb')for(const r of e.sourceReceipts.filter(r=>r.sourceQuery===q.sourceQuery)){add(r.snapshot,r.snapshotSHA256,'Frozen complete MLB provider population');urls.add(r.url);}
  else {
   const manifest=c.read(path.join(c.review,'evidence/nfl/source-manifest.json'));
   function fact(f){if(f.components)return f.components.forEach(fact);const r=manifest[f.rawSha256];if(!r)throw Error('Unpinned NFL fact');add(r.file,null,'Compressed official NFL response; decompressed hash pinned in '+evidence);urls.add(r.url);}
   for(const f of e.officialFacts)fact(f);
   if(n===5)add(e.boardCompleteness.cohortArtifact,e.boardCompleteness.cohortArtifactSHA256,'Complete frozen NFL regular-season eligibility cohort');
  }
 }
 add(evidence,null,'Round-level source replay and editorial proof');
 const artifacts=[...files.values()].sort((a,b)=>a.path.localeCompare(b.path));if(!artifacts.length)throw Error('Empty source bundle');
 const value={url:q.source,urls:[...urls].sort(),artifacts};return {...value,version:c.digest(value)};
}
module.exports={fileHash,report,verdict,bundle};
