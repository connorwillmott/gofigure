#!/usr/bin/env python3
"""Publish/check the explicitly approved five-day History/Nature launch, offline."""
import argparse,copy,hashlib,json
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'content/new-games-launch'
def encoded(value):return (json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
def outputs():
 proof=json.loads((BASE/'source-review.json').read_text());result={}
 for game,prefix in [('history','HIS'),('nature','NAT')]:
  folder=BASE/game;games=json.loads((folder/'editions.json').read_text());calendar=json.loads((folder/'schedule.json').read_text());assert calendar['status']=='approved'and calendar['timeZone']=='America/Los_Angeles'and calendar['startDate']=='2026-12-14'
  assert len(games)==len(calendar['releases'])==5
  for i,(payload,release)in enumerate(zip(games,calendar['releases'])):
   assert payload['id']==f'{prefix}-{911+i}'and release['edition']==payload['id']
   assert release['date']==(date(2026,12,14)+timedelta(days=i)).isoformat()and release['number']==i+1
   assert release['theme']==payload['theme']and release['file']==f'games/{payload["id"].lower()}.json'
   assert [q['type']for q in payload['questions']]==['choice','choice','odd-one-out','ranking','country-board']
   board=payload['questions'][4];assert board['boardLimit']==len(board['rows'])and 7<=board['boardLimit']<=10
   assert len(set(payload['guessNames']))==len(payload['guessNames'])and len(payload['guessNames'])>board['boardLimit']
   assert hashlib.sha256(encoded(payload)).hexdigest()==proof['payloads'][payload['id']],payload['id']+' differs from approved published content'
   original=copy.deepcopy(payload)
   if payload['id']in proof.get('presentationTransforms',{}):
    q=original['questions'][2]
    for key in ['oddThreshold','comparisonPrompt','comparisonLabel','comparisonOrderLabel','comparisonResult']:q.pop(key,None)
    q['oddRule']=True;q['rows']=[r[:3]for r in q['rows']];q['oddOut'].pop('rank',None)
   assert hashlib.sha256(encoded(original)).hexdigest()==proof.get('originalPayloads',proof['payloads'])[payload['id']],payload['id']+' factual/source data changed outside allowed presentation metadata'
   result[f'dist/{game}/{release["file"]}']=encoded(payload)
  for name in ['index.html','catalog.js','intro.svg','share-preview.png']:
   result[f'dist/{game}/{name}']=(folder/name).read_bytes()
  if (folder/'intro.css').exists():result[f'dist/{game}/intro.css']=(folder/'intro.css').read_bytes()
  result[f'dist/{game}/schedule.json']=encoded(calendar)
  result[f'dist/game-icons/{game}.svg']=(folder/'icon.svg').read_bytes()
 from nature_board_corrections import publication_outputs
 result.update(publication_outputs())
 from weekly_publication import extend
 from handoff_publication import extend_calendar,publication_outputs as handoff_outputs
 for game in ['history','nature']:
  key=f'dist/{game}/schedule.json';result[key]=encoded(extend(key,extend_calendar(game,json.loads(result[key]))))
  result.update(handoff_outputs(game))
 return result
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
 for name,data in outputs().items():
  path=ROOT/name
  if args.check:assert path.read_bytes()==data,'Stale launch asset: '+name
  else:path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
 for game in ['history','nature']:
  calendar=json.loads((ROOT/f'dist/{game}/schedule.json').read_bytes());print(f'{game.title()}: {len(calendar["releases"])} editions through {calendar["releases"][-1]["date"]}; '+('verified'if args.check else'built'))
