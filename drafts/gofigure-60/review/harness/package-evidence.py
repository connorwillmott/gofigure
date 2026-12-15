"""Keep source evidence out of browser assets; retain a pinned offline archive."""
import argparse,hashlib,io,json,tarfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[4]
OUT=ROOT/'content/gofigure-60-publication/evidence'
OUT.mkdir(parents=True,exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
parser=argparse.ArgumentParser();parser.add_argument('--groups',nargs='*',choices=['world','pop','history','nature','nfl','mlb']);args=parser.parse_args()
previous=json.loads((OUT/'manifest.json').read_bytes())if (OUT/'manifest.json').exists()else {'archives':[]}
records=[]
for group in ['world','pop','history','nature','nfl','mlb']:
 if args.groups and group not in args.groups:
  records.append(next(r for r in previous['archives']if r['group']==group));continue
 folder=ROOT/'drafts/gofigure-60/review/evidence'/group
 files=[p for p in sorted(folder.rglob('*'))if p.is_file()and p.suffix not in ['.png','.pyc']and '__pycache__'not in p.parts]
 stream=io.BytesIO()
 with tarfile.open(fileobj=stream,mode='w:gz',compresslevel=9)as archive:
  for file in files:archive.add(file,arcname=str(file.relative_to(ROOT)),recursive=False)
 data=stream.getvalue();parts=[]
 for i,start in enumerate(range(0,len(data),750000)):
  filename=f'{group}-{i:03d}.tgz.part';part=data[start:start+750000];(OUT/filename).write_bytes(part);parts.append({'file':filename,'sha256':sha(part),'bytes':len(part)})
 records.append({'group':group,'archiveSha256':sha(data),'files':len(files),'uncompressedBytes':sum(p.stat().st_size for p in files),'parts':parts})
(OUT/'manifest.json').write_text(json.dumps({'schemaVersion':1,'archives':records,'basis':'Pinned exact provider responses, extracts, evidence receipts and replay scripts. Source acquisition dates remain in the individual receipts; frozen data is not represented as freshly downloaded.'},indent=2)+'\n')
print(json.dumps({r['group']:{'files':r['files'],'parts':len(r['parts']),'bytes':sum(p['bytes']for p in r['parts'])}for r in records},indent=2))
