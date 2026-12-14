#!/usr/bin/env python3
"""Import only frozen sports evidence, reusing existing byte-identical source files."""
import argparse,gzip,hashlib,json,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def raw(path):
 b=path.read_bytes()
 return gzip.decompress(b)if path.suffix=='.gz'else b
def encoded(d):return json.dumps(d,ensure_ascii=False,indent=2)+'\n'
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('author_checkout',type=Path);args=p.parse_args();origin=args.author_checkout.resolve();base='content/weekly/2026-12-13';source=origin/base/'sources/sports';target=ROOT/base/'sources/sports';target.mkdir(parents=True,exist_ok=True)
 expected=json.loads((origin/base/'SPORTS-REVIEW.json').read_text());assert expected['counts']['games']==20 and not expected['holds']
 # Restrict the lookup to public research/data folders, never account files.
 index={}
 for directory in [ROOT/'content/prepared-120-publication/sources',ROOT/'content/mlb/observations']:
  for file in directory.rglob('*'):
   if file.is_file():
    try:index.setdefault(hashlib.sha256(raw(file)).hexdigest(),str(file.relative_to(ROOT)))
    except (OSError,EOFError,gzip.BadGzipFile):pass
 locations={};copied=0;reused=0;manifest=json.loads((source/'manifest.json').read_text())
 for relative,receipt in manifest.items():
  original=(origin/relative).resolve();assert original.is_relative_to(origin);data=raw(original);sha=hashlib.sha256(data).hexdigest();assert sha==receipt['sha256'],relative
  if sha in index:locations[relative]=index[sha];reused+=1
  else:
   destination=ROOT/relative;destination.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(original,destination);locations[relative]=relative;index[sha]=relative;copied+=1
 for file in source.iterdir():
  if file.is_file()and(file.suffix=='.json'or file.name=='question-envelopes.json.gz'):shutil.copy2(file,target/file.name)
 for folder in ['espn','assets','modernization-baseline']:
  if (source/folder).exists():shutil.copytree(source/folder,target/folder,dirs_exist_ok=True)
 for game in ['nfl','mlb']:
  folder=ROOT/base/'games'/game;folder.mkdir(parents=True,exist_ok=True)
  for file in (origin/base/'games'/game).glob('*.json'):
   record=next(r for r in expected['games']if r['id']==json.loads(file.read_text())['id']);assert hashlib.sha256(file.read_bytes()).hexdigest()==record['sha256'];shutil.copy2(file,folder/file.name)
 for file in (origin/base).glob('SPORTS-REVIEW*'):
  if file.is_file():shutil.copy2(file,ROOT/'content/sports-recency'/('author-'+file.name.lower()))
 (ROOT/'content/sports-recency/author-review.json').write_text(encoded(expected));(ROOT/'content/sports-recency/evidence-locations.json').write_text(encoded(locations))
 # Audit uses the exact original manifest/primary values, resolving duplicate
 # raw documents to already committed research cache entries.
 audit=(origin/'tools/weekly-sports-audit.py').read_text();audit=audit.replace("def raw(p):return gzip.decompress(p.read_bytes())if p.suffix=='.gz'else p.read_bytes()",'''LOCATIONS=json.loads((ROOT/'content/sports-recency/evidence-locations.json').read_text())
def raw(p):
 if not p.exists():p=ROOT/LOCATIONS[str(p.relative_to(ROOT))]
 assert p.resolve().is_relative_to(ROOT)
 return gzip.decompress(p.read_bytes())if p.suffix=='.gz'else p.read_bytes()''')
 audit=audit.replace("(B/'SPORTS-REVIEW.json').write_text", "(ROOT/'content/sports-recency/replayed-source-audit.json').write_text")
 (ROOT/'tools/audit-imported-sports.py').write_text(audit)
 picker=(origin/'tools/weekly-sports-picker.cjs').read_text();(ROOT/'tools/check-imported-sports-picker.cjs').write_text(picker)
 print(json.dumps({'copiedArtifacts':copied,'reusedIdenticalArtifacts':reused,'games':20,'scope':'Frozen numerical sports sources/payloads only. No old application UI or calendar imported.'}))
