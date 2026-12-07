const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname,'..');

test('quality report uses Pacific days across DST and excludes future time', () => {
  const code = `
import datetime as d, importlib.util, json
s=importlib.util.spec_from_file_location('quality','scripts/question_quality_query.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
day=d.date.fromisoformat
now=d.datetime(2026,12,7,17,40,tzinfo=d.timezone.utc)
spring=m.build(day('2026-03-08'),day('2026-03-08'),now=now)['query']
assert "2026-03-08 08:00:00" in spring and "2026-03-09 07:00:00" in spring
fall=m.build(day('2026-11-01'),day('2026-11-01'),now=now)['query']
assert "2026-11-01 07:00:00" in fall and "2026-11-02 08:00:00" in fall
default=m.build(now=now)['query']
assert "2026-11-30 08:00:00" in default and "2026-12-07 08:00:00" in default
partial=m.build(include_today=True,now=now)['query']
assert "2026-12-01 08:00:00" in partial and "2026-12-07 17:40:00" in partial
for start,end in [('2026-12-08','2026-12-08'),('2026-12-06','2026-12-05'),('2026-01-01','2026-03-01')]:
 try:m.build(day(start),day(end),now=now)
 except ValueError:pass
 else:raise AssertionError('Invalid date range accepted')
print(json.dumps(m.build(now=now,offset=500)))
`;
  const result=spawnSync('python3',['-c',code],{cwd:root,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const input=JSON.parse(result.stdout);
  assert.equal(input.truncate,false);
  assert.match(input.query,/LIMIT 500 OFFSET 500/);
  assert.equal((input.query.match(/FROM events/g)||[]).length,1,'one bounded event scan');
  assert.match(input.query,/timestamp >=/);
  assert.match(input.query,/timestamp </);
  assert.match(input.query,/'legacy'/);
  assert.match(input.query,/GROUP BY edition, game, round_number, content_version/);
  assert.match(input.query,/uniqIf\(tuple\(person_id, properties.edition\)/);
  assert.doesNotMatch(input.query,/properties\.(guess|selectedAnswer|player_name|raw_guess)/);
});

test('CLI prints valid tool input and rejects unbounded or invalid ranges', () => {
  const run=(...args)=>spawnSync('python3',['scripts/question_quality_query.py',...args],{cwd:root,encoding:'utf8'});
  const good=run('--start','2026-11-30','--end','2026-12-06');
  assert.equal(good.status,0,good.stderr);
  assert.match(JSON.parse(good.stdout).query,/choice_first_correct_players/);
  assert.match(JSON.parse(good.stdout).query,/board_miss_events/);
  for(const args of [['--days','0'],['--start','2026-02-30'],['--offset','-1'],['--start','2026-01-01','--end','2026-03-01']]) assert.notEqual(run(...args).status,0);
});
