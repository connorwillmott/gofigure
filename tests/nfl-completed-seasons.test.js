const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {byDate,previous}=require('../lib/nfl-complete-seasons');
const {release}=require('../lib/social/catalog');
const calendar=require('../dist/nfl/schedule.json');
const name='dist/nfl/schedule.json';
const corrections=require('../content/nfl-complete-seasons/changes.json');
const scores=require('../content/nfl-complete-seasons/score-checks.json');
const old=previous(name,calendar);

test('completed seasons preserve dates and identities, including all prior games',()=>{
  const changed=calendar.releases.filter((r,i)=>r.file!==old.releases[i].file);
  assert.equal(changed.length,52);
  assert.deepEqual(calendar.releases.map(({date,id,day})=>[date,id,day]),old.releases.map(({date,id,day})=>[date,id,day]));
  for (const r of changed){
    assert.ok(r.date>'2026-12-30');
    assert.equal(byDate.get(r.date).file,r.file);
    assert.equal(byDate.get(r.date).id,r.id);
  }
  const tampered=structuredClone(calendar);
  tampered.releases.find(r=>r.date==='2027-01-07').file='day-13.json';
  assert.throws(()=>previous(name,tampered),/corrected NFL release/);
});

test('every corrected edition matches the scored version and uses unambiguous thresholds',()=>{
  assert.equal(scores.receipts.length,52);
  assert.equal(scores.transcripts,4316);
  for (const {id,date,theme} of corrections.entries){
    const {payload:p,edition}=release('nfl',date);
    assert.equal(edition,id);
    assert.equal(p.theme,theme);
    const proof=scores.receipts.find(e=>e.id===id);
    assert.equal(createHash('sha256').update(JSON.stringify(p)).digest('hex'),proof.hash);
    const [one,two,odd,rank,board]=p.questions;
    assert.equal(new Set(p.questions.map(q=>q.answer)).size,5);
    const value=row=>Number(row[2].replace(/[,%]/g,''));
    for(const q of [one,two]){
      assert.equal(new Set(q.options).size,4);
      assert.ok(q.options.includes(q.answer));
      for (const vals of Object.values(q.alternativeStats||{})) assert.notDeepEqual(vals,q.rows.map(value));
    }
    if(odd.oddThreshold)assert.ok(odd.rows.every(row=>value(row)>value(['','',odd.oddOut.value])),id);
    const direction=rank.rankingDirection==='ascending'?1:-1;
    if(direction===1)assert.match(rank.rankingPrompt,/earliest/);
    const values=rank.order.map(i=>value(rank.rows[i]));
    assert.ok(values.slice(1).every((v,i)=>(v-values[i])*direction>0),id);
    assert.equal(proof.checks,board.boardLimit);
    assert.ok(proof.misses>0);
    const early=new Set([...p.questions.slice(0,4).flatMap(q=>q.rows.map(r=>r[1])),odd.oddOut.country]);
    assert.ok(board.rows.filter(r=>early.has(r[1])).length<=2,id);
  }
});

test('completed draft and playoff events are distinct from incomplete season totals',()=>{
  assert.equal(release('nfl','2027-01-01').payload.questions[4].boardTeamHints.length,7);
  assert.match(release('nfl','2027-01-07').payload.theme,/Overtime/);
  assert.match(release('nfl','2027-01-14').payload.theme,/Divisional/);
  assert.ok(calendar.releases.filter(r=>r.date>'2026-12-30').every(r=>{
    const p=release('nfl',r.date).payload;
    return !/through (completed )?week\s*\d|2026 regular season|2016–2026 regular seasons/i.test(JSON.stringify([p.theme,r.themeLabel,p.questions]));
  }));
});

for(const mode of ['correct','mixed']){
  test('completed-season '+mode+' browser evidence covers every scored file at both widths',()=>{
    const report=require('../content/nfl-complete-seasons/browser-'+mode+'.json');
    assert.deepEqual(report.failures,[]);
    assert.equal(report.results.length,corrections.entries.length*2);
    for(const {date,id} of corrections.entries){
      const score=scores.receipts.find(s=>s.id===id);
      const results=report.results.filter(r=>r.key===id);
      assert.deepEqual(results.map(r=>r.viewport.width).sort((a,b)=>a-b),[390,1280]);
      for(const r of results){
        assert.equal(r.gameDate,date);
        assert.equal(r.mode,mode);
        assert.equal(r.runtimeHash,score.hash);
        assert.equal(r.submissionHash,release('nfl',date).hash);
        assert.equal(r.reviewedRounds,5);
        assert.ok(r.reloaded&&r.shared&&r.invalidChecked&&r.duplicatesChecked);
        if(mode==='mixed')assert.ok(r.decoyChecked);
        assert.deepEqual(r.roundPoints,mode==='correct'?[2,2,2,4,5]:[1,1,1,3,3]);
      }
    }
  });
}
