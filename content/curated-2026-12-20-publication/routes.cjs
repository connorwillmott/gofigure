/* Read-only comparison of real frontend and backend date-to-payload routing. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),games=require('../../dist/games'),social=require('../../lib/social/catalog');
const read=f=>JSON.parse(fs.readFileSync(path.resolve(root,f))),digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function audit({planned=false}={}){require('./metadata-reader.cjs').ensure();const library=path.join(__dirname,'library/snapshots'),archive=read('content/curated-2026-12-20-publication/library-archive/manifest.json');if(!fs.existsSync(library)||archive.members.some(m=>!fs.existsSync(path.join(library,m.file))))require('node:child_process').execFileSync('python3',[path.join(__dirname,'library_archive.py')],{cwd:root});const p=read('content/curated-2026-12-20-publication/release.json'),admitted=new Map(p.admissions.map(e=>[e.id,e]));let total=0,added=0;
 for(const d of games.definitions){const entry=p.calendars['dist'+d.calendar],calendar=planned?entry.after:read('dist'+d.calendar),key=d.id==='country'?'releaseSchedule':'releases';if(!planned){
   const expected=structuredClone(entry.after);
   for(const batch of ['2026-12-27','2026-12-29'])for(const a of read('content/weekly/'+batch+'/release.json').entries){
    if(a.game!==d.id)continue;
    expected[key].push(a.release);
    if(a.themeEntry)expected.themeEditions.push(a.themeEntry);
   }
   assert.deepEqual(require('../../lib/nfl-complete-seasons').previous('dist'+d.calendar,calendar),expected);
  }
  for(const row of calendar[key]){const id=row.edition||row.id,r=games.releaseFor(d.id,calendar,row.date);assert.equal(r.edition,id);const a=admitted.get(id),payload=read(planned&&a?a.payload.source:'dist'+r.file);if(a){const corrected=!planned&&d.id==='nfl'&&require('../../lib/nfl-complete-seasons').byDate.get(row.date);assert.equal('dist'+r.file,corrected?'dist/nfl/'+corrected.file:a.payload.public);assert.equal(payload.id,id);added++;}if(!planned){const backend=social.release(d.id,row.date),submission={...payload};if(['nfl','mlb'].includes(d.id))delete submission.guessNames;assert.equal(backend.edition,id);assert.equal(backend.hash,digest(submission),'Actual client/server submission fingerprint differs');}total++;}
  const end=new Date(calendar[key].at(-1).date+'T20:00Z');end.setUTCDate(end.getUTCDate()+1);assert.equal(games.releaseFor(d.id,calendar,end.toISOString().slice(0,10)),null);
 }
 assert.equal(games.pacificDate(new Date('2026-12-21T07:59:59.999Z')),'2026-12-20');assert.equal(games.pacificDate(new Date('2026-12-21T08:00:00.000Z')),'2026-12-21');
 return {stage:planned?'Planned routing only; calendars not assumed applied':'Actual frontend/backend published-file routing; no account/API/database calls',games:added,calendarRows:total,pacificMidnight:true,noCycling:true};}
if(require.main===module)console.log(JSON.stringify(audit({planned:process.argv.includes('--planned')})));
module.exports={audit};
