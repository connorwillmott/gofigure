import json,hashlib,collections,argparse
from pathlib import Path
P=Path(__file__).resolve().parents[1];parser=argparse.ArgumentParser();parser.add_argument('--sources',type=Path,required=True);S=parser.parse_args().sources
if not S.is_dir():raise SystemExit('Provide the frozen source directory; the raw cache is retained locally, not bundled in this branch.')
proof=json.loads((P/'review/sports-proof.json').read_text());n=0
for f in S.glob('*.source.json'):
 meta=json.loads(f.read_text());target=Path(str(f).removesuffix('.source.json'))
 assert target.exists(),target
 expected=meta.get('sha256')or meta.get('sha')
 if expected:assert hashlib.sha256(target.read_bytes()).hexdigest()==expected,target
 n+=1
puzzles=0;cutoffs=0
for k,rounds in proof.items():
 for i,v in rounds.items():
  if not isinstance(v,dict)or 'rows'not in v:continue
  rows=v['rows'];vals=[r['value']for r in rows];puzzles+=1
  if str(i)=='3':assert len(vals)==5 and vals[-1]<min(vals[:-1]),(k,i,vals)
  if str(i)=='4' and 'field'in v:assert len(vals)==len(set(vals))==4 and vals==sorted(vals,reverse=True),(k,vals)
  if 'firstExcluded'in v:
   assert min(vals)>v['firstExcluded']['value'],(k,'cutoff');cutoffs+=1
  if 'alternatives'in v:
   alt=list(v['alternatives'].values());assert all(x!=alt[0]for x in alt[1:]),k
comparisons=0
for key,group,field in [('mlb75','hitting','homeRuns'),('mlb76','hitting','stolenBases'),('mlb77','pitching','saves'),('mlb78','hitting','gamesPlayed')]:
 j=json.loads((S/f'mlb-career-{group}-leaders-{field}.json').read_text());rs=j['stats'][0]['splits'];v=proof[key]['5'];expected=[(str(r['player']['id']),float(r['stat'][field]))for r in rs[:len(v['rows'])+1]];actual=[(str(r['id']),r['value'])for r in v['rows']]+[(str(v['firstExcluded']['id']),v['firstExcluded']['value'])];assert expected==actual,(key,expected,actual);comparisons+=1
print(json.dumps(dict(source_snapshots=n,numeric_rounds=puzzles,strict_final_cutoffs=cutoffs,independent_sorted_career_queries=comparisons),indent=2))
