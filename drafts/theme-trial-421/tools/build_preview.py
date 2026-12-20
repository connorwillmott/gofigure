"""Reassemble the reviewed payloads into the captured, isolated game UI. No publishing."""
import argparse,copy,gzip,json,re,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def norm(v):return re.sub(r'^(the |most )','',re.sub('[^a-z0-9]+',' ',unicodedata.normalize('NFKD',v.lower()).encode('ascii','ignore').decode().replace("'",'').replace('’','')).strip())
def load_bundle():
 manifest=json.loads((ROOT/'manifest.json').read_text());b=json.loads((ROOT/'runtime/bundle.json').read_text());games={}
 for g in manifest['games']:
  d=json.loads((ROOT/g['file']).read_text());ref=d.pop('$reviewCatalog',None)
  if ref:
   common=json.loads((ROOT/ref).read_text());d['guessNames']=sorted(common['guessNames']+d['guessNames'],key=norm)
   for field in ['aliases','literalAliases']:d[field]={**common.get(field,{}),**d.get(field,{})}
  games[g['id']]=d
 b['all']=games;b['originals']=json.loads(gzip.decompress((ROOT/'runtime/previous-games.json.gz').read_bytes()));return b

def build():
 b=load_bundle();s=(ROOT/'runtime/head.html').read_text()+'js}='+json.dumps(b,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')+';\nconst $='+(ROOT/'runtime/tail.html').read_text();p=ROOT/'.preview/index.html';p.parent.mkdir(exist_ok=True);(p.parent/'logs').mkdir(exist_ok=True);p.write_text(s);return p
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--serve',action='store_true');parser.add_argument('--port',type=int,default=47421);args=parser.parse_args();p=build();print(f'Built {p}')
 if args.serve:
  import http.server,functools
  server=http.server.ThreadingHTTPServer(('127.0.0.1',args.port),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(p.parent)));print(f'Review at http://127.0.0.1:{args.port}/',flush=True);server.serve_forever()
