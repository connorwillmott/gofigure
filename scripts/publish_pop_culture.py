#!/usr/bin/env python3
"""Build or check the approved independent Pop Culture daily release. No network calls."""
import argparse,json
from pathlib import Path
from datetime import date,timedelta
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'content/pop-culture';OUT=ROOT/'dist/pop'
def outputs():
 games=json.loads((BASE/'editions.json').read_text());schedule=json.loads((BASE/'release-schedule.json').read_text());byid={g['id']:g for g in games};releases=schedule['releases']
 assert schedule['status']=='approved' and schedule['timeZone']=='America/Los_Angeles'
 assert len(releases)==len(games)>=13 and len({r['edition'] for r in releases})==len(games)
 assert [r['date'] for r in releases]==[(date.fromisoformat(schedule['startDate'])+timedelta(days=i)).isoformat() for i in range(len(releases))]
 result={'share-preview.png':(BASE/'share-preview.png').read_bytes(),'index.html':(BASE/'public-index.html').read_bytes(),'catalog.js':(BASE/'public-catalog.js').read_bytes(),'pop.css':(BASE/'pop.css').read_bytes(),'schedule.json':(BASE/'release-schedule.json').read_bytes()}
 for i,r in enumerate(releases,1):
  g=byid[r['edition']];assert r['number']==i and r['theme']==g['theme'] and r['file']==f"games/{g['id'].lower()}.json"
  assert len(g['questions'])==5 and [q['type'] for q in g['questions']]==['choice','choice','odd-one-out','ranking','country-board']
  result[r['file']]=(json.dumps(g,ensure_ascii=False,indent=2)+'\n').encode()
 from handoff_publication import extend_calendar,publication_outputs
 from weekly_publication import extend
 result['schedule.json']=(json.dumps(extend('dist/pop/schedule.json',extend_calendar('pop',schedule)),ensure_ascii=False,indent=2)+'\n').encode()
 result.update({name.removeprefix('dist/pop/'):data for name,data in publication_outputs('pop').items()})
 return result
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
 for file,data in outputs().items():
  path=OUT/file
  if args.check:assert path.read_bytes()==data,f'Stale published Pop file: {file}'
  else:path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
 from handoff_publication import extend_calendar
 schedule=json.loads((OUT/'schedule.json').read_text());print(f"Pop Culture: {len(schedule['releases'])} approved editions, {schedule['startDate']}–{schedule['releases'][-1]['date']}, Pacific midnight; "+('verified.' if args.check else 'built.'))
