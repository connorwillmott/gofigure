#!/usr/bin/env python3
"""Compare prepared active rounds with every currently published/queued game."""
import hashlib,json,re,unicodedata
from decimal import Decimal,InvalidOperation
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'content/prepared-120-publication'
def read(p):return json.loads(Path(p).read_text())
def norm(s):return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',str(s)).encode('ascii','ignore').decode().lower()).strip()
def value(s):
 s=str(s).replace(',','').strip();m=re.fullmatch(r'([-+]?\d+(?:\.\d+)?)\s*([KMBT]?)',s)
 if m:
  n=Decimal(m[1])*{'':1,'K':10**3,'M':10**6,'B':10**9,'T':10**12}[m[2]];return str(n.normalize())
 return norm(s)
def puzzles(game,p):
 q=p['questions'];return [q[0],q[1],p['countryGames']['oddOneOut'],q[4],q[3]]if game=='country'else q
def rows(q):return frozenset((norm(r[1]),value(r[2]))for r in q.get('rows',[])if len(r)>2)
def active():
 result=[];calendars=read(BASE/'protected-baseline.json')['calendars']if (BASE/'protected-baseline.json').exists()else{};m=calendars.get('dist/content/manifest.json')or read(ROOT/'dist/content/manifest.json');lookup={e['id']:e for e in m['editions']+m.get('themeEditions',[])}
 for r in m.get('releaseHistory',[])+m['releaseSchedule']:
  if r['edition']in lookup:
   payload=read(ROOT/'dist/content'/lookup[r['edition']]['file']);payload.setdefault('id',r['edition']);result.append(('country',r['date'],payload))
 for game in ['pop','nfl','mlb','history','nature']:
  for r in (calendars.get(f'dist/{game}/schedule.json')or read(ROOT/f'dist/{game}/schedule.json'))['releases']:
   payload=read(ROOT/f'dist/{game}'/r['file']);payload.setdefault('id',r.get('edition',r.get('id')));result.append((game,r['date'],payload))
 return result
def record(game,p,q,i,day=None):return {'game':game,'edition':p['id'],'round':i,'theme':p.get('theme',''),'date':day,'answer':q.get('answer'), 'period':str(q.get('year','')),'rows':rows(q),'prompt':norm(q.get('prompt','')),'metric':norm(q.get('sourceMetric',q.get('statKey',q.get('indicatorCode',q.get('answer','')))))}
def public(r):return {k:v for k,v in r.items()if k!='rows'}
def main():
 baseline=[record(g,p,q,i,d)for g,d,p in active()for i,q in enumerate(puzzles(g,p),1)];new=[]
 for game in ['country','pop','nfl','mlb']:
  for f in sorted((BASE/'games'/game).glob('*.json')):
   p=read(f);new.extend(record(game,p,q,i)for i,q in enumerate(puzzles(game,p),1))
 exact=[];near=[];trivia=[];all_seen=list(baseline)
 for a in new:
  for b in all_seen:
   if a['edition']==b['edition']and a['game']==b['game']:continue
   shared=a['rows']&b['rows']
   if a['rows']and a['rows']==b['rows']and any(v for _,v in a['rows']):exact.append({'new':public(a),'previous':public(b),'samePeriod':a['period']==b['period'],'rows':sorted(shared)})
   elif len(shared)>=3 and any(v for _,v in shared):near.append({'new':public(a),'previous':public(b),'shared':sorted(shared),'counts':[len(a['rows']),len(b['rows'])]})
   elif not a['rows']and a['prompt']and a['prompt']==b['prompt']and norm(a['answer'])==norm(b['answer']):trivia.append({'new':public(a),'previous':public(b)})
  all_seen.append(a)
 report={'baselineEditions':len(active()),'baselineRounds':len(baseline),'preparedEditions':len(new)//5,'preparedRounds':len(new),'exactData':exact,'nearData':near,'exactTrivia':trivia,'notes':'Overlap candidates, not automatic editorial approval/rejection. Snapshot labels can differ; inspect periods/scopes. Rows use displayed precision; frozen raw source audits remain separate.'}
 (BASE/'overlap-scan.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:len(v)if isinstance(v,list)else v for k,v in report.items()if k!='notes'},ensure_ascii=False))
if __name__=='__main__':main()
