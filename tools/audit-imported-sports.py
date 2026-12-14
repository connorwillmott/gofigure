#!/usr/bin/env python3
"""Independent replay and current/held-content comparison for weekly sports drafts."""
import collections,csv,gzip,hashlib,html,io,json,pathlib,re,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1];B=ROOT/'content/weekly/2026-12-13';S=B/'sources/sports'
def load(p):return json.loads(p.read_text())
LOCATIONS=json.loads((ROOT/'content/sports-recency/evidence-locations.json').read_text())
def raw(p):
 if not p.exists():p=ROOT/LOCATIONS[str(p.relative_to(ROOT))]
 assert p.resolve().is_relative_to(ROOT)
 return gzip.decompress(p.read_bytes())if p.suffix=='.gz'else p.read_bytes()
def norm(s):return re.sub('[^a-z0-9]+',' ',''.join(c for c in __import__('unicodedata').normalize('NFKD',s.lower().replace("'",''))if not __import__('unicodedata').combining(c))).strip()
def sig(q):return q['answer'],str(q['year']),tuple(sorted((norm(r[1]),float(str(r[2]).replace(',','')))for r in q['rows']+([['',q['oddOut']['country'],q['oddOut']['value']]]if q.get('oddOut')else[])))
def table_rows(body):
 out=[]
 for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',body.decode(),re.S|re.I):
  cells=re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>',tr,re.S|re.I)
  out.append([' '.join(html.unescape(re.sub('<[^>]+>',' ',c)).split())for c in cells])
 return out
manifest=load(S/'manifest.json');bytes_by_hash={}
for path,receipt in manifest.items():
 data=raw(ROOT/path);assert hashlib.sha256(data).hexdigest()==receipt['sha256'],path;bytes_by_hash[receipt['sha256']]=data
observations=load(S/'nfl-observations.json');facts={};source_checks=0
ESPN={'rushing_yards':('rushing','rushingYards'),'receiving_yards':('receiving','receivingYards')}
def verify(p):
 global source_checks
 if p.get('components'):
  for part in p['components']:verify(part)
  assert p['value']==sum(x['value']for x in p['components']);return
 data=bytes_by_hash[p['rawSha256']]
 if p.get('provider','').startswith('ESPN'):
  j=json.loads(data);category,key=ESPN[p['metric']];v=[x['value']for c in j['splits']['categories']if c['name']==category for x in c['stats']if x['name']==key];assert v==[p['value']];assert f'/{p["year"]}/types/2/'in j['$ref'];identity=json.loads(raw(ROOT/p['identityFile']));assert identity['id']=='3116385'and identity['fullName']=='Joe Mixon'
 else:
  rows=table_rows(data);declared=p['seasonRows'];col=p['column'];values=[]
  for d in declared:
   header=None;matched=False
   for row in rows:
    if row and row[0]in ['YEAR','Player']:header=row;continue
    if header and all(key in header for key in d)and all(len(row)>header.index(key)and row[header.index(key)]==value for key,value in d.items()):matched=True;break
   assert matched,(p['name']if'name'in p else p['playerId'],'raw primary header/row/column association absent')
   assert col in d;values.append(float(d[col].replace(',','')))
   if'YEAR'in d:assert d['YEAR']==str(p['year'])
  assert sum(values)==p['value'],p
 source_checks+=1
for p in observations:
 verify(p);key=(p['edition'],p['round'],p['playerId'],p['metric']);assert key not in facts or facts[key]['value']==p['value'];facts[key]=p
historical={};old_games={}
for sport in ['nfl','mlb']:
 files=list((ROOT/'dist'/sport).glob('day-*.json'))+list((ROOT/'dist/prepared'/sport).glob('*.json'))+list((ROOT/'content/prepared-120-publication/games'/sport).glob('*.json'));byid={}
 for p in files:g=load(p);byid[g.get('id',p.name)]=g
 old_games[sport]=list(byid.values());historical[sport]={sig(q)for g in byid.values()for q in g['questions']}
weekly_rounds=[];reports=[];counts=collections.Counter();new_sigs={s:set()for s in ['nfl','mlb']};near=[];boards=[]
for sport in ['nfl','mlb']:
 for path in sorted((B/'games'/sport).glob('*.json')):
  g=load(path);assert g['id']not in {x.get('id')for x in old_games[sport]};assert len(g['questions'])==5;assert [q['type']for q in g['questions']]==['choice','choice','odd-one-out','ranking','country-board'];assert len({(q['answer'],q.get('sourceScope',''),q.get('sourceQuery',''))for q in g['questions']})==5
  names=g['guessNames'];assert len(names)>500 and len(names)==len(set(names));assert len({norm(n)for n in names})==len(names),(g['id'],'normalized catalog collision');before=set();mc=[]
  for i,q in enumerate(g['questions']):
   assert str(q['year'])in q['detail']and'regular season'in q['detail'];assert len(q['rows'])==len(q['playerIds']);assert len(set(q['playerIds']))==len(q['playerIds']);assert sig(q)not in historical[sport],(g['id'],i,'prior/queued/held repeat');assert sig(q)not in new_sigs[sport];new_sigs[sport].add(sig(q));ids=q['playerIds']+([q['oddPlayerId']]if q.get('oddPlayerId')else[]);shown=q['rows']+([['',q['oddOut']['country'],q['oddOut']['value']]]if q.get('oddOut')else[])
   weekly_rounds.append((sport,g['id'],i+1,q))
   for qoldg in old_games[sport]:
    for oq in qoldg['questions']:
     if oq.get('answer')==q['answer']and str(oq.get('year'))==str(q['year']):
      common={norm(r[1])for r in shown}&({norm(r[1])for r in oq['rows']}|({norm(oq['oddOut']['country'])}if oq.get('oddOut')else set()))
      if len(common)>=3:near.append({'new':g['id'],'round':i+1,'prior':qoldg.get('id','original-'+str(qoldg.get('theme'))),'oldType':oq['type'],'metric':q['answer'],'year':q['year'],'common':sorted(common)})
   if sport=='mlb':
    table=json.loads(raw(S/'mlb'/(q['sourceQuery']+'.json.gz')));records={r['id']:r for r in table['records']};assert len(records)==len(table['records'])<2000,'ambiguous or potentially truncated MLB cohort';key=q['statKey'].removeprefix('p_');values=[float(records[pid]['stats'].get(key,0))for pid in ids]
    for pid,row,v in zip(ids,shown,values):assert float(row[2].replace(',',''))==v and row[1]in names;counts['mlbDisplayedValues']+=1
    if i<2:
     for k,vs in q['alternativeStats'].items():assert vs==[records[pid]['stats'].get(k.removeprefix('p_'),0)for pid in q['playerIds']];counts['mlbAlternativeValues']+=len(vs)
    if i==4:
     full=[r for r in records.values()if float(r['stats'].get(key,0))>0];threshold=min(values);assert {r['id']for r in full if float(r['stats'].get(key,0))>=threshold}==set(ids),'incomplete MLB board'
   else:
    values=[]
    for pid,row in zip(ids,shown):
     fact=facts[(g['id'],i+1,pid,q['sourceMetric'])];assert float(row[2].replace(',',''))==fact['value'];values.append(fact['value']);assert row[1]in names;counts['nflDisplayedValues']+=1
    if i<2:
     for k,vs in q['alternativeStats'].items():assert vs==[facts[(g['id'],i+1,pid,k)]['value']for pid in q['playerIds']];counts['nflAlternativeValues']+=len(vs)
    if i==4:
     cohort=list(csv.DictReader(io.StringIO(raw(S/'nfl-cohorts'/f'{q["year"]}.csv.gz').decode())));metric=q['sourceMetric'];scope=q['sourceScope'];observed={p['playerId']:p['value']for p in observations if p['edition']==g['id']and p['round']==5 and p['metric']==metric};full={}
     for r in cohort:
      if scope!='NFL'and r['position']!=scope:continue
      value=sum(float(r.get(k)or 0)for k in ['rushing_yards','receiving_yards'])if metric=='scrimmage_yards'else float(r.get(metric)or 0);full[r['player_id']]=observed.get(r['player_id'],value)
     assert {pid for pid,v in full.items()if v>=min(values)}==set(ids),(g['id'],'incomplete NFL board');boundary=max(v for pid,v in full.items()if pid not in ids);assert all((g['id'],5,pid,metric)in facts for pid,v in full.items()if v==boundary),'first-excluded tie not primary verified'
   if i<2:assert len(set(q['options']))==4 and q['answer']in q['options'];mc.append(q['answer'])
   if i==2:assert len(q['rows'])==5 and len(set(values))==6 and values[-1]<min(values[:-1])
   if i==3:assert sorted(q['order'])==[0,1,2,3]and len(set(values))==4;assert [values[j]for j in q['order']]==sorted(values,reverse=True)
   if i<4:before.update(row[1]for row in shown)
   if i==4:
    assert 7<=q['boardLimit']<=10 and len(q['rows'])==q['boardLimit'];assert len(set(row[1]for row in q['rows']))==len(q['rows']);assert values==sorted(values,reverse=True);assert len(before&{r[1]for r in q['rows']})<=3
    for row,v in zip(q['rows'],values):assert row[3]==1+sum(x>v for x in values)
    boards.append((g['id'],q['answer'],{r[1]for r in q['rows']}))
  counts['games']+=1;counts['rounds']+=5;reports.append({'id':g['id'],'theme':g['theme'],'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'sourceReplay':'pass','structure':'pass','picker':'pending shipped-resolver run','editorial':'author-reviewed; independent UI/playability check pending','mcAnswers':mc,'boardCount':g['questions'][4]['boardLimit']})
assert counts['games']==20 and counts['rounds']==100
for i,(id,metric,names)in enumerate(boards):
 for id2,metric2,names2 in boards[:i]:
  if len(names&names2)>=4:near.append({'new':id,'prior':id2,'kind':'board-name overlap','common':sorted(names&names2)})
for n,(sport,eid,rnd,q)in enumerate(weekly_rounds):
 for other_sport,oid,orn,oq in weekly_rounds[:n]:
  if sport!=other_sport or eid==oid or q['answer']!=oq['answer']or str(q['year'])!=str(oq['year']):continue
  names={norm(r[1])for r in q['rows']}|({norm(q['oddOut']['country'])}if q.get('oddOut')else set());oldnames={norm(r[1])for r in oq['rows']}|({norm(oq['oddOut']['country'])}if oq.get('oddOut')else set());common=names&oldnames
  if len(common)>=3:near.append({'new':eid,'round':rnd,'prior':oid,'oldRound':orn,'kind':'weekly same-year/stat overlap','common':sorted(common)})
report={'reviewedAt':'2026-12-14','status':'source/structure replay passed; current UI and independent editorial gate pending','counts':dict(counts),'primaryNFLChecks':source_checks,'pinnedEvidenceArtifacts':len(manifest),'priorAndHeldGamesCompared':{s:len(gs)for s,gs in old_games.items()},'nearOverlapCandidates':near,'games':reports}
(ROOT/'content/sports-recency/replayed-source-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items()if k!='games'},ensure_ascii=False,indent=2))
