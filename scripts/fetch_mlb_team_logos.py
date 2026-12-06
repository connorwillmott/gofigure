#!/usr/bin/env python3
"""Fetch official season-specific marks for the verified MLB team assignments."""
import concurrent.futures,hashlib,json,pathlib,subprocess,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
def main():
 records=json.loads((ROOT/'content/mlb/player-teams.json').read_text());needed=sorted({(r['year'],t['id'])for r in records.values()for t in r['teams']});assets={}
 def fetch(item):
  year,team=item
  urls=([f'https://www.mlbstatic.com/mlb-logos/history/{year}_{team}.svg']if year<2026 else [])+[f'https://www.mlbstatic.com/team-logos/team-cap-on-light/{team}.svg']
  for url in urls:
   response=subprocess.run(['curl','--fail','--retry','2','--max-time','30','-sS',url],capture_output=True)
   if response.returncode:continue
   data=response.stdout
   if b'<svg'not in data:continue
   # Relocated Montreal must never silently acquire Washington's current mark.
   if team==120 and year<2005 and '/history/'not in url:raise ValueError('Missing Expos historical asset')
   digest=hashlib.sha256(data).hexdigest();name=f'{team}-{digest[:12]}.svg';(ROOT/'dist/mlb/logos'/name).write_bytes(data)
   return f'{year}:{team}',{'url':url,'file':'/mlb/logos/'+name,'sha256':digest}
  raise ValueError(f'No logo for {year}:{team}')
 with concurrent.futures.ThreadPoolExecutor(max_workers=4)as executor:assets=dict(executor.map(fetch,needed))
 (ROOT/'content/mlb/team-logo-sources.json').write_text(json.dumps(assets,indent=2)+'\n')
 print(len(assets),'season/team marks;',len({a['file']for a in assets.values()}),'distinct cached SVG assets')
if __name__=='__main__':main()
