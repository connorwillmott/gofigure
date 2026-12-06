#!/usr/bin/env python3
import pathlib,json,gzip,hashlib,concurrent.futures,subprocess
# Explicit network refresh; frozen question/stat payloads are never changed.
root=pathlib.Path(__file__).resolve().parents[1];bank={}
for f in (root/'content/mlb/observations').glob('*.json.gz'):bank.update(json.loads(gzip.decompress(f.read_bytes())))
requests={};raw={}
for f in (root/'dist/mlb').glob('day-*.json'):
 for q in json.loads(f.read_text())['questions']:
  key=q['sourceQuery'];p=root/'work/mlb-official-raw'/ (key+'.json');p.parent.mkdir(parents=True,exist_ok=True)
  if not p.exists():subprocess.run(['curl','--fail','--retry','2','-sS',bank[key]['url'],'-o',str(p)],check=True)
  data=p.read_bytes();rows={r['player']['id']:r for r in json.loads(data)['stats'][0]['splits']}
  for pid in q['playerIds']+([q['oddPlayerId']]if q.get('oddPlayerId')else []):
   frozen=next(r for r in bank[key]['records']if r['id']==pid);assert rows[pid]['player']['fullName']==frozen['name']
   assert all(rows[pid]['stat'][k]==v for k,v in frozen['stats'].items()),(key,pid,'stat source changed')
   requests[(key,pid)]={**rows[pid],'_sourceSha256':hashlib.sha256(data).hexdigest()}
cache=root/'work/mlb-team-years';cache.mkdir(exist_ok=True)
def resolve(item):
 (key,pid),r=item;group,year,*scoped=key.split('-');url=bank[key]['url'];teams=[];digest=r['_sourceSha256']
 if not scoped and r.get('numTeams',1)>1:
  file=cache/f'{pid}-{year}-{group}.json';url=f'https://statsapi.mlb.com/api/v1/people/{pid}/stats?stats=yearByYear&group={group}&season={year}&gameType=R&sportIds=1'
  if not file.exists():subprocess.run(['curl','--fail','--retry','2','--max-time','30','-sS',url,'-o',str(file)],check=True)
  data=file.read_bytes();digest=hashlib.sha256(data).hexdigest();splits=json.loads(data)['stats'][0]['splits'];teams=[s['team']for s in splits if s.get('season')==year and s.get('team')and s.get('league',{}).get('id')in [103,104]]
  assert len({t['id']for t in teams})==r['numTeams'],(key,pid,r['numTeams'],teams)
 else:teams=[r['team']]
 unique={t['id']:t for t in teams};return f'{key}:{pid}',{'year':int(year),'playerId':pid,'name':r['player']['fullName'],'teams':[{'id':t['id'],'name':t['name']}for t in unique.values()],'source':url,'sha256':digest}
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as e:result=dict(e.map(resolve,requests.items()))
(root/'content/mlb/player-teams.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n');print(len(result),'season/role/player records');print(sorted({t['name']for r in result.values()for t in r['teams']}));print('Traded records:',sum(len(r['teams'])>1 for r in result.values()))
