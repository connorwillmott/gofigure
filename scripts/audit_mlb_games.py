#!/usr/bin/env python3
"""Independent source/structure/identity/date/leakage audit for the MLB release."""
import collections,datetime as dt,gzip,hashlib,json,pathlib,re
ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(p):return json.loads(p.read_text())
def audit():
 bank={}
 for f in (ROOT/'content/mlb/observations').glob('*.json.gz'):bank.update(json.loads(gzip.decompress(f.read_bytes())))
 from prepared_sports_publication import PLAN, validate_published
 extensions=validate_published('mlb') if PLAN.exists() else 0
 for f in (ROOT/'content/prepared-120-publication/sources/mlb').glob('*.json.gz'):
  key=f.name.removesuffix('.json.gz');table=json.loads(gzip.decompress(f.read_bytes()))
  if key in bank:assert bank[key]['records']==table['records'] and bank[key]['url']==table['url'],f'Conflicting frozen MLB query: {key}'
  bank[key]=table
 from sports_calendar_revision import POLICY, validate_current, legacy_calendar
 public_schedule=load(ROOT/'dist/mlb/schedule.json');assert public_schedule['timeZone']=='America/Los_Angeles'
 if (ROOT/POLICY).exists():validate_current('mlb',public_schedule)
 schedule=legacy_calendar('mlb') if (ROOT/POLICY).exists() else public_schedule
 dates=[r['date']for r in schedule['releases']];assert len(dates)==30+extensions and len(set(dates))==len(dates)
 start=dt.date.fromisoformat(dates[0]);assert dates==[str(start+dt.timedelta(days=n))for n in range(len(dates))]
 def numeric(r,key):
  value=r['stats'][key.removeprefix('p_')]
  if key=='p_inningsPitched':
   a,b=str(value).split('.');assert int(b)<3;return int(a)*3+int(b)
  return float(value)
 def display(r,key):
  value=r['stats'][key.removeprefix('p_')]
  return str(value)if key=='p_inningsPitched'else f'{float(value):.3f}'[1:]if key=='avg'else f'{float(value):.2f}'if key=='p_era'else f'{int(value):,}'
 fingerprints={};mc=collections.Counter();odd_stats=collections.Counter();review=[];source_values=0
 for release in schedule['releases']:
  g=load(ROOT/'dist/mlb'/release['file']);assert g['id']==release['id'];assert g['revision']==1 and g['entity']=='player'
  qs=g['questions'];assert [q['type']for q in qs]==['choice','choice','odd-one-out','ranking','country-board']
  names=load(ROOT/'dist/mlb'/g['playerCatalog']);assert len(names)>500 and len(names)==len(set(names))
  before=set()
  for i,q in enumerate(qs):
   source=bank[q['sourceQuery']];assert q['source']==source['url']and source['url'].startswith('https://statsapi.mlb.com/api/v1/stats?')
   assert re.fullmatch('[0-9a-f]{64}',source['rawSha256']);assert str(q['year'])in q['detail']and'regular season'in q['detail']
   records={r['id']:r for r in source['records']};assert len(records)==len(source['records'])and q['rows']
   checked=[]
   for row,player_id in zip(q['rows'],q['playerIds'],strict=True):
    r=records[player_id];assert r['name']==row[1]and row[1]in names and display(r,q['statKey'])==row[2],(g['id'],i,row)
    checked.append(r);source_values+=1
    if i<4:before.add(row[1])
   fingerprint=json.dumps([q['sourceQuery'],q['statKey'],sorted((r['id'],display(r,q['statKey']))for r in checked)],sort_keys=True)
   assert fingerprint not in fingerprints,(g['id'],fingerprints.get(fingerprint));fingerprints[fingerprint]=g['id']
   if i<2:
    assert len(q['options'])==len(set(q['options']))==4 and q['answer']in q['options'];mc[q['answer']]+=1
    for key,values in q['alternativeStats'].items():assert values==[r['stats'].get(key.removeprefix('p_'),0)for r in checked];source_values+=len(values)
   if i==2:
    odd_stats[q['answer']]+=1
    r=records[q['oddPlayerId']];odd=q['oddOut'];assert [r['name'],display(r,q['statKey'])]==[odd['country'],odd['value']];assert all(numeric(x,q['statKey'])>numeric(r,q['statKey'])for x in checked);assert len(checked)==5;before.add(r['name'])
   if i==3:
    assert len(q['rows'])==4 and sorted(q['order'])==list(range(4));v=[numeric(checked[n],q['statKey'])for n in q['order']];assert v==sorted(v,reverse=True)and len(set(v))==4
   if i==4:
    assert 7<=q['boardLimit']<=10 and len(q['rows'])==q['boardLimit'];assert str(q['boardLimit'])in q['boardTitle']and str(q['year'])in q['boardTitle']and'regular season'in q['boardTitle']
    threshold=min(numeric(r,q['statKey'])for r in checked)
    pool=list(records.values())
    if q['statKey']=='avg':pool=[r for r in pool if r['stats']['plateAppearances']>=(186 if q['year']==2020 else 447 if q['year']==1995 else 502)]
    # Membership equivalence protects every tie and every valid top entry.
    assert {r['id']for r in pool if numeric(r,q['statKey'])>=threshold}==set(q['playerIds']),(g['id'],'incomplete board')
    v=[numeric(r,q['statKey'])for r in checked];assert v==sorted(v,reverse=True)
    exposed=before&{r['name']for r in checked};assert len(exposed)<=3,(g['id'],'earlier answers',exposed)
    review.append({'edition':g['id'],'theme':g['theme'],'boardCount':len(checked),'earlierBoardAnswers':sorted(exposed),'source':'verified against complete frozen MLB cohort'})
  assert len({(q['sourceQuery'],q['statKey'])for q in qs})==5
 # Independent MLB QUALIFIED queries protect shortened-season qualification.
 for year,day in [(1995,9),(2017,29)]:
  proof=json.loads(gzip.decompress((ROOT/f'content/mlb/qualification-checks/{year}.json.gz').read_bytes()))['stats'][0]['splits'];q=load(ROOT/f'dist/mlb/day-{day}.json')['questions'][4];top=sorted(proof,key=lambda r:-float(r['stat']['avg']))[:q['boardLimit']];assert {r['player']['id']for r in top}==set(q['playerIds'])
 # Other existing games cannot share these player-stat datasets. Compare full
 # question/answer identities too, without treating generic labels as repeats.
 prior=[]
 for file in list((ROOT/'dist/nfl').glob('day-*.json'))+list((ROOT/'dist/pop/games').glob('*.json')):
  for q in load(file)['questions']:prior.append((q.get('answer'),json.dumps(q.get('rows'),sort_keys=True)))
 for release in schedule['releases']:
  for q in load(ROOT/'dist/mlb'/release['file'])['questions']:assert(q['answer'],json.dumps(q['rows'],sort_keys=True))not in prior
 print(json.dumps({'sourceArchiveGames':len(dates),'sourceArchiveRounds':len(dates)*5,'scheduledGames':len(public_schedule['releases']),'scheduledThrough':public_schedule['releases'][-1]['date'],'frozenBaselineGames':30,'reviewedExtensions':extensions,'verifiedTeamAssignments':len(load(ROOT/'content/mlb/player-teams.json')),'seasonTeamLogos':len(load(ROOT/'content/mlb/team-logo-sources.json')),'frozenOfficialQueries':len(bank),'observations':sum(len(q['records'])for q in bank.values()),'displayAndDistractorValuesReplayed':source_values,'distinctCorrectMCStats':len(mc),'correctMCStats':mc,'oddOneOutStats':odd_stats,'exactRepeatedDatasets':0,'maxEarlierBoardAnswers':max(len(r['earlierBoardAnswers'])for r in review),'firstDate':dates[0],'lastDate':dates[-1]},indent=2))
 return review
if __name__=='__main__':audit()
