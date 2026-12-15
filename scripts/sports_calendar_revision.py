#!/usr/bin/env python3
"""Explicit, future-only editorial revision; historical data and approvals stay frozen."""
import copy,hashlib,json,re
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
POLICY='content/sports-recency/plan.json'
ARCHIVE='content/sports-recency/legacy-calendars.json'
EFFECTIVE_FROM='2026-12-15'
def encoded(value):return (json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
def digest(value):return hashlib.sha256(encoded(value)).hexdigest()
def read_file(name):return json.loads((ROOT/name).read_text())
def legacy_calendar(sport,read=read_file):
 entry=read('content/prepared-120-publication/sports-release-plan.json')['sports'][sport]
 meta=read('content/prepared-120-publication/protected-baseline.json')['calendars'][f'dist/{sport}/schedule.json']
 releases=entry['baselineReleases']+[{k:v for k,v in r.items()if k not in ('source','sourceSha256')}for r in entry['extensions']]
 return {**meta,'releases':releases}
def years(payload):
 return {int(y)for q in payload['questions']for y in re.findall(r'\b(?:19|20)\d{2}\b',str(q.get('year','')))}
def expected_revision(sport,read=read_file):
 policy=read(POLICY)
 lock='content/sports-recency/publication-lock.json'
 if (ROOT/lock).exists():assert digest(policy)==read(lock)['originalPlanSHA256'],'Established sports audience revision changed'
 assert policy['effectiveFrom']==EFFECTIVE_FROM,'Sports correction cutoff changed'
 assert policy['audience']=='average player around 30','Sports audience policy changed'
 original=legacy_calendar(sport,read);saved=read(ARCHIVE)[sport]
 assert saved==original,'Archived sports calendar differs from immutable approval inputs'
 entry=policy['sports'][sport];assert entry['originalCalendarSHA256']==digest(original),'Sports calendar receipt differs'
 old={r['id']:r for r in original['releases']};past=[r for r in original['releases']if r['date']<EFFECTIVE_FROM]
 queue=entry['futureIds'];assert len(queue)==len(set(queue))and queue,'Sports revision repeats or omits all future games'
 assert len(set(queue)&{r['id']for r in past})==0,'Already played game reused in future lineup'
 assert set(queue)<=set(old),'Sports revision includes an unreviewed source edition'
 pending={r['id']for r in original['releases']if r['date']>=EFFECTIVE_FROM}
 assert set(entry['deferredIds'])==pending-set(queue),'Sports deferral list differs from actual selection'
 assert set(queue)|set(entry['deferredIds'])==pending,'Sports revision lost an edition record'
 releases=copy.deepcopy(past);last_exception=-99;exception_count=0
 for offset,ident in enumerate(queue):
  source=old[ident];payload=read(str(Path(f'dist/{sport}')/source['file']));periods=years(payload)
  assert periods and max(periods)<=2026,'Missing or future sports period: '+ident
  item=copy.deepcopy(source);item['date']=str(date.fromisoformat(EFFECTIVE_FROM)+timedelta(days=offset))
  if 'queuePosition'in item:item['queuePosition']=len(past)+offset+1
  note=entry.get('exceptions',{}).get(ident)
  if min(periods)<2016:
   assert note and len(note['reason'])>=40 and len(note['familiarBoardAnswers'])>=5 and note['sources'],'Older sports edition lacks recognition evidence: '+ident
   assert set(note['familiarBoardAnswers'])<={r[1]for r in payload['questions'][4]['rows']},'Familiarity note names players outside board: '+ident
   assert offset-last_exception>=7,'Older sports exceptions are too close'
   assert note['displayTheme'] and any(str(year)in note['displayTheme']for year in periods),'Exception title must disclose its season or named cohort year'
   item['themeLabel']=note['displayTheme'];last_exception=offset;exception_count+=1
  elif note:raise AssertionError('Modern edition unnecessarily labelled historical: '+ident)
  releases.append(item)
 assert exception_count/len(queue)<=.15,'Too many historical exceptions for this audience'
 from sports_additions import admissions
 for record in admissions(sport,read):
  payload=read(record['source']);periods=years(payload);ident=record['id'];assert ident not in {r['id']for r in releases},'New sports edition is reused'
  assert periods and max(periods)<=policy['currentSeasonCutoff'],'Sports addition includes future-season facts'
  slot=len(releases)-len(past);item={k:record[k]for k in ['id','day','file']};item['date']=str(date.fromisoformat(EFFECTIVE_FROM)+timedelta(days=slot))
  if min(periods)<2016:
   note=record.get('exception');assert note and len(note['reason'])>=40 and len(note['familiarBoardAnswers'])>=5 and note['sources'],'Sports addition needs historical recognition review'
   assert set(note['familiarBoardAnswers'])<={r[1]for r in payload['questions'][4]['rows']},'Historical addition names people outside its board'
   assert slot-last_exception>=7,'New historical exception is too close'
   assert any(str(y)in note['displayTheme']for y in periods),'Historical addition title omits its year'
   item['themeLabel']=note['displayTheme'];last_exception=slot;exception_count+=1
  releases.append(item)
 assert exception_count/(len(releases)-len(past))<=.15,'Sports additions create too many historical exceptions'
 return {**original,'releases':releases}
def _validate_current(sport,current,read=read_file):
 expected=expected_revision(sport,read);prefix=expected['releases'];actual=current['releases']
 assert {k:v for k,v in current.items()if k!='releases'}=={k:v for k,v in expected.items()if k!='releases'},'Sports calendar metadata changed'
 assert actual[:len(prefix)]==prefix,'Approved sports recency lineup changed: '+sport
 ids=[r['id']for r in actual];assert len(ids)==len(set(ids)),'Sports calendar reuses an edition'
 for offset,release in enumerate(actual[len(prefix):],1):
  assert release['date']==str(date.fromisoformat(prefix[-1]['date'])+timedelta(days=offset)),'Sports calendar append has a gap'
  payload=read(str(Path(f'dist/{sport}')/release['file']));assert payload['id']==release['id'],'Sports calendar append identity differs'
  period=years(payload);assert period and min(period)>=2016 and max(period)<=date.today().year,'New sports append needs current-era facts or a separately reviewed historical exception'
 return expected
def validate_current(sport,current,read=read_file):
 from daily_calendar_revision import historical
 return _validate_current(sport,historical(f'dist/{sport}/schedule.json',current,read),read)

def apply_revision(sport,schedule,read=read_file):
 if not (ROOT/POLICY).exists():return schedule
 original=legacy_calendar(sport,read);expected=expected_revision(sport,read)
 if schedule==original:return expected
 validate_current(sport,schedule,read);return schedule

def calendar_for_original_audit(store,path,current,release_lock=False):
 sport=next((sport for sport in ['nfl','mlb']if path==f'dist/{sport}/schedule.json'),None)
 if not sport or not store.exists(POLICY):return current
 assert not release_lock,'The one-time old release lock excludes subsequent authorized sports calendar revisions'
 validate_current(sport,current,store.read)
 # Validate archival approvals against their original dates, independently from
 # the user's later, explicit future-only scheduling change. All original source
 # files, questions, catalogs, hashes and approval receipts remain checked.
 return legacy_calendar(sport,store.read)

if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--write',action='store_true');parser.add_argument('--check',action='store_true');args=parser.parse_args()
 for sport in ['nfl','mlb']:
  expected=expected_revision(sport);path=ROOT/f'dist/{sport}/schedule.json'
  if args.write:path.write_bytes(encoded(expected))
  else:validate_current(sport,read_file(f'dist/{sport}/schedule.json'))
  history=[r for r in expected['releases']if r['date']<EFFECTIVE_FROM];future=expected['releases'][len(history):]
  print(json.dumps({'game':sport,'preservedPlayedDates':len(history),'futureGames':len(future),'through':future[-1]['date'],'basis':'Audience and calendar review; existing source payloads remain unchanged.'}))
