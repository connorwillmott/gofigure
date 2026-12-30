/* Replay historical admission receipts against their original date assignment.
   Only the explicit future permutation is reversible; content remains frozen. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file='content/schedule-review-2026-12-15/revision.json';
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
function historical(calendarPath,current){
 current=require('./curated-publication').beforeSeason(calendarPath,current);
 // Undo only the exact approved weekly tail before replaying the older calendar.
 const scheduled=require('../content/weekly/2026-12-27/release.json').entries
   .filter(a=>'dist/'+a.game+'/schedule.json'===calendarPath).map(a=>a.release);
 if(scheduled.length && current.releases.some(r=>scheduled.some(a=>a.edition===r.edition))){
   assert.deepEqual(current.releases.slice(-scheduled.length),scheduled,'Weekly release changed');
   current={...current,releases:current.releases.slice(0,-scheduled.length)};
 }
 current=require('./curated-publication').forLegacyAudit(calendarPath,current);
 if(!fs.existsSync(path.join(root,file)))return current;
 const plan=JSON.parse(fs.readFileSync(path.join(root,file))),entry=plan.calendars[calendarPath];if(!entry)return current;
 assert.equal(plan.effectiveFrom,'2026-12-16');assert.equal(plan.authorizedOn,'2026-12-15');assert.equal(plan.version,1);
 const before=entry.before;assert.equal(crypto.createHash('sha256').update(JSON.stringify(canonical(before))).digest('hex'),entry.baselineSha256,'Calendar baseline changed');
 const dates=Object.keys(entry.moves);assert.deepEqual([...dates].sort(),Object.values(entry.moves).sort());assert.ok(dates.every(d=>d>=plan.effectiveFrom));
 const after=structuredClone(before),byDate=new Map(before.releases.map(r=>[r.date,r]));
 after.releases=before.releases.map(r=>{if(!entry.moves[r.date])return r;const moved=structuredClone(byDate.get(entry.moves[r.date]));assert.ok(moved);moved.date=r.date;for(const key of ['number','queuePosition'])if(key in r)moved[key]=r[key];return moved;});
 const n=before.releases.length;if(current.releases.length<n)return current;
 assert.deepEqual(Object.fromEntries(Object.entries(current).filter(([k])=>k!=='releases')),Object.fromEntries(Object.entries(before).filter(([k])=>k!=='releases')));
 const prefix=current.releases.slice(0,n);assert.ok(JSON.stringify(canonical(prefix))===JSON.stringify(canonical(before.releases))||JSON.stringify(canonical(prefix))===JSON.stringify(canonical(after.releases)),'Established dates changed beyond authorized permutation');
 return {...current,releases:[...structuredClone(before.releases),...current.releases.slice(n)]};
}
module.exports={historical};
