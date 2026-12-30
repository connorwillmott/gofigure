"""Append reviewed weekly releases after the exact curated calendar."""
import copy
import season_publication as season
import nfl_complete_seasons as football
import gzip
import hashlib
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BATCHES = ('2026-12-27',)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(path, expected=None):
    body = path.read_bytes()
    if expected:
        assert sha(body) == expected, f'Weekly evidence changed: {path}'
    return json.loads(body)


def snapshot(folder, version):
    data = gzip.decompress((folder/'library/snapshots'/f'{version}.json.gz').read_bytes())
    assert sha(data) == version, 'Weekly source or usage snapshot changed'
    return json.loads(data)


def extend(path, original):
    result = copy.deepcopy(original)
    for name in BATCHES:
        batch = read(ROOT/'content/weekly'/name/'release.json')
        for a in batch['entries']:
            if path != f'dist/{a["game"]}/schedule.json':
                continue
            row = a['release']
            rows = result['releases']
            assert row['number'] == len(rows) + 1
            assert row['date'] == str(date.fromisoformat(rows[-1]['date']) + timedelta(days=1))
            assert all(r['edition'] != row['edition'] and r['file'] != row['file'] for r in rows)
            rows.append(row)
    return football.transform(path, season.extend(path, result))


def outputs(game=None):
    result = {}
    for name in BATCHES:
        folder = ROOT/'content/weekly'/name
        batch = read(folder/'release.json')
        for a in batch['entries']:
            if game and game != a['game']:
                continue
            row = a['release']
            data = (folder/'games'/(row['edition']+'.json')).read_bytes()
            assert sha(data) == a['sha256'], 'Changed weekly game'
            result[f'dist/{a["game"]}/{row["file"]}'] = data
    result.update(season.outputs(game))
    return result


def check(public=True):
    from curated_publication import browser_result, digest, ui_hash, BASE, AUXILIARY_ASSETS
    if public:football.check()
    season.check(public)
    assets = {asset:(ROOT/asset).read_bytes() for asset in AUXILIARY_ASSETS}
    assets['dist/nfl/player-search.js'] = season.before_players(assets['dist/nfl/player-search.js'])
    assets['dist/answer-catalogs.js'] = season.before_catalog(assets['dist/answer-catalogs.js'])
    for name in BATCHES:
        folder = ROOT/'content/weekly'/name
        batch = read(folder/'release.json')
        assert sha((folder/'review/EDITORIAL.md').read_bytes()) == batch['editorial']
        manifest = read(folder/'library/manifest.json', batch['manifest'])
        reports = {k:read(folder/'review'/k,v) for k,v in batch['proofs'].items()}
        assert set(reports) == {f'browser-{m}-weekly-{s}.json' for m in ('correct','mixed') for s in ('motion','reduce')}
        for a in batch['entries']:
            row = a['release']
            ident = row['edition']
            assert a['game'] in ('history','nature')
            assert row['file'] == 'games/'+ident.lower()+'.json'
            payload = read(folder/'games'/(ident+'.json'),a['sha256'])
            assert (payload['gameFamily'],payload['id'],payload['theme']) == (a['game'],ident,row['theme'])
            if public:
                assert sha((ROOT/'dist'/a['game']/row['file']).read_bytes()) == a['sha256']
            qs = payload['questions']
            assert [q['type'] for q in qs] == ['choice','choice','odd-one-out','ranking','country-board']
            assert all(len(set(q['options'])) == 4 and q['answer'] in q['options'] for q in qs[:2])
            assert len(qs[2]['rows']) == len(qs[3]['rows']) == 4
            assert qs[2]['oddOut']['country'] == qs[2]['answer']
            assert len(set(x[2] for x in qs[3]['rows'])) == 4
            board = {r[1] for r in qs[4]['rows']}
            assert 7 <= len(board) == len(qs[4]['rows']) == qs[4]['boardLimit'] <= 10
            assert board < set(payload['guessNames']) and len(payload['guessNames']) >= 4*len(board)
            for i,q in enumerate(qs,1):
                usage = snapshot(folder,manifest['questions'][f'weekly-{name.replace("-","")}/{ident}/{i}'])
                assert usage['context']['date'] == row['date'] and usage['payload'] == {'question':q}
                assert usage['review']['contentHash'] == digest(usage['payload']) and usage['review']['basis']
                assert usage['evidence'] == q['sourceVersions'] and usage['review']['evidenceHash'] == digest(usage['evidence'])
                assert q['sourceKeys'] and set(q['sourceKeys']) == set(usage['evidence'])
                for key,version in usage['evidence'].items():
                    assert manifest['datasets'][key][-1] == version
                    source = snapshot(folder,version)
                    assert source['id'] == key and source['records'] and q['source'] in source['sources']
            expected = sha(json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode())
            for file,report in reports.items():
                assert report['catalogMode'] == 'dated-public' and not report['failures']
                assert report['uiHash']==ui_hash()
                assert report['harnessHash']==sha((ROOT/BASE/'browser.cjs').read_bytes())
                assert report['assetHashes']=={asset:sha(assets[asset]) for asset in AUXILIARY_ASSETS}
                matches = [r for r in report['results'] if r['key'] == ident]
                assert len(matches) == 2 and {r['viewport']['width'] for r in matches} == {390,1280}
                for r in matches:
                    assert r['mode'] == file.split('-')[1] and r['invalidChecked'] and r['duplicatesChecked']
                    assert r['mode'] == 'correct' or r['decoyChecked']
                    browser_result(r,a,expected,report['uiHash'],expected)


def original_catalog(data):
    """Invert only the two new list registrations. Any other edit still fails the old hash."""
    data = season.before_catalog(data)
    for new,old in [
        (b"'NAT-92001':[], 'CURATED-NATURE-008'", b"'CURATED-NATURE-008'"),
        (b"new Set(['HIS-92001','CURATED-HISTORY-021'", b"new Set(['CURATED-HISTORY-021'"),
    ]:
        assert data.count(new)==1, 'Missing or repeated weekly catalog registration'
        data=data.replace(new,old)
    return data
