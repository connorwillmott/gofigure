/* Exact inverse of the independently authorized December20 future publication.
   Older admission checks continue against their unchanged original calendars. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file='content/curated-2026-12-20-publication/release.json';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
function plan(){const base=path.join(root,'content/curated-2026-12-20-publication'),lock=path.join(base,'publication-lock.json');if(fs.existsSync(path.join(base,'metadata-archive/manifest.json'))||(fs.existsSync(lock)&&JSON.parse(fs.readFileSync(lock)).metadataArchive))require(path.join(base,'metadata-reader.cjs')).ensure();if(!fs.existsSync(path.join(root,file)))return null;const p=JSON.parse(fs.readFileSync(path.join(root,file)));if(fs.existsSync(lock))assert.equal(digest(p),JSON.parse(fs.readFileSync(lock)).releaseCanonicalSha256,'Frozen curated publication plan changed');return p;}
// Replay only the exact additive release, never a partial or reordered calendar.
function beforeSeason(calendarPath,current){
 current=require('./nfl-complete-seasons').previous(calendarPath,current);
 const world=calendarPath==='dist/content/manifest.json',key=world?'releaseSchedule':'releases';
 const added=require('../content/weekly/2026-12-29/release.json').entries.filter(a=>
   world ? a.game==='country' : calendarPath==='dist/'+a.game+'/schedule.json');
 const ids=new Set(added.map(a=>a.id));
 if(!current[key]?.some(r=>ids.has(r.edition||r.id)))return current;
 assert.deepEqual(current[key].slice(-added.length),added.map(a=>a.release),'Season release changed');
 const earlier={...current,[key]:current[key].slice(0,-added.length)};
 if(world){
   assert.deepEqual(current.themeEditions.slice(-added.length),added.map(a=>a.themeEntry),'New World manifest routing changed');
   earlier.themeEditions=current.themeEditions.slice(0,-added.length);
 }
 return earlier;
}
function historical(calendarPath,current){
 current=beforeSeason(calendarPath,current);
 const p=plan(),e=p?.calendars[calendarPath];if(!e)return structuredClone(current);
 assert.ok(p.ready,'Curated holiday/source pins pending');assert.equal(p.schemaVersion,1);assert.equal(p.authorizedOn,'2026-12-20');assert.equal(p.protectedThrough,'2026-12-20');assert.equal(p.effectiveFrom,'2026-12-21');assert.equal(p.timeZone,'America/Los_Angeles');
 assert.equal(digest(e.before),e.beforeSha256);assert.equal(digest(e.after),e.afterSha256);
 const key=calendarPath==='dist/content/manifest.json'?'releaseSchedule':'releases';
 assert.deepEqual(e.before[key].filter(r=>r.date<=p.protectedThrough),e.after[key].filter(r=>r.date<=p.protectedThrough),'Protected date changed');
 const ids=e.after[key].map(r=>r.edition||r.id);assert.equal(ids.length,new Set(ids).size,'Duplicate curated release');
 for(let i=1;i<e.after[key].length;i++){const d=new Date(e.after[key][i-1].date+'T12:00Z');d.setUTCDate(d.getUTCDate()+1);assert.equal(e.after[key][i].date,d.toISOString().slice(0,10),'Curated calendar gap');}
 if(current[key].length<e.before[key].length)return structuredClone(current);
 if(calendarPath==='dist/content/manifest.json')assert.ok(digest(current.themeEditions)===digest(e.before.themeEditions)||digest(current.themeEditions)===digest(e.after.themeEditions),'New World manifest routing changed beyond exact curated before/after');
 assert.ok(digest(current)===e.beforeSha256||digest(current)===e.afterSha256,'Established dates changed beyond exact curated before/after: '+calendarPath);
 return structuredClone(e.before);
}
function forLegacyAudit(calendarPath,current){
 current=require('./nfl-complete-seasons').previous(calendarPath,current);
 const p=plan();if(!p?.calendars[calendarPath])return structuredClone(current);
 const key=calendarPath==='dist/content/manifest.json'?'releaseSchedule':'releases',ids=new Set(p.admissions.map(e=>e.id));if(!current[key].some(r=>ids.has(r.edition||r.id)))return structuredClone(current);
 assert.ok(p.ready,'Curated holiday/source pins pending');assert.equal(p.schemaVersion,1);assert.equal(p.authorizedOn,'2026-12-20');assert.equal(p.protectedThrough,'2026-12-20');assert.equal(p.effectiveFrom,'2026-12-21');assert.equal(p.timeZone,'America/Los_Angeles');
 const {before,after}=p.calendars[calendarPath];assert.equal(digest(before),p.calendars[calendarPath].beforeSha256);assert.equal(digest(after),p.calendars[calendarPath].afterSha256);const rows=current[key],n=after[key].length,extending=new Set(key==='releaseSchedule'?[key,'themeEditions']:[key]),metadata=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!extending.has(k)));
 assert.deepEqual(metadata(current),metadata(after),'Established calendar metadata changed: '+calendarPath);
 const identifiers=rows.map(r=>r.edition||r.id);assert.ok(identifiers.every(Boolean)&&new Set(identifiers).size===identifiers.length,'Calendar has duplicate/missing edition IDs');
 const later=(day,offset)=>{const d=new Date(day+'T12:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);};
 if(key==='releaseSchedule'){const routes=new Set([...current.editions,...current.themeEditions].map(r=>r.id));assert.ok(identifiers.every(id=>routes.has(id)),'Future World edition is absent from manifest');}
 for(let i=1;i<rows.length;i++)assert.equal(rows[i].date,later(rows[0].date,i),'Established dates changed; calendar append is not consecutive');
 assert.deepEqual(rows.filter(r=>r.date<=p.protectedThrough),before[key].filter(r=>r.date<=p.protectedThrough),'Established calendar prefix changed: protected dates');
 if(key==='releaseSchedule'){const routes=new Set([...current.editions,...current.themeEditions].map(r=>r.id));assert.ok(identifiers.every(id=>routes.has(id)),'Future World edition is absent from manifest');assert.deepEqual(current.themeEditions.slice(0,after.themeEditions.length),after.themeEditions,'New World manifest routing changed beyond exact curated before/after');}
 assert.deepEqual(rows.slice(0,n),after[key],'Established calendar prefix changed beyond exact curated before/after');
 const result=structuredClone(before),tail=structuredClone(rows.slice(n));tail.forEach((r,i)=>{r.date=later(before[key].at(-1).date,i+1);for(const field of ['number','queuePosition'])if(field in r)r[field]=before[key].length+i+1;});result[key].push(...tail);
 if(key==='releaseSchedule')result.themeEditions.push(...structuredClone(current.themeEditions.slice(after.themeEditions.length)));
 return result;
}
module.exports={beforeSeason,historical,forLegacyAudit,plan,digest};
