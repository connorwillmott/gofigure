#!/usr/bin/env python3
"""Offline, versioned authoring evidence. Does not write to dist or schedules."""
import argparse
import gzip
import hashlib
import json
import pathlib
import re
import sqlite3
import tempfile
import os

ROOT = pathlib.Path(__file__).resolve().parents[1]
LIBRARY = ROOT / 'content/library'


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()


def digest(value):
    return hashlib.sha256(canonical(value)).hexdigest()


def atomic_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = pathlib.Path(f.name)
        f.write(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False).encode() + b'\n')
    os.replace(tmp, path)


class Library:
    def __init__(self, root=LIBRARY):
        self.root = pathlib.Path(root)
        self.manifest = self.root / 'manifest.json'

    def read_manifest(self):
        return json.loads(self.manifest.read_text()) if self.manifest.exists() else {'schemaVersion': 1, 'datasets': {}, 'questions': {}}

    def snapshot(self, value):
        sha = digest(value)
        path = self.root / 'snapshots' / (sha + '.json.gz')
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(gzip.compress(canonical(value), mtime=0))
        return sha

    def read_snapshot(self, sha):
        if not re.fullmatch('[a-f0-9]{64}', sha):
            raise ValueError('Invalid snapshot hash')
        value = json.loads(gzip.decompress((self.root / 'snapshots' / (sha + '.json.gz')).read_bytes()))
        if digest(value) != sha:
            raise ValueError('Snapshot checksum mismatch: ' + sha)
        return value

    def add(self, dataset):
        """Append an immutable version; importing the same evidence is a no-op."""
        for field in ['id', 'title', 'game', 'period', 'scope', 'unit', 'sources', 'records', 'provenance']:
            if field not in dataset:
                raise ValueError('Missing ' + field)
        if not re.fullmatch(r'[a-zA-Z0-9._:/-]+', dataset['id']):
            raise ValueError('Invalid dataset ID')
        if dataset['game'] not in ['country', 'nfl', 'mlb', 'pop', 'shared']:
            raise ValueError('Invalid game')
        if not dataset['sources'] or not all(str(s).startswith(('https://', 'http://')) for s in dataset['sources']):
            raise ValueError('At least one source URL is required')
        if not isinstance(dataset['records'], list) or not dataset['records']:
            raise ValueError('Nonempty records required')
        # allow_nan=False also rejects nested nonfinite values.
        sha = self.snapshot(dataset)
        manifest = self.read_manifest()
        versions = manifest['datasets'].setdefault(dataset['id'], [])
        if sha not in versions:
            versions.append(sha)
            atomic_json(self.manifest, manifest)
        return sha

    def question(self, key, payload, evidence, context=None, review=None):
        """Save usage separately from facts; no implicit review or publication."""
        manifest = self.read_manifest()
        for dataset_id, sha in evidence.items():
            if sha not in manifest['datasets'].get(dataset_id, []):
                raise ValueError('Unknown evidence version: ' + dataset_id)
        content_hash = digest(payload)
        evidence_hash = digest(evidence)
        record = {'payload': payload, 'evidence': evidence, 'contentHash': content_hash,
                  'evidenceHash': evidence_hash, 'context': context or {}}
        old = manifest['questions'].get(key)
        if review is not None:
            if not review.get('basis') or not review.get('reviewedAt'):
                raise ValueError('A completed review needs a date and basis')
            record['review'] = {**review, 'contentHash': content_hash, 'evidenceHash': evidence_hash}
        elif old:
            previous = self.read_snapshot(old)
            if previous['contentHash'] == content_hash and previous['evidenceHash'] == evidence_hash and 'review' in previous:
                record['review'] = previous['review']
        new_sha = self.snapshot(record)
        history = manifest.setdefault('questionHistory', {}).setdefault(key, [])
        for version in [old, new_sha]:
            if version and version not in history:
                history.append(version)
        manifest['questions'][key] = new_sha
        atomic_json(self.manifest, manifest)
        return record

    def check(self, envelope):
        manifest = self.read_manifest()
        evidence = envelope['evidence']
        unknown = [id for id, sha in evidence.items() if sha not in manifest['datasets'].get(id, [])]
        if unknown:
            raise ValueError('Unknown evidence versions: ' + ', '.join(unknown))
        sha = manifest['questions'].get(envelope['key'])
        old = self.read_snapshot(sha) if sha else {}
        content_changed = old.get('contentHash') != digest(envelope['payload'])
        source_changed = old.get('evidenceHash') != digest(evidence)
        newer = [id for id, version in evidence.items() if manifest['datasets'][id][-1] != version]
        return {'new': not old, 'contentChanged': content_changed, 'sourceChanged': source_changed,
                'newerEvidenceAvailable': newer, 'missingEvidenceLinks': not bool(evidence),
                'reviewReusable': bool(old.get('review')) and bool(evidence) and not content_changed and not source_changed and not newer}

    def repeats(self, limit=20):
        groups = {}
        for key, sha in self.read_manifest()['questions'].items():
            saved = self.read_snapshot(sha)
            q = saved['payload']['question']
            context = saved['context']
            # Same category and same rows regardless of presentation order.
            # This flags candidates; related cohorts still need editorial judgment.
            rows = q.get('rows', [])
            if not rows:
                continue
            signature = digest({'answer': q.get('answer'), 'rows': sorted(rows, key=canonical)})
            identity = (context.get('game'), context.get('edition'), context.get('round'))
            groups.setdefault(signature, {})[identity] = {k: context.get(k) for k in ['game','edition','round','date','theme','answer']}
        candidates = [list(group.values()) for group in groups.values() if len({(r['game'],r['edition']) for r in group.values()}) > 1]
        return {'candidateGroups': len(candidates), 'groups': candidates[:limit],
                'note': 'Exact same answer/rows across different editions; not a full similarity or fun review. Current/prepared copies of the same edition are deduplicated.'}

    def validate(self):
        manifest = self.read_manifest()
        checked = set()
        def visit(sha):
            if sha in checked:
                return
            value = self.read_snapshot(sha)
            checked.add(sha)
            def links(node):
                if isinstance(node, dict):
                    if isinstance(node.get('artifact'), str) and re.fullmatch('[a-f0-9]{64}', node['artifact']):
                        visit(node['artifact'])
                    for v in node.values():
                        links(v)
                elif isinstance(node, list):
                    for v in node:
                        links(v)
            links(value)
        for versions in manifest['datasets'].values():
            for sha in versions:
                visit(sha)
        for sha in manifest.get('reviewArchives', {}).values():
            visit(sha)
        for sha in manifest.get('sourceArchives', {}).values():
            visit(sha)
        for versions in manifest.get('questionHistory', {}).values():
            for sha in versions:
                visit(sha)
        for key, sha in manifest['questions'].items():
            visit(sha)
            saved = self.read_snapshot(sha)
            if saved['contentHash'] != digest(saved['payload']) or saved['evidenceHash'] != digest(saved['evidence']):
                raise ValueError('Invalid question hashes: ' + key)
            for id, version in saved['evidence'].items():
                if version not in manifest['datasets'].get(id, []):
                    raise ValueError('Invalid question evidence: ' + key)
            review = saved.get('review')
            if review and (not review.get('basis') or not review.get('reviewedAt') or review['contentHash'] != saved['contentHash'] or review['evidenceHash'] != saved['evidenceHash']):
                raise ValueError('Stale or incomplete review: ' + key)
        return {'datasets': len(manifest['datasets']), 'questions': len(manifest['questions']), 'checkedSnapshots': len(checked)}

    def build(self):
        """Rebuild a disposable query index; canonical evidence stays in snapshots."""
        self.root.mkdir(parents=True, exist_ok=True)
        fd, temp = tempfile.mkstemp(dir=self.root, suffix='.sqlite')
        os.close(fd)
        try:
            db = sqlite3.connect(temp)
            db.executescript('''CREATE TABLE datasets(id TEXT,version TEXT PRIMARY KEY,title TEXT,game TEXT,period TEXT,scope TEXT,unit TEXT,record_count INTEGER,current INTEGER,search TEXT);
                CREATE TABLE questions(key TEXT PRIMARY KEY,game TEXT,edition TEXT,round INTEGER,date TEXT,theme TEXT,answer TEXT,reviewed INTEGER,snapshot TEXT);
                CREATE INDEX dataset_game ON datasets(game,current);''')
            manifest = self.read_manifest()
            for dataset_id, versions in manifest['datasets'].items():
                for sha in versions:
                    d = self.read_snapshot(sha)
                    db.execute('INSERT INTO datasets VALUES (?,?,?,?,?,?,?,?,?,?)', (dataset_id, sha, d['title'], d['game'], str(d['period']), d['scope'], str(d['unit']), len(d['records']), int(sha == versions[-1]), ' '.join(str(d.get(k, '')) for k in ['id', 'title', 'period', 'scope', 'unit', 'tags', 'sources']).lower()))
            for key, sha in manifest['questions'].items():
                q = self.read_snapshot(sha)
                c = q['context']
                db.execute('INSERT INTO questions VALUES (?,?,?,?,?,?,?,?,?)', (key, c.get('game'), c.get('edition'), c.get('round'), c.get('date'), c.get('theme'), c.get('answer'), int('review' in q), sha))
            db.commit()
            db.close()
            os.replace(temp, self.root / 'index.sqlite')
        finally:
            if os.path.exists(temp):
                os.unlink(temp)

    def query(self, sql, args=()):
        # Rebuild explicitly after mutations; no dependency on another worktree.
        if not (self.root / 'index.sqlite').exists():
            self.build()
        db = sqlite3.connect(f'file:{self.root / "index.sqlite"}?mode=ro', uri=True)
        db.row_factory = sqlite3.Row
        try:
            return [dict(r) for r in db.execute(sql, args)]
        finally:
            db.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    sub.add_parser('build')
    sub.add_parser('stats')
    sub.add_parser('validate')
    repeat = sub.add_parser('repeats'); repeat.add_argument('--limit', type=int, default=10)
    search = sub.add_parser('search'); search.add_argument('words'); search.add_argument('--game', choices=['country', 'nfl', 'mlb', 'pop', 'shared']); search.add_argument('--limit', type=int, default=12)
    show = sub.add_parser('show'); show.add_argument('id'); show.add_argument('--version'); show.add_argument('--offset', type=int, default=0); show.add_argument('--limit', type=int, default=10)
    use = sub.add_parser('usage'); use.add_argument('words', nargs='?', default=''); use.add_argument('--limit', type=int, default=20)
    add = sub.add_parser('add'); add.add_argument('file', type=pathlib.Path)
    q = sub.add_parser('question'); q.add_argument('file', type=pathlib.Path, help='Object with key,payload,evidence,context; optional review only after actual completed review')
    check = sub.add_parser('check'); check.add_argument('file', type=pathlib.Path, help='Same question envelope; reports changes without writing')
    args = parser.parse_args()
    lib = Library()
    if args.command == 'build':
        lib.build(); out = {'status': 'built'}
    elif args.command == 'validate':
        out = lib.validate()
    elif args.command == 'stats':
        out = {'datasets': lib.query('SELECT game,count(*) datasets,sum(record_count) records FROM datasets WHERE current=1 GROUP BY game'), 'questionUsage': lib.query('SELECT game,count(*) questions,sum(reviewed) recordedReviews FROM questions GROUP BY game')}
    elif args.command == 'repeats':
        out = lib.repeats(max(1,min(args.limit,50)))
    elif args.command == 'search':
        terms = args.words.lower().split()
        clauses = ['current=1'] + ['instr(search,?)>0' for _ in terms]
        values = terms[:]
        if args.game:
            clauses.append('game=?'); values.append(args.game)
        values.append(max(1, min(args.limit, 50)))
        out = lib.query('SELECT id,version,title,game,period,scope,unit,record_count FROM datasets WHERE ' + ' AND '.join(clauses) + ' ORDER BY game,title LIMIT ?', values)
    elif args.command == 'show':
        versions = lib.read_manifest()['datasets'].get(args.id, [])
        sha = args.version or (versions[-1] if versions else '')
        if sha not in versions:
            parser.error('Unknown dataset/version')
        d = lib.read_snapshot(sha)
        records = d.pop('records')
        out = {**d, 'version': sha, 'recordCount': len(records), 'records': records[max(0,args.offset):max(0,args.offset)+max(1,min(args.limit,50))]}
    elif args.command == 'usage':
        out = lib.query('SELECT key,game,edition,round,date,theme,answer,reviewed FROM questions WHERE instr(lower(coalesce(theme,\'\')||\' \'||coalesce(answer,\'\')),?)>0 ORDER BY date DESC,key LIMIT ?', (args.words.lower(), max(1, min(args.limit, 100))))
    elif args.command == 'add':
        out = {'version': lib.add(json.loads(args.file.read_text()))}; lib.build()
    else:
        d = json.loads(args.file.read_text())
        if args.command == 'question':
            out = lib.question(**d); out.pop('payload'); lib.build()
        else:
            out = lib.check(d)
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
