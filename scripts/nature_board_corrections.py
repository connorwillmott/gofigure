"""Apply explicit future Nature revisions without rewriting already-played payloads."""
import copy,hashlib,json
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE='content/nature-board-corrections'
MANIFEST=BASE+'/publication.json'
CUTOFF='2026-12-15'
def encoded(v):return (json.dumps(v,ensure_ascii=False,indent=2)+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def read_file(p):return json.loads((ROOT/p).read_bytes())
def bytes_file(p):return (ROOT/p).read_bytes()
def validate(read=read_file,raw=bytes_file):
 m=read(MANIFEST);assert m['effectiveFrom']==CUTOFF,'Nature revision cutoff changed'
 original=read('content/new-games-launch/nature/schedule.json')
 assert sha(raw('content/new-games-launch/nature/schedule.json'))==m['originalCalendarSHA256'],'Original Nature calendar changed'
 calendar=copy.deepcopy(original);outputs={}
 assert len(m['revisions'])==1 and len(m['additions'])>=1,'Explicit Nature review inventory missing'
 for entry in m['revisions']:
  assert entry['edition']=='NAT-912' and entry['date']=='2026-12-15','Only reviewed future Fruit Bowl revision allowed'
  old=read(entry['oldFile']);new=read(entry['source'])
  assert sha(raw(entry['oldFile']))==entry['oldSHA256'],'Old Nature payload changed'
  assert sha(raw(entry['source']))==entry['sourceSHA256'],'Nature source review changed'
  assert old['id']==new['id']==entry['edition'] and old['revision']==3 and new['revision']==4,'Nature revision identity changed'
  assert old['questions'][:4]==new['questions'][:4],'Unreviewed first-four Nature change'
  assert entry['file']=='games/nat-912-r4.json','Nature correction must use a new file'
  r=next(r for r in calendar['releases'] if r['edition']==entry['edition']);assert r['date']>=CUTOFF and r['date']==entry['date']
  r['file']=entry['file'];outputs['dist/nature/'+r['file']]=encoded(new)
 for entry in m['additions']:
  payload=read(entry['source']);assert sha(raw(entry['source']))==entry['sourceSHA256'],'New Nature source review changed'
  assert entry['date']==str(date.fromisoformat(calendar['releases'][-1]['date'])+timedelta(days=1)),'Nature append date is not consecutive'
  assert entry['date']>=CUTOFF and payload['id']==entry['edition'] and payload['id'] not in [r['edition']for r in calendar['releases']],'Nature append identity reused'
  assert entry['number']==calendar['releases'][-1]['number']+1 and entry['file']==f'games/{payload["id"].lower()}.json','Nature append number/path changed'
  assert len(payload['questions'])==5 and 7<=len(payload['questions'][4]['rows'])<=10,'Nature standard board missing'
  calendar['releases'].append({k:entry[k]for k in ['date','edition','file','number']}|{'theme':payload['theme']})
  outputs['dist/nature/'+entry['file']]=encoded(payload)
 return calendar,outputs

def publication_outputs():
 calendar,outputs=validate();outputs['dist/nature/schedule.json']=encoded(calendar);return outputs

def calendar_for_original_audit(store,path,current,release_lock=False):
 if path!='dist/nature/schedule.json' or release_lock:return current
 from daily_calendar_revision import historical
 current=historical(path,current,store.read)
 expected,outputs=validate(store.read,store.bytes)
 assert {k:v for k,v in current.items()if k!='releases'}=={k:v for k,v in expected.items()if k!='releases'},'Nature calendar metadata changed'
 assert current['releases'][:len(expected['releases'])]==expected['releases'],'Reviewed Nature lineup changed'
 for name,data in outputs.items():assert store.bytes(name)==data,'Nature published correction differs: '+name
 # Restore only the explicitly superseded filename for the immutable original proof.
 # Appended days remain present and must pass the original contiguous-tail audit.
 result=copy.deepcopy(current)
 for r in store.read(MANIFEST)['revisions']:
  actual=next(x for x in result['releases']if x['edition']==r['edition']);original=next(x for x in store.read('content/new-games-launch/nature/schedule.json')['releases']if x['edition']==r['edition']);actual['file']=original['file']
 return result
