#!/usr/bin/env python3
"""Opt-in live replay. Read public MLB endpoints; never rewrite frozen games."""
import concurrent.futures,datetime as dt,gzip,hashlib,json,pathlib,subprocess,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
def verify():
 bank={}
 for f in (ROOT/'content/mlb/observations').glob('*.json.gz'):bank.update(json.loads(gzip.decompress(f.read_bytes())))
 def query(item):
  key,expected=item
  result=subprocess.run(['curl','--fail','--retry','2','--max-time','30','-sS',expected['url']],check=True,capture_output=True)
  data=json.loads(result.stdout);stats=data['stats'][0];actual={r['player']['id']:r for r in stats['splits']};assert len(actual)==len(expected['records']),(key,'cohort changed')
  for r in expected['records']:
   live=actual[r['id']];assert live['player']['fullName']==r['name'],(key,r['id'],'name')
   for field,value in r['stats'].items():assert live['stat'][field]==value,(key,r['id'],field,value,live['stat'][field])
  return {'query':key,'url':expected['url'],'records':len(actual),'sha256':hashlib.sha256(result.stdout).hexdigest(),'result':'all retained observations match'}
 with concurrent.futures.ThreadPoolExecutor(max_workers=2)as executor:results=list(executor.map(query,sorted(bank.items())))
 report={'checkedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'queries':results,'totalRecords':sum(q['records']for q in results),'result':'pass'}
 (ROOT/'content/mlb/live-verification.json').write_text(json.dumps(report,indent=2)+'\n')
 print(f'Fresh MLB replay: {len(results)} official queries, {report["totalRecords"]} records, all retained source fields match.')
if __name__=='__main__':verify()
