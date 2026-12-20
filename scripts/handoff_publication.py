"""Append only source-reviewed, UI-tested handoff editions; preserve all old dates."""
import copy,hashlib,json
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PLAN='content/gofigure-60-publication/release.json'
def encoded(value):return (json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
def read(name):return json.loads((ROOT/name).read_bytes())
def plan():return read(PLAN) if (ROOT/PLAN).exists() else None
def _extend_calendar(game,calendar):
 p=plan()
 if not p:return calendar
 before=p['baselineCalendars'][game];records=[r for r in p['editions'] if r['game']==game]
 if not records:return calendar
 key='releaseSchedule' if game=='country' else 'releases';expected=copy.deepcopy(before)
 assert {k:v for k,v in calendar.items()if k not in [key,'themeEditions']}=={k:v for k,v in before.items()if k not in [key,'themeEditions']},'Handoff calendar metadata changed: '+game
 assert calendar[key][:len(before[key])]==before[key],'Handoff established date changed: '+game
 for offset,entry in enumerate(records,1):
  assert entry['release']['date']==str(date.fromisoformat(before[key][-1]['date'])+timedelta(days=offset)),'Handoff date gap: '+game
  expected[key].append(entry['release'])
  if game=='country':expected['themeEditions'].append(entry['manifestEntry'])
 # Accept an already-extended calendar, while retaining later independently
 # admitted tails. An original publisher input gets the reviewed extension.
 if len(calendar[key])>len(before[key]):
  assert calendar[key][:len(expected[key])]==expected[key],'Reviewed handoff tail changed: '+game
  if game=='country':assert calendar['themeEditions'][:len(expected['themeEditions'])]==expected['themeEditions'],'Handoff manifest entries changed'
  return calendar
 if game=='country':assert calendar['themeEditions']==before['themeEditions'],'Old World entries changed'
 return expected
def extend_calendar(game,calendar):
 from daily_calendar_revision import historical,transform
 path='dist/content/manifest.json' if game=='country' else f'dist/{game}/schedule.json'
 from curated_publication import apply
 return apply(path,transform(path,_extend_calendar(game,historical(path,calendar))))

def publication_outputs(game):
 p=plan();out={}
 if not p:return out
 for entry in p['editions']:
  if entry['game']!=game:continue
  for field in ['payload','picker']:
   record=entry.get(field)
   if not record:continue
   data=(ROOT/record['source']).read_bytes()
   assert hashlib.sha256(data).hexdigest()==record['sha256'],'Handoff approved source changed: '+record['source']
   out[record['public']]=data
 from curated_publication import publication_outputs as curated_outputs
 out.update(curated_outputs(game))
 return out

def hydrate_evidence():
 """Verify before extracting. Archives contain regular evidence files only."""
 import io,tarfile
 folder=ROOT/'content/gofigure-60-publication/evidence'
 manifest=json.loads((folder/'manifest.json').read_bytes());count=0
 for group in manifest['archives']:
  assert group['group'] in ['world','pop','history','nature','nfl','mlb'],'Unknown evidence group'
  chunks=[]
  for part in group['parts']:
   location=(folder/part['file']).resolve();assert location.parent==folder.resolve(),'Archive part escapes evidence folder'
   data=location.read_bytes();assert len(data)==part['bytes']and hashlib.sha256(data).hexdigest()==part['sha256'],'Source archive part changed';chunks.append(data)
  data=b''.join(chunks);assert hashlib.sha256(data).hexdigest()==group['archiveSha256'],'Source archive changed'
  with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz')as archive:
   members=archive.getmembers();assert len(members)==group['files']and len(members)<2000,'Unexpected evidence inventory'
   total=0;prefix=(ROOT/'drafts/gofigure-60/review/evidence'/group['group']).resolve()
   for entry in members:
    location=(ROOT/entry.name).resolve();assert location.is_relative_to(prefix)and entry.isfile(),'Unsafe source archive member'
    total+=entry.size;assert total<=100_000_000,'Source archive exceeds extraction limit'
   assert total==group['uncompressedBytes'],'Evidence size mismatch'
   for entry in members:
    location=ROOT/entry.name;body=archive.extractfile(entry).read()
    if location.exists():assert location.read_bytes()==body,'Local source evidence differs: '+entry.name
    else:location.parent.mkdir(parents=True,exist_ok=True);location.write_bytes(body)
    count+=1
 print(f'Verified and hydrated {count} pinned source-evidence files.')

if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--hydrate-evidence',action='store_true');args=parser.parse_args()
 if args.hydrate_evidence:hydrate_evidence()
