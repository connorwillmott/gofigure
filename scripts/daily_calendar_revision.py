"""Apply the explicitly authorized December15 whole-day permutation only."""
import copy,hashlib,json
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PLAN='content/schedule-review-2026-12-15/revision.json'
def read_file(path):return json.loads((ROOT/path).read_bytes())
def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def policy(read=read_file):
 if not (ROOT/PLAN).exists():return None
 p=read(PLAN);assert p['version']==1 and p['effectiveFrom']=='2026-12-16' and p['authorizedOn']=='2026-12-15','Daily calendar authorization changed'
 return p

def expected(path,read=read_file):
 p=policy(read)
 if not p or path not in p['calendars']:return None
 entry=p['calendars'][path];before=entry['before'];assert digest(before)==entry['baselineSha256'],'Daily calendar baseline changed'
 original=before['releases'];old={r['date']:r for r in original};moves=entry['moves'];assert len(old)==len(original),'Daily calendar has duplicate dates'
 assert set(moves)==set(moves.values())and all(k>=p['effectiveFrom'] for k in moves),'Daily calendar must permute future dates only'
 assert all(k in old for k in moves),'Unknown daily calendar slot'
 result=copy.deepcopy(before)
 for i,r in enumerate(original):
  if r['date'] not in moves:continue
  source=old[moves[r['date']]];item=copy.deepcopy(source);item['date']=r['date']
  for positional in ['number','queuePosition']:
   if positional in r:item[positional]=r[positional]
  result['releases'][i]=item
 assert result['releases']!=original,'Empty daily calendar revision'
 return before,result

def transform(path,current,read=read_file,inverse=False):
 from curated_publication import for_legacy_audit as curated_historical
 current=curated_historical(path,current,read)
 pair=expected(path,read)
 if not pair:return current
 before,after=pair;n=len(before['releases'])
 if len(current['releases'])<n:return current # An original publisher input still has its own admission guards.
 assert {k:v for k,v in current.items()if k!='releases'}=={k:v for k,v in before.items()if k!='releases'},'Established calendar metadata changed'
 assert current['releases'][:n] in [before['releases'],after['releases']],'Established calendar prefix changed: lineup changed outside authorized daily permutation'
 result=copy.deepcopy(current);result['releases'][:n]=copy.deepcopy((before if inverse else after)['releases']);return result

def validate(path,current,read=read_file):
 from curated_publication import for_legacy_audit as curated_historical
 current=curated_historical(path,current,read)
 pair=expected(path,read)
 if not pair:return
 before,after=pair;n=len(after['releases']);assert current==transform(path,current,read),'Authorized daily order not applied'
 assert len(current['releases'])>=n and current['releases'][:n]==after['releases'],'Authorized daily lineup changed'
 ids=[r.get('edition',r.get('id')) for r in current['releases']];assert len(ids)==len(set(ids)),'Daily calendar duplicates editions'
 for i,r in enumerate(current['releases'][n:],1):assert r['date']==str(date.fromisoformat(after['releases'][-1]['date'])+timedelta(days=i)),'Daily calendar append has a gap'

def historical(path,current,read=read_file):return transform(path,current,read,inverse=True)

if __name__=='__main__':
 p=policy()
 for path in p['calendars']:
  current=read_file(path);validate(path,current)
  before,after=expected(path);print(path+': authorized future order, all historical dates and edition records preserved')
 for path,sha in p['payloads'].items():assert hashlib.sha256((ROOT/path).read_bytes()).hexdigest()==sha,'Scheduled question payload changed: '+path
 print('All moved question payloads unchanged.')
