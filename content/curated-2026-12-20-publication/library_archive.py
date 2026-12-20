"""Deterministic, hash-pinned transport for unchanged immutable Library files.

Only this bounded package's library/snapshots/*.json.gz are archived. ASCII
base64 parts permit Git tree transport without changing the underlying bytes.
Hydration never replaces a corrupt or unexpected existing snapshot.
"""
import argparse
import base64
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tarfile
import tempfile

BASE = Path(__file__).resolve().parent
NAME = re.compile(r'[0-9a-f]{64}\.json\.gz\Z')


def sha(body):
    return hashlib.sha256(body).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False)+'\n').encode()


def write_changed(path, body):
    if not path.exists()or path.read_bytes()!=body:path.write_bytes(body)


def build(base=BASE, *, validate_library=True, part_chars=262144):
    """Explicit local packaging; no source claims or Library versions change."""
    base=Path(base)
    if validate_library:
        from data_library import Library
        Library(base/'library').validate()
    paths=sorted((base/'library/snapshots').glob('*.json.gz'))
    assert paths and len(paths)<=10000, 'Unexpected Library snapshot inventory'
    assert all(NAME.fullmatch(p.name)and not p.is_symlink()for p in paths), 'Unsafe Library snapshot'
    records=[];buffer=io.BytesIO()
    with gzip.GzipFile(fileobj=buffer,mode='wb',filename='',mtime=0,compresslevel=9)as compressed:
        with tarfile.open(fileobj=compressed,mode='w',format=tarfile.USTAR_FORMAT)as archive:
            for path in paths:
                body=path.read_bytes();records.append({'file':path.name,'bytes':len(body),'sha256':sha(body)})
                info=tarfile.TarInfo(path.name);info.size=len(body);info.mode=0o644;info.mtime=0;info.uid=info.gid=0
                info.uname=info.gname='';archive.addfile(info,io.BytesIO(body))
    archive_bytes=buffer.getvalue();transport=base64.b64encode(archive_bytes)
    assert part_chars>=4 and part_chars%4==0
    directory=base/'library-archive';directory.mkdir(exist_ok=True)
    parts=[]
    for offset in range(0,len(transport),part_chars):
        name=f'part-{len(parts)+1:04d}.b64';body=transport[offset:offset+part_chars]+b'\n'
        write_changed(directory/name,body);parts.append({'file':name,'bytes':len(body),'sha256':sha(body)})
    expected_parts={p['file']for p in parts}
    for old in directory.glob('part-*.b64'):
        if old.name not in expected_parts:old.unlink()
    manifest={'schemaVersion':1,'encoding':'base64','archiveFormat':'tar.gz','scope':'Only unchanged library/snapshots/*.json.gz; no prepared payloads, provider artifacts or full shared Library.',
              'libraryManifestSha256':sha((base/'library/manifest.json').read_bytes()),'snapshotCount':len(records),'snapshotBytes':sum(p['bytes']for p in records),
              'archiveBytes':len(archive_bytes),'archiveSha256':sha(archive_bytes),'parts':parts,'members':records}
    body=encoded(manifest);write_changed(directory/'manifest.json',body)
    lock_path=base/'publication-lock.json';lock=json.loads(lock_path.read_bytes())
    assert lock['boundedLibraryManifestSha256']==manifest['libraryManifestSha256'], 'Library changed since admission'
    lock['libraryArchive']={'manifest':'library-archive/manifest.json','sha256':sha(body)}
    write_changed(lock_path,encoded(lock))
    return {'snapshots':len(records),'snapshotBytes':manifest['snapshotBytes'],'archiveBytes':len(archive_bytes),'parts':len(parts),'manifestSha256':sha(body)}


def hydrate(base=BASE, *, write=True):
    """Verify the complete archive and existing files before creating any file."""
    base=Path(base);lock=json.loads((base/'publication-lock.json').read_bytes());pin=lock.get('libraryArchive')
    assert pin and pin['manifest']=='library-archive/manifest.json', 'Library archive admission pin missing'
    directory=base/'library-archive';raw=(directory/'manifest.json').read_bytes()
    assert sha(raw)==pin['sha256'], 'Library archive index changed'
    manifest=json.loads(raw)
    assert manifest['schemaVersion']==1 and manifest['encoding']=='base64' and manifest['archiveFormat']=='tar.gz', 'Unknown Library archive format'
    library_manifest=sha((base/'library/manifest.json').read_bytes())
    assert library_manifest==manifest['libraryManifestSha256']==lock['boundedLibraryManifestSha256'], 'Bounded Library manifest changed'
    records=manifest['members'];expected={r['file']:r for r in records}
    assert 0<len(records)<=10000 and len(expected)==len(records)==manifest['snapshotCount'], 'Duplicate/missing Library archive member'
    assert all(NAME.fullmatch(name)for name in expected), 'Unsafe Library archive member name'
    assert sum(r['bytes']for r in records)==manifest['snapshotBytes']<=50000000, 'Library archive exceeds extraction bound'
    chunks=[];part_names=set()
    assert 0<len(manifest['parts'])<=200, 'Unexpected Library archive parts'
    for part in manifest['parts']:
        assert re.fullmatch(r'part-[0-9]{4}\.b64',part['file'])and part['file']not in part_names, 'Unsafe/duplicate Library archive part'
        part_names.add(part['file']);body=(directory/part['file']).read_bytes()
        assert len(body)==part['bytes']and sha(body)==part['sha256'], 'Library archive part changed'
        assert body.endswith(b'\n')and len(body)<=262145, 'Unexpected Library archive transport size'
        chunks.append(body[:-1])
    archive_bytes=base64.b64decode(b''.join(chunks),validate=True)
    assert len(archive_bytes)==manifest['archiveBytes']and sha(archive_bytes)==manifest['archiveSha256'], 'Library archive changed'
    verified={};total=0
    with tarfile.open(fileobj=io.BytesIO(archive_bytes),mode='r|gz')as archive:
        for member in archive:
            assert member.isfile()and NAME.fullmatch(member.name)and member.name in expected and member.name not in verified, 'Unsafe/duplicate Library archive tar member'
            record=expected[member.name]
            assert member.size==record['bytes']and len(verified)<manifest['snapshotCount'], 'Library archive member size/count differs'
            total+=member.size;assert total<=manifest['snapshotBytes'], 'Library archive exceeds declared size'
            body=archive.extractfile(member).read(member.size+1)
            assert len(body)==record['bytes']and sha(body)==record['sha256'], 'Library archive snapshot changed'
            verified[member.name]=body
    assert set(verified)==set(expected)and total==manifest['snapshotBytes'], 'Library archive incomplete'
    snapshots=base/'library/snapshots'
    assert not snapshots.is_symlink(), 'Unsafe Library snapshot directory'
    existing={p.name:p for p in snapshots.glob('*.json.gz')}if snapshots.exists()else{}
    assert set(existing)<=set(expected), 'Unexpected loose Library snapshot; explicit repack required'
    for name,path in existing.items():
        assert not path.is_symlink()and path.is_file()and sha(path.read_bytes())==expected[name]['sha256'], 'Existing Library snapshot differs; refusing replacement'
    missing=sorted(set(expected)-set(existing))
    if write and missing:
        snapshots.mkdir(parents=True,exist_ok=True)
        for name in missing:
            # Link a complete temporary file atomically, without overwriting a
            # file another local process may already have hydrated.
            with tempfile.NamedTemporaryFile(dir=snapshots,prefix='.hydrate-',delete=False)as temporary:
                temporary.write(verified[name]);temp=Path(temporary.name)
            try:
                try:os.link(temp,snapshots/name)
                except FileExistsError:
                    assert not(snapshots/name).is_symlink()and sha((snapshots/name).read_bytes())==expected[name]['sha256'], 'Concurrent Library snapshot differs'
            finally:temp.unlink(missing_ok=True)
    return {'snapshots':len(expected),'hydrated':len(missing)if write else 0,'missing':len(missing),'archiveSha256':manifest['archiveSha256'],'libraryManifestSha256':library_manifest}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--pack',action='store_true');parser.add_argument('--check-only',action='store_true');args=parser.parse_args()
    print(json.dumps(build()if args.pack else hydrate(write=not args.check_only)))
