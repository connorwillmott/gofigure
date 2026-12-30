// Frozen source approvals and the current public lineup are distinct after the
// explicitly authorized December 14 audience review. Keep testing both.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),read=file=>JSON.parse(fs.readFileSync(path.join(root,file)));
const legacy=read('content/sports-recency/legacy-calendars.json');
const handoff=read('content/gofigure-60-publication/release.json');
const plan=read('content/sports-recency/plan.json'),additions=read('content/sports-recency/additions.json');
const archivedExpectedFuture=sport=>[...plan.sports[sport].futureIds,...additions.sports[sport].map(r=>r.id),...handoff.editions.filter(e=>e.game===sport).map(e=>e.id)];
const curated=require('../../lib/curated-publication').plan();
const season=require('../../content/weekly/2026-12-29/release.json').entries;
module.exports={legacy,plan,additions,handoff,archivedExpectedFuture,current:sport=>read('dist/'+sport+'/schedule.json'),expectedFuture:sport=>curated?.ready?curated.calendars['dist/'+sport+'/schedule.json'].after.releases.filter(r=>r.date>=plan.effectiveFrom).map(r=>r.id).concat(season.filter(e=>e.game===sport).map(e=>e.id)):archivedExpectedFuture(sport)};
