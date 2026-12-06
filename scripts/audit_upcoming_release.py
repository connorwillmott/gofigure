#!/usr/bin/env python3
"""Protect played games and compare the reviewed upcoming queue with all history."""
import hashlib,itertools,json,re,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE='199fccd186f72255434f1fc0205d62f7dfd616a7'
TODAY='2026-12-05';END='2026-12-25'
def read(path):return json.loads((ROOT/path).read_text())
def old(path):return subprocess.check_output(['git','show',f'{BASE}:{path}'],cwd=ROOT,stderr=subprocess.DEVNULL)
def norm(x):return re.sub(r'[^a-z0-9]+',' ',str(x).casefold()).strip()
def active(kind,p):
 q=p['questions']
 return [q[0],q[1],p['countryGames']['oddOneOut'],q[4],q[3]] if kind=='country' else q
ALIASES={'total population':'SP.POP.TOTL','population':'SP.POP.TOTL','land area':'AG.LND.TOTL.K2','forest area':'AG.LND.FRST.K2','container port traffic':'IS.SHP.GOOD.TU','resident patent applications':'IP.PAT.RESD'}
def metric(q):return q.get('indicatorCode') or ALIASES.get(norm(q['answer'])) or norm(q['answer'])
def figures(q,slot):
 rows=q.get('rows',[])
 if slot==5:rows=rows[:q.get('boardLimit',7)]
 elif slot<=2:rows=rows[:5]
 result=[(norm(r[1]),norm(r[2])) for r in rows]
 if slot==3:
  o=q['oddOut'];result.append((norm(o['country']),norm(o['value'])))
 return sorted(result)
def signature(q,slot):
 data=figures(q,slot)
 return json.dumps([metric(q),str(q['year']),norm(q.get('sourceScope','world')),data or [norm(q.get('prompt','')),norm(q['answer'])]],sort_keys=True)
def inventory():
 records=[]
 m=read('dist/content/manifest.json');entries={e['id']:e for e in m['editions']+m['themeEditions']}
 for r in m.get('releaseHistory',[])+m['releaseSchedule']:
  if r['date']<=END:records.append(('country',r['date'],r['edition'],'dist/content/'+entries[r['edition']]['file']))
 for kind,path,folder in [('nfl','dist/nfl/schedule.json','dist/nfl/'),('pop','dist/pop/schedule.json','dist/pop/')]:
  for r in read(path)['releases']:
   if r['date']<=END:records.append((kind,r['date'],r.get('edition',r.get('id')),folder+r['file']))
 return records

def main():
 records=inventory();questions=[];protected=[];changed=[]
 for kind,day,edition,path in records:
  p=read(path)
  if day<=TODAY:
   assert (ROOT/path).read_bytes()==old(path),f'Played payload changed: {path}'
   protected.append({'game':kind,'date':day,'edition':edition,'path':path,'sha256':hashlib.sha256(old(path)).hexdigest()})
  for i,q in enumerate(active(kind,p),1):
   questions.append({'game':kind,'date':day,'edition':edition,'round':i,'answer':q['answer'],'period':str(q['year']),'metric':metric(q),'scope':q.get('sourceScope','world'),'signature':signature(q,i),'countriesOrNames':[a for a,b in figures(q,i)]})
  if day>TODAY:
   try:before=json.loads(old(path));previous=active(kind,before)
   except subprocess.CalledProcessError:previous=[None]*5
   for i,(a,b) in enumerate(zip(previous,active(kind,p)),1):
    if a!=b:changed.append({'game':kind,'date':day,'edition':edition,'round':i,'answer':b['answer']})
 # Every already-published date assignment is immutable, not only its payload.
 for path,key in [('dist/content/manifest.json','releaseSchedule'),('dist/nfl/schedule.json','releases'),('dist/pop/schedule.json','releases')]:
  before=json.loads(old(path));now=read(path)
  assert [r for r in before[key] if r['date']<=TODAY]==[r for r in now[key] if r['date']<=TODAY],f'Past calendar changed: {path}'
 exact=[];related=[];comparisons=0
 for kind in ['country','nfl','pop']:
  allq=[q for q in questions if q['game']==kind]
  for a,b in itertools.combinations(allq,2):
   if a['date']==b['date'] or max(a['date'],b['date'])<=TODAY:continue
   comparisons+=1
   if a['signature']==b['signature']:exact.append([a,b])
   elif a['metric']==b['metric'] and a['period']==b['period']:
    left=set(a['countriesOrNames']);right=set(b['countriesOrNames']);overlap=left&right
    if min(len(left),len(right)) and len(overlap)/min(len(left),len(right))>=.75:
     related.append({'first':{k:a[k] for k in ['date','edition','round','answer','scope']},'second':{k:b[k] for k in ['date','edition','round','answer','scope']},'overlap':sorted(overlap)})
 assert not exact,'An upcoming question repeats an already-played or scheduled dataset'
 result={'status':'pass','baseline':BASE,'reviewDate':TODAY,'nextWindow':'2026-12-06 through 2026-12-25','futureGames':{k:sum(kind==k and day>TODAY for kind,day,_,_ in records) for k in ['country','nfl','pop']},'futureQuestions':sum(q['date']>TODAY for q in questions),'pastGameFilesProtected':protected,'crossDayQuestionComparisons':comparisons,'exactRepeats':exact,'relatedSameMeasurePeriodCohorts':related,'changedQuestions':changed,'notes':['Exact repeats compare source measure, period, scope and the actual displayed name/value set; source/copy rewrites do not make a new puzzle.','Individual shared facts and legitimate different-year or different-scope questions are reviewed editorially, rather than deleting all uses of a familiar stat.','Per-question source and difficulty verdicts are in country-review, nfl-review and pop-review reports.']}
 (ROOT/'content/upcoming-review/release-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
 print(f"Upcoming release: {result['futureGames']}; {result['futureQuestions']} questions; {len(protected)} played payloads unchanged; {comparisons} cross-day comparisons; no exact repeats; {len(related)} related cohorts to review.")
 for r in related:print(r['first'],r['second'],r['overlap'])
if __name__=='__main__':main()
