"""Check bibliography links and snapshot structured corroboration, without editing live games."""
import concurrent.futures,datetime,hashlib,json,urllib.request,urllib.error,ssl,certifi
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];BASE=ROOT/'content/pop-culture';RAW=ROOT/'work/pop-source-cache';RAW.mkdir(parents=True,exist_ok=True)
sources=json.loads((BASE/'sources.json').read_text())
previous=BASE/'source-link-checks.json'
prior={r['key']:r for r in json.loads(previous.read_text())['results']} if previous.exists() else {}
def get(item):
 key,s=item;url=s['url']
 if prior.get(key,{}).get('url')==url and (prior[key].get('status')==200 or any(code in prior[key].get('error','') for code in ['403','429'])):return dict(prior[key],cached=True)
 req=urllib.request.Request(url,headers={'User-Agent':'GoFigure research source check (no account access)'})
 try:
  with urllib.request.urlopen(req,timeout=18,context=ssl.create_default_context(cafile=certifi.where())) as r:
   body=r.read(1500000);kind=r.headers.get('Content-Type','');status=r.status;final=r.url
  (RAW/(key+'.bin')).write_bytes(body)
  return dict(key=key,status=status,url=url,resolved=final,contentType=kind,sha256=hashlib.sha256(body).hexdigest(),bytes=len(body))
 except Exception as e:return dict(key=key,url=url,error=str(e))
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:results=list(pool.map(get,sources.items()))
(BASE/'source-link-checks.json').write_text(json.dumps(dict(checked=datetime.datetime.now(datetime.timezone.utc).isoformat(),results=results),indent=2)+'\n')
for r in results:
 if 'error' in r:print(r['key'],r['error'])
print('Reachable:',sum('status' in r for r in results),'/',len(results),'; inaccessible links require indexed-source or replacement verification, not an assumed pass.')
