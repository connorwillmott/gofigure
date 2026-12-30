"""Content and proof checks for the six-category December 29 release."""
import gzip
import json
from collections import Counter
from datetime import date, timedelta
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = Path('content/weekly/2026-12-29')
FOLDER = ROOT / BASE
GAMES = ('country', 'nature', 'history', 'pop', 'mlb', 'nfl')


def sha(data):
    return sha256(data).hexdigest()


def batch():
    return json.loads((FOLDER / 'release.json').read_bytes())


def before_catalog(data):
    """Compare archived runs only after reversing these exact registrations."""
    def identifiers(prefix):
        return [f"'{prefix}-{n}'" for n in range(93001, 93031)]
    for lead, keys, suffix in (
        ('const editions={', identifiers('POP') + identifiers('NAT'), ':[],'),
        ('const historyLists=new Set([', identifiers('HIS'), ','),
    ):
        addition = (lead + ''.join(k + suffix for k in keys)).encode()
        assert data.count(addition) == 1, 'Missing or reordered picker registrations'
        data = data.replace(addition, lead.encode())
    return data


def extend(path, result):
    for a in batch()['entries']:
        g = a['game']
        world = g == 'country'
        if path != ('dist/content/manifest.json' if world else f'dist/{g}/schedule.json'):
            continue
        row = a['release']
        rows = result['releaseSchedule' if world else 'releases']
        assert row['date'] == str(date.fromisoformat(rows[-1]['date']) + timedelta(days=1))
        assert (row.get('id') or row.get('edition')) == a['id']
        assert all((r.get('id') or r.get('edition')) != a['id'] for r in rows)
        if world:
            entry = a['themeEntry']
            existing = result['themeEditions']
            assert entry['id'] == a['id'] and entry['index'] == 1 + max(e['index'] for e in existing)
            assert all(e['id'] != entry['id'] and e['file'] != entry['file'] for e in existing)
            existing.append(entry)
        elif g in ('nfl', 'mlb'):
            assert row['day'] == 1 + max(r['day'] for r in rows)
        else:
            assert row['number'] == len(rows) + 1
        rows.append(row)
    return result


def approvals(status):
    for e in batch()['entries']:
        if e['game'] == 'country':
            status['games'][e['id']] = dict(approved=True, approvalBasis='explicit-release-request',
                approvedAt='2026-12-29', automatedValidation=True, sourceRegistry=str(BASE/'library/manifest.json'))


def outputs(game=None):
    games = json.loads(gzip.decompress((FOLDER / 'games.json.gz').read_bytes()))
    entries = batch()['entries']
    assert set(games) == {a['id'] for a in entries}
    result = {}
    for a in entries:
        if game and a['game'] != game:
            continue
        folder = 'content' if a['game'] == 'country' else a['game']
        filename = 'season30/' + a['id'].lower() + '.json'
        assert a.get('themeEntry', a['release'])['file'] == filename
        assert a['file'] == f'dist/{folder}/{filename}'
        data = games[a['id']].encode()
        assert sha(data) == a['sha256'], a['id']
        result[a['file']] = data
    return result


def check_content(public):
    b = batch()
    data = outputs()
    assert Counter(e['game'] for e in b['entries']) == Counter({g:30 for g in GAMES})
    assert len(data) == 180
    manifest = (FOLDER/'library/manifest.json').read_bytes()
    assert sha(manifest) == b['manifest']
    sources = json.loads(gzip.decompress((FOLDER/'library/evidence.json.gz').read_bytes()))
    used = {}
    boards = set()
    for a in b['entries']:
        ident = a['id']
        raw = data[a['file']]
        if public:
            assert (ROOT/a['file']).read_bytes() == raw, ident
        payload = json.loads(raw)
        assert payload['id'] == ident
        compact = lambda value: sha(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode())
        assert compact(payload) == a['runtimeHash']
        submission = payload.copy()
        if a['game'] in ('mlb', 'nfl'):
            del submission['guessNames']
        assert compact(submission) == a['submissionHash']
        assert a.get('themeEntry', a['release']).get('theme', payload['theme']) == payload['theme']
        qs = payload['questions']
        world = a['game'] == 'country'
        if world:
            assert len(qs) == 5 and qs[2] == payload['countryGames']['oddOneOut']
            qs = [*qs[:3], qs[4], qs[3]]
        assert [q['type'] for q in qs] == ['choice','choice', 'free' if world else 'odd-one-out','ranking','free' if world else 'country-board']
        for q in qs[:2]:
            assert len(set(q['options'])) == 4 and q['answer'] in q['options'], ident
        assert len({r[1] for r in qs[2]['rows']} | {qs[2]['oddOut']['country']}) == 5
        assert len({r[1] for r in qs[3]['rows']}) == 4
        board = qs[4]
        names = frozenset(r[1] for r in board['rows'])
        assert 6 <= len(names) == len(board['rows']) == board['boardLimit'] <= 12, ident
        assert names not in boards, ident
        boards.add(names)
        if world and board.get('unrankedBoard'):
            assert board['boardTitle'] == board['answer'], ident
        if board.get('boardClues'):
            assert len(board['boardClues']) == len(names), ident
        for q in qs:
            assert q['tidbit'].strip() and q['detail'].strip() and q['source'].startswith('http')
            assert q['detail'] != q['answer'] and not (q.get('prompt') and q['detail'].startswith(q['prompt'])), ident
            assert q['sourceKeys'] and set(q['sourceKeys']) == set(q['sourceVersions'])
            for key, version in q['sourceVersions'].items():
                assert key not in used and sha(sources[version].encode()) == version, key
                used[key] = [version]
    assert used == json.loads(manifest)['datasets'] and len(used) == 900
    assert set(sources) == {v[0] for v in used.values()}


def check(public=True):
    from curated_publication import AUXILIARY_ASSETS, BASE as HARNESS, browser_result, ui_hash
    check_content(public)
    b = batch()
    review = FOLDER/'review'
    score = json.loads((review/'score-checks.json').read_bytes())
    assert score['transcripts'] == 14940
    assert [(r['id'], r['hash']) for r in score['receipts']] == [
        (e['id'], e['runtimeHash']) for e in b['entries']]
    assert all(r['checks'] == r['board'] and r['misses'] > 0 for r in score['receipts'])
    assets = {asset:sha((ROOT/asset).read_bytes()) for asset in AUXILIARY_ASSETS}
    ui = ui_hash()
    assert set(b['proofs']) == {f'browser-{m}-{label}.json' for m in ('correct','mixed') for label in ('final30','boundary30')}
    for name, fingerprint in b['proofs'].items():
        raw = (review/name).read_bytes()
        assert sha(raw) == fingerprint
        report = json.loads(raw)
        assert report['catalogMode'] == 'dated-public' and not report['failures']
        assert report['uiHash'] == ui and report['assetHashes'] == assets
        assert report['harnessHash'] == sha((ROOT/HARNESS/'browser.cjs').read_bytes())
        entries = b['entries']
        if 'boundary30' in name:
            entries = [a for i,a in enumerate(entries) if i%30 in (0,29)]
        assert len(report['results']) == 2*len(entries)
        for a in entries:
            matches = [r for r in report['results'] if r['key'] == a['id']]
            assert {r['viewport']['width'] for r in matches} == {390,1280}
            for r in matches:
                assert r['mode'] == name.split('-')[1] and r['invalidChecked'] and r['duplicatesChecked']
                assert r['mode'] == 'correct' or r['decoyChecked']
                browser_result(r,a,a['runtimeHash'],ui,a['submissionHash'])


def before_players(data):
    """Restore the previous NFL dictionary exactly for historical hash checks."""
    for name in (b'"Cedrick Lattimore",', b'"Elias Neal",', b'"Mekhi Garner",'):
        assert data.count(name) == 1, 'NFL search list does not contain the three new names'
        data = data.replace(name, b'')
    return data
