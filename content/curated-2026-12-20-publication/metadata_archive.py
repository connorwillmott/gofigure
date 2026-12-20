"""Exact, fail-closed transport for the two oversized publication JSON files."""
import argparse
import base64
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile

BASE=Path(__file__).resolve().parent
TARGETS=('release.json','revisions/before-team-spacing-release.json')
READERS=('metadata_archive.py','metadata-reader.cjs')
FIXTURE_FIND='function entries(){const p=read('
FIXTURE_REPLACE="function entries(){require('./metadata-reader.cjs').ensure();const p=read("


def sha(body):return hashlib.sha256(body).hexdigest()
def encoded(value):return(json.dumps(value,ensure_ascii=False,indent=2,allow_nan=False)+'\n').encode()
def canonical(value):return sha(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode())
def write_changed(path,body):
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists()or path.read_bytes()!=body:path.write_bytes(body)


def build(base=BASE):
    base=Path(base);directory=base/'metadata-archive';records=[];buffer=io.BytesIO()
    with gzip.GzipFile(fileobj=buffer,mode='wb',filename='',mtime=0,compresslevel=9)as zipped:
        with tarfile.open(fileobj=zipped,mode='w',format=tarfile.USTAR_FORMAT)as archive:
            for name in TARGETS:
                body=(base/name).read_bytes();records.append({'file':name,'bytes':len(body),'sha256':sha(body),'canonicalSha256':canonical(json.loads(body))})
                info=tarfile.TarInfo(name);info.size=len(body);info.mode=0o644;info.mtime=0;info.uid=info.gid=0;info.uname=info.gname='';archive.addfile(info,io.BytesIO(body))
    body=buffer.getvalue();transport=base64.b64encode(body);parts=[]
    for offset in range(0,len(transport),262144):
        name=f'part-{len(parts)+1:04d}.b64';chunk=transport[offset:offset+262144]+b'\n';write_changed(directory/name,chunk);parts.append({'file':name,'bytes':len(chunk),'sha256':sha(chunk)})
    for old in directory.glob('part-*.b64'):
        if old.name not in{p['file']for p in parts}:old.unlink()
    index={'schemaVersion':1,'encoding':'base64','archiveFormat':'tar.gz','scope':'Only exact minified release.json and revisions/before-team-spacing-release.json. No game payloads, schedules or Library data.','archiveBytes':len(body),'archiveSha256':sha(body),'parts':parts,'members':records}
    raw=encoded(index);write_changed(directory/'manifest.json',raw)
    lock=json.loads((base/'publication-lock.json').read_bytes());assert records[0]['canonicalSha256']==lock['releaseCanonicalSha256'], 'Canonical release changed'
    pin={'manifest':'metadata-archive/manifest.json','sha256':sha(raw),'readerSha256':{name:sha((base/name).read_bytes())for name in READERS}}
    fixture=base/'fixtures.cjs';original=directory/'fixtures-before-transport.cjs'
    if fixture.exists():
        old=original.read_bytes()if original.exists()else fixture.read_bytes();text=old.decode('utf-8','strict');assert text.count(FIXTURE_FIND)==1, 'Unexpected original fixture reader'
        new=text.replace(FIXTURE_FIND,FIXTURE_REPLACE).encode();assert fixture.read_bytes()in(old,new), 'Fixture differs beyond metadata-read adapter'
        write_changed(original,old);write_changed(fixture,new)
        pin['fixtureReaderOverlay']={'file':'fixtures.cjs','original':'metadata-archive/fixtures-before-transport.cjs','originalSha256':sha(old),'currentSha256':sha(new),'find':FIXTURE_FIND,'replace':FIXTURE_REPLACE,'scope':'Only exact verified metadata restoration before the previously executed entries function. Historical browser execution evidence remains unchanged.'}
    lock['metadataArchive']=pin;write_changed(base/'publication-lock.json',encoded(lock))
    return {'members':len(records),'archiveBytes':len(body),'parts':len(parts),'manifestSha256':sha(raw)}


def hydrate(base=BASE):
    base=Path(base);lock=json.loads((base/'publication-lock.json').read_bytes());pin=lock.get('metadataArchive')
    assert pin and pin['manifest']=='metadata-archive/manifest.json', 'Metadata archive admission pin missing'
    assert set(pin['readerSha256'])==set(READERS), 'Metadata reader pin missing'
    for name,h in pin['readerSha256'].items():assert sha((base/name).read_bytes())==h, 'Metadata reader changed'
    directory=base/'metadata-archive';raw=(directory/'manifest.json').read_bytes();assert sha(raw)==pin['sha256'], 'Metadata archive index changed'
    index=json.loads(raw);assert index['schemaVersion']==1 and index['encoding']=='base64'and index['archiveFormat']=='tar.gz', 'Unknown metadata archive format'
    records=index['members'];expected={r['file']:r for r in records};assert len(records)==2 and set(expected)==set(TARGETS), 'Unsafe/duplicate metadata inventory'
    assert expected['release.json']['canonicalSha256']==lock['releaseCanonicalSha256'], 'Canonical metadata admission changed'
    assert sum(r['bytes']for r in records)<=10000000 and 0<len(index['parts'])<=20, 'Metadata archive exceeds bound'
    chunks=[];names=set()
    for i,part in enumerate(index['parts'],1):
        assert part['file']==f'part-{i:04d}.b64'and part['file']not in names, 'Unsafe metadata part'
        names.add(part['file']);body=(directory/part['file']).read_bytes()
        assert len(body)==part['bytes']and sha(body)==part['sha256']and body.endswith(b'\n')and len(body)<=262145, 'Metadata archive part changed'
        chunks.append(body[:-1])
    body=base64.b64decode(b''.join(chunks),validate=True);assert len(body)==index['archiveBytes']and sha(body)==index['archiveSha256'], 'Metadata archive changed'
    verified={}
    with tarfile.open(fileobj=io.BytesIO(body),mode='r|gz')as archive:
        for member in archive:
            assert member.isfile()and member.name in expected and member.name not in verified, 'Unsafe/duplicate metadata tar member'
            record=expected[member.name];assert member.size==record['bytes'], 'Metadata member size differs';data=archive.extractfile(member).read(member.size+1)
            assert len(data)==record['bytes']and sha(data)==record['sha256']and canonical(json.loads(data))==record['canonicalSha256'], 'Metadata member bytes/canonical facts changed'
            verified[member.name]=data
    assert set(verified)==set(TARGETS), 'Metadata archive incomplete'
    missing=[]
    for name in TARGETS:
        target=base/name;assert not target.is_symlink()and not target.parent.is_symlink(), 'Unsafe metadata target'
        if target.exists():assert sha(target.read_bytes())==expected[name]['sha256'], 'Existing metadata differs; refusing replacement'
        else:missing.append(name)
    for name in missing:
        target=base/name;target.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=target.parent,prefix='.metadata-',delete=False)as temporary:
            temporary.write(verified[name]);temp=Path(temporary.name)
        try:
            try:os.link(temp,target)
            except FileExistsError:assert not target.is_symlink()and sha(target.read_bytes())==expected[name]['sha256'], 'Concurrent metadata differs'
        finally:temp.unlink(missing_ok=True)
    return {'members':2,'hydrated':len(missing),'archiveSha256':index['archiveSha256'],'canonicalReleaseSha256':lock['releaseCanonicalSha256']}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--pack',action='store_true');parser.add_argument('--base',type=Path,default=BASE);args=parser.parse_args()
    print(json.dumps(build(args.base)if args.pack else hydrate(args.base)))
