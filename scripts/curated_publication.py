#!/usr/bin/env python3
"""Replay an exact, locally authorized future-calendar overlay and its inverse.

The before calendar remains an immutable input to every older publisher/audit.
This module never relaxes their original source or date checks.
"""
import argparse
import copy
import gzip
import hashlib
import json
import re
import subprocess
import importlib.util
from datetime import date, timedelta
from pathlib import Path
import weekly_publication as weekly

ROOT = Path(__file__).resolve().parents[1]
BASE = 'content/curated-2026-12-20-publication'
PLAN = BASE + '/release.json'
GAMES = ('country', 'pop', 'history', 'nature', 'nfl', 'mlb')
AUXILIARY_ASSETS = ('dist/history.js','dist/social.js','dist/nfl/catalog.js','dist/mlb/catalog.js','lib/social/catalog.js','dist/answer-catalogs.js','dist/nfl/player-search.js','dist/mlb/player-search.js')


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n').encode()


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()


def digest(value):
    return hashlib.sha256(canonical(value)).hexdigest()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def ensure_metadata():
    base=ROOT/BASE;lock=base/'publication-lock.json'
    configured=(base/'metadata-archive/manifest.json').exists()or(lock.exists()and bool(json.loads(lock.read_bytes()).get('metadataArchive')))
    if configured:
        spec=importlib.util.spec_from_file_location('curated_metadata_archive',base/'metadata_archive.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);module.hydrate(base)


def read_file(name):
    if name in(PLAN,BASE+'/revisions/before-team-spacing-release.json'):ensure_metadata()
    return json.loads((ROOT / name).read_bytes())


def calendar_path(game):
    return 'dist/content/manifest.json' if game == 'country' else f'dist/{game}/schedule.json'


def row_key(game):
    return 'releaseSchedule' if game == 'country' else 'releases'


def identity(row):
    return row.get('edition', row.get('id'))


def policy(read=read_file):
    ensure_metadata()
    if not (ROOT / PLAN).exists():
        return None
    p = read(PLAN)
    assert p['schemaVersion'] == 1, 'Unknown curated publication schema'
    assert p['authorizedOn'] == p['protectedThrough'] == '2026-12-20', 'Curated authorization changed'
    assert p['effectiveFrom'] == '2026-12-21' and p['timeZone'] == 'America/Los_Angeles', 'Curated date boundary changed'
    lock=ROOT/BASE/'publication-lock.json'
    if lock.exists():
        assert digest(p)==read(BASE+'/publication-lock.json')['releaseCanonicalSha256'], 'Frozen curated publication plan changed'
    return p


def validate_plan(p):
    """Check the entire explicit mapping, not just a forgiving future prefix."""
    assert p['ready'], 'Holiday/source admission pins are still pending'
    admissions = p['admissions']
    ids = [e['id'] for e in admissions]
    assert len(ids) == len(set(ids)), 'Duplicate curated admission'
    assert len(p['calendars']) == 6, 'All six calendars must be recorded'
    assigned = []
    for game in GAMES:
        path = calendar_path(game)
        e = p['calendars'][path]
        before, after = e['before'], e['after']
        assert digest(before) == e['beforeSha256'], 'Curated baseline changed'
        assert digest(after) == e['afterSha256'], 'Curated expected calendar changed'
        key = row_key(game)
        assert before['timeZone'] == after['timeZone'] == p['timeZone']
        exclude = {key, 'themeEditions'} if game == 'country' else {key}
        assert {k:v for k,v in before.items() if k not in exclude} == {k:v for k,v in after.items() if k not in exclude}, 'Calendar metadata changed'
        old, new = before[key], after[key]
        assert [r for r in old if r['date'] <= p['protectedThrough']] == [r for r in new if r['date'] <= p['protectedThrough']], 'Today/past calendar changed'
        dates = [r['date'] for r in new]
        assert dates == [str(date.fromisoformat(dates[0]) + timedelta(days=i)) for i in range(len(dates))], 'Curated calendar date gap/order'
        new_ids = [identity(r) for r in new]
        assert len(new_ids) == len(set(new_ids)), 'Curated calendar duplicates an edition'
        if game in ('nfl','mlb'):
            added_days=[r['day']for r in new if identity(r) in ids]
            assert len(added_days)==len(set(added_days)) and all(d>max(r.get('day',0)for r in old)for d in added_days), 'New sports day collides with an existing stable identity'
            mix=e['sportsMix'];future=[r for r in new if r['date']>=p['effectiveFrom']]
            assert set(mix['taxonomy'])=={identity(r)for r in future}, 'Sports taxonomy misses an edition'
            run=maximum=0
            for r in future:
                classification=mix['taxonomy'][identity(r)]
                assert classification['family'] and isinstance(classification['teamCentric'],bool), 'Missing sports editorial taxonomy'
                run=run+1 if classification['teamCentric']else 0
                maximum=max(maximum,run)
            assert maximum<=2 and mix['maximumAllowedTeamStreak']==2 and mix['actualMaximumTeamStreak']==maximum, 'Sports future queue bunches more than two franchise games'
            for day,ident in mix['locks'].items():assert next(identity(r)for r in future if r['date']==day)==ident, 'Sports freshness/holiday anchor moved'
        old_by_id = {identity(r):r for r in old}
        removed = set(old_by_id) - set(new_ids)
        replacements = e.get('replacements', [])
        assert removed == {x['oldId'] for x in replacements}, 'An existing edition was silently dropped'
        assert all(x.get('reason') and len(x['reason']) >= 40 for x in replacements), 'Replacement lacks an explicit reason'
        for r in new:
            ident = identity(r)
            if ident in old_by_id:
                # Position fields are date positions; sports day is a stable identity.
                assert {k:v for k,v in r.items() if k not in ('date','number','queuePosition')} == {k:v for k,v in old_by_id[ident].items() if k not in ('date','number','queuePosition')}, 'Old release identity/content route changed'
            else:
                assert r['date'] >= p['effectiveFrom'], 'A new edition occupies a protected date'
                a = next((x for x in admissions if x['id'] == ident), None)
                assert a and a['game'] == game and a['release'] == r, 'Unadmitted or altered new release'
                assigned.append(ident)
        if game == 'country':
            assert after['themeEditions'][:len(before['themeEditions'])] == before['themeEditions'], 'Old World routes changed'
            assert after['themeEditions'][len(before['themeEditions']):] == [a['manifestEntry'] for a in admissions if a['game'] == game], 'New World routes differ from admission'
            entries=after['editions']+after['themeEditions']
            assert len({e['id']for e in entries})==len(entries) and len({e['index']for e in entries})==len(entries), 'World manifest identity/index collision'
    assert sorted(assigned) == sorted(ids), 'An admission is missing or scheduled more than once'
    reserved = {(x['game'], x['date']):x['id'] for x in p['holidaySlots']}
    assert set(reserved) == {(g,d) for g in ('history','pop') for d in ('2026-12-25','2027-01-01')}, 'Holiday reservation changed'
    for (game, day), ident in reserved.items():
        rows = p['calendars'][calendar_path(game)]['after'][row_key(game)]
        assert next(identity(r) for r in rows if r['date'] == day) == ident, 'Holiday slot is not its admitted edition'


def transform(path, current, read=read_file, inverse=False, partial=True):
    p = policy(read)
    if not p or path not in p['calendars']:
        return copy.deepcopy(current)
    validate_plan(p)
    e = p['calendars'][path]
    before, after = e['before'], e['after']
    game = next(g for g in GAMES if calendar_path(g) == path)
    # Older builders can present a smaller, originally guarded calendar. Their
    # existing validators still run, and only their completed baseline is overlaid.
    if partial and len(current[row_key(game)]) < len(before[row_key(game)]):
        return copy.deepcopy(current)
    assert current == before or current == after, 'Calendar differs from exact authorized before/after: ' + path
    return copy.deepcopy(before if inverse else after)


def apply(path, current, read=read_file):
    return transform(path, current, read, inverse=False)


def historical(path, current, read=read_file):
    return transform(path, current, read, inverse=True)


def for_legacy_audit(path, current, read=read_file):
    """Unwrap new IDs strictly; let old validators inspect their own inputs.

    A legacy builder can replay its original, pre-permutation calendar, including
    one with the same row count as our baseline. This is not a current-publication
    admission: check() independently requires the exact current after calendar.
    """
    current=weekly.football.transform(path,current,undo=True)
    p=policy(read)
    if not p or path not in p['calendars']:return copy.deepcopy(current)
    key='releaseSchedule' if path=='dist/content/manifest.json' else 'releases'
    admitted={e['id']for e in p['admissions']}
    if not any(identity(r)in admitted for r in current[key]):return copy.deepcopy(current)
    validate_plan(p)
    # Ongoing legacy audits may inspect a later consecutive append. Unwrap only
    # the entire exact authorized prefix; the strict current publication check
    # still requires the exact after-calendar, with no unadmitted extra releases.
    e=p['calendars'][path];before,after=e['before'],e['after'];rows=current[key];n=len(after[key])
    extending={key,'themeEditions'}if key=='releaseSchedule'else{key}
    assert {k:v for k,v in current.items()if k not in extending}=={k:v for k,v in after.items()if k not in extending}, 'Established calendar metadata changed: '+path
    identifiers=[identity(r)for r in rows]
    assert all(identifiers)and len(identifiers)==len(set(identifiers)), 'Calendar lineup changed: duplicate/missing edition IDs: '+path
    if key=='releaseSchedule':assert all(ident in {r['id']for r in current['editions']+current['themeEditions']}for ident in identifiers), 'Future World edition is absent from manifest'
    for i,row in enumerate(rows[1:],1):assert row['date']==str(date.fromisoformat(rows[0]['date'])+timedelta(days=i)), 'Established calendar prefix changed; lineup changed; calendar append is not consecutive: '+path
    assert [r for r in rows if r['date']<=p['protectedThrough']]==[r for r in before[key]if r['date']<=p['protectedThrough']], 'Established calendar prefix changed: lineup changed on protected dates'
    if key=='releaseSchedule':
        route_ids={r['id']for r in current['editions']+current['themeEditions']}
        assert all(ident in route_ids for ident in identifiers), 'Future World edition is absent from manifest'
        assert current['themeEditions'][:len(after['themeEditions'])]==after['themeEditions'], 'Established calendar prefix changed: World routes'
    assert rows[:n]==after[key], 'Established calendar prefix changed beyond exact curated before/after: '+path
    result=copy.deepcopy(before);tail=copy.deepcopy(rows[n:])
    for i,row in enumerate(tail,1):
        row['date']=str(date.fromisoformat(before[key][-1]['date'])+timedelta(days=i))
        for field in ['number','queuePosition']:
            if field in row:row[field]=len(before[key])+i
    result[key]+=tail
    if key=='releaseSchedule':result['themeEditions']+=copy.deepcopy(current['themeEditions'][len(after['themeEditions']):])
    return result


def publication_outputs(game=None, read=read_file):
    p = policy(read)
    if not p:
        return {}
    validate_plan(p)
    result = {}
    for e in p['admissions']:
        if game is not None and e['game'] != game:
            continue
        source = ROOT / e['payload']['source']
        body = source.read_bytes()
        assert sha(body) == e['payload']['sha256'], 'Admitted public payload changed: ' + str(source)
        result[e['payload']['public']] = body
    result.update(weekly.outputs(game))
    return result


def ui_files():
    names=['game.js','formats.js','text.js','scoring.js','game.css','arcade.css','games.js','daily-selection.js','country-helpers.js']
    return {f'dist/{n}':sha((ROOT/'dist'/n).read_bytes())for n in names if (ROOT/'dist'/n).exists()}


def ui_hash():
    pairs=[[Path(n).name,h]for n,h in ui_files().items()]
    return sha(json.dumps(pairs,ensure_ascii=False,separators=(',',':')).encode())


def browser_result(result, admission, expected_hash, current_ui, submission_hash=None):
    assert result.get('gameDate',result.get('date'))==admission['release']['date'], 'Browser report used another date'
    assert result['candidateHash']==expected_hash and result['runtimeHash']==expected_hash, 'Browser payload/runtime differs from exact hydrated public file'
    assert result['uiHash']==current_ui, 'Browser row UI differs'
    if submission_hash is not None:assert result.get('submissionHash')==submission_hash, 'Actual browser submission fingerprint differs from backend'
    assert result['mode']in ('correct','mixed')
    correct=result['mode']=='correct'
    assert result.get('score')==(15 if correct else 9) and result.get('roundPoints')==([2,2,2,4,5]if correct else[1,1,1,3,3]), 'Browser scoring path is incomplete or differs'
    assert result.get('reviewedRounds')==5 and result.get('reloaded') and result.get('shared'), 'Browser review/reload/share paths incomplete'
    return result['mode'],'phone'if result['viewport']['width']<600 else'desktop'


def bind_browser(files):
    """Bind real dated-public execution reports, never private catalog runs."""
    p=policy();check(p,public=True)
    node="const f=require('./content/curated-2026-12-20-publication/fixtures.cjs'),b=require('./lib/social/catalog');console.log(JSON.stringify(f.entries().map(e=>({key:e.key,candidateHash:f.digest(e.payload),submissionHash:b.fingerprint(e.payload,e.game)}))));"
    hashes={x['key']:x for x in json.loads(subprocess.check_output(['node','-e',node],cwd=ROOT))}
    expected={e['key']:e for e in p['admissions']};coverage={key:set()for key in expected};receipts=[];execution_parents=[]
    current_ui=ui_hash()
    for name in files:
        path=Path(name);path=path if path.is_absolute()else ROOT/path
        doc=json.loads(path.read_bytes())
        assert doc.get('catalogMode')=='dated-public', 'Browser report is not a dated public-catalog run'
        assert doc.get('harnessHash')==sha((ROOT/BASE/'browser.cjs').read_bytes()), 'Current browser report harness differs from executed source'
        assert not doc.get('failures') and doc['uiHash']==current_ui, 'Public browser failures or stale UI'
        assert set(doc.get('assetHashes',{}))==set(AUXILIARY_ASSETS), 'Missing actual auxiliary runtime pins'
        for asset,h in doc['assetHashes'].items():assert sha((ROOT/asset).read_bytes())==h, 'Auxiliary runtime changed after browser report'
        if doc.get('resumedFrom'):
            resume=doc['resumedFrom'];parent=ROOT/resume['file'];parent_body=parent.read_bytes()
            assert sha(parent_body)==resume['sha256'], 'Resumed execution report changed'
            parent_doc=json.loads(parent_body)
            assert parent_doc.get('catalogMode')=='dated-public' and parent_doc['uiHash']==current_ui, 'Resumed execution used another catalog/UI'
            assert parent_doc['assetHashes']==doc['assetHashes'] and parent_doc['harnessHash']==resume['harnessHash'], 'Resumed execution runtime/harness pins differ'
            prior_rows={digest(r)for r in parent_doc['results']}
            actual_reused=[r for r in doc['results']if digest(r)in prior_rows]
            assert len(actual_reused)==doc['reusedExactPasses'], 'Resumed execution count/row provenance differs'
            for r in actual_reused:browser_result(r,expected[r['key']],hashes[r['key']]['candidateHash'],current_ui,hashes[r['key']]['submissionHash'])
            parent_saved=ROOT/BASE/'browser-reports'/(resume['sha256']+'.json');parent_saved.parent.mkdir(parents=True,exist_ok=True)
            if parent_saved.exists():assert parent_saved.read_bytes()==parent_body, 'Immutable resumed execution differs'
            else:parent_saved.write_bytes(parent_body)
            execution_parents.append({'file':str(parent_saved.relative_to(ROOT)),'origin':resume['file'],'sha256':resume['sha256'],'reusedExactPasses':len(actual_reused),'harnessHash':resume['harnessHash'],'scope':'Partial dated-public report, interrupted for user-authorized schedule change; only exact-date/runtime/UI/auxiliary successful rows reused. Historical interruption failures are not final failures.'})
        body=path.read_bytes();h=sha(body);saved=ROOT/BASE/'browser-reports'/(h+'.json');saved.parent.mkdir(parents=True,exist_ok=True)
        if saved.exists():assert saved.read_bytes()==body, 'Existing immutable browser report differs'
        else:saved.write_bytes(body)
        receipts.append({'file':str(saved.relative_to(ROOT)),'origin':str(path.relative_to(ROOT)),'sha256':h,'results':len(doc['results'])})
        for result in doc['results']:
            key=result['key'];e=expected.get(key)
            assert e, 'Browser report includes an unselected edition'
            signature=browser_result(result,e,hashes[key]['candidateHash'],current_ui,hashes[key]['submissionHash'])
            assert signature not in coverage[key], 'Duplicate public browser flow'
            coverage[key].add(signature)
    wanted={('correct','phone'),('correct','desktop'),('mixed','phone'),('mixed','desktop')}
    assert all(v==wanted for v in coverage.values()), 'Missing actual public browser paths'
    result={'status':'Actual dated-public catalog phone/desktop correct/mixed receipts hash-bound; not source truth or measured enjoyment.','catalogMode':'dated-public','games':len(expected),'flows':sum(len(x)for x in coverage.values()),'uiHash':current_ui,'uiFiles':ui_files(),'auxiliaryAssets':{a:sha((ROOT/a).read_bytes())for a in AUXILIARY_ASSETS},'loaders':{e['public']:e['sha256']for e in p['loaderOutputs']},'reports':receipts,'executionParents':execution_parents,'executionTools':{BASE+'/'+f:sha((ROOT/BASE/f).read_bytes())for f in ['browser.cjs','browser-common.cjs','fixtures.cjs','server.cjs']},'payloads':{e['payload']['public']:e['payload']['sha256']for e in p['admissions']},'releaseCanonicalSha256':digest(p)}
    output=ROOT/BASE/'browser-verification.json';output.write_bytes(encoded(result))
    lock=read_file(BASE+'/publication-lock.json');lock['browserVerificationSha256']=sha(output.read_bytes());(ROOT/BASE/'publication-lock.json').write_bytes(encoded(lock))
    return result


def verify_browser(p):
    file=ROOT/BASE/'browser-verification.json'
    assert file.exists(), 'Actual dated-public browser receipts have not been bound'
    lock=read_file(BASE+'/publication-lock.json');assert sha(file.read_bytes())==lock.get('browserVerificationSha256'), 'Browser verification differs from frozen admission'
    verified=json.loads(file.read_bytes())
    assert verified['releaseCanonicalSha256']==digest(p), 'Browser verification is for another release mapping'
    assert verified['uiFiles']==ui_files() and verified['uiHash']==ui_hash(), 'Shared UI changed after actual public browser tests'
    assert set(verified['auxiliaryAssets'])==set(AUXILIARY_ASSETS), 'Auxiliary runtime freeze is incomplete'
    for asset,h in verified['auxiliaryAssets'].items():
        data=(ROOT/asset).read_bytes()
        if asset=='dist/answer-catalogs.js' and sha(data)!=h:
            data=weekly.original_catalog(data)
        if asset=="dist/nfl/player-search.js" and sha(data)!=h:
            data=weekly.season.before_players(data)
        assert sha(data)==h, 'Auxiliary runtime changed after browser tests'
    assert verified['payloads']=={e['payload']['public']:e['payload']['sha256']for e in p['admissions']}, 'Browser admission omitted or changed a selected payload'
    assert verified['loaders']=={e['public']:e['sha256']for e in p['loaderOutputs']}, 'Browser admission omitted or changed a catalog loader'
    for name,h in verified['loaders'].items():assert sha((ROOT/name).read_bytes())==h, 'Catalog loader changed after browser tests'
    for name,h in verified['payloads'].items():assert sha((ROOT/name).read_bytes())==h, 'Public payload changed after browser tests'
    for name,h in verified.get('executionTools',{}).items():
        current=(ROOT/name).read_bytes()
        if sha(current)==h:continue
        overlay=read_file(BASE+'/publication-lock.json').get('metadataArchive',{}).get('fixtureReaderOverlay',{})
        assert name==BASE+'/fixtures.cjs'and overlay.get('file')=='fixtures.cjs'and overlay.get('original')=='metadata-archive/fixtures-before-transport.cjs', 'Browser fixture/harness/server changed after execution binding'
        original=(ROOT/BASE/overlay['original']).read_bytes();find='function entries(){const p=read(';replacement="function entries(){require('./metadata-reader.cjs').ensure();const p=read("
        assert sha(original)==h==overlay['originalSha256']and overlay['find']==find and overlay['replace']==replacement, 'Historical browser fixture source changed'
        text=original.decode('utf-8','strict');assert text.count(find)==1 and text.replace(find,replacement).encode()==current and sha(current)==overlay['currentSha256'], 'Fixture changed beyond exact metadata hydration adapter'
    for e in verified['reports']+verified.get('executionParents',[]):assert sha((ROOT/e['file']).read_bytes())==e['sha256'], 'Browser execution report changed'
    assert verified['games']==len(p['admissions']) and verified['flows']==4*len(p['admissions'])


def check(p=None, public=True, require_browser=False):
    p = p or policy()
    assert p, 'Curated publication has not been prepared'
    validate_plan(p)
    assert not p.get('pending'), 'Unresolved source/holiday admission remains'
    spec=importlib.util.spec_from_file_location('curated_library_archive',ROOT/BASE/'library_archive.py');archive=importlib.util.module_from_spec(spec);spec.loader.exec_module(archive)
    archive.hydrate(ROOT/BASE)
    for file, expected in p['protectedPublicFiles'].items():
        assert sha((ROOT / file).read_bytes()) == expected, 'Existing public payload/picker changed: ' + file
    manifest = read_file(BASE + '/library/manifest.json')
    spec=importlib.util.spec_from_file_location('curated_sports_mix',ROOT/BASE/'sports_mix.py');sports_mix=importlib.util.module_from_spec(spec);spec.loader.exec_module(sports_mix)
    admissions={e['id']:e for e in p['admissions']}
    for game in ['nfl','mlb']:
        entry=p['calendars'][calendar_path(game)]
        for row in entry['after']['releases']:
            if row['date']<p['effectiveFrom']:continue
            a=admissions.get(row['id']);body=read_file(a['payload']['source']if a else f'dist/{game}/'+row['file'])
            expected=sports_mix.classify(game,row.get('themeLabel')or body.get('theme',''),body.get('theme',''))
            assert entry['sportsMix']['taxonomy'][row['id']]==expected, 'Sports taxonomy differs from actual display/payload theme'
    lock=ROOT/BASE/'publication-lock.json'
    if lock.exists():
        assert sha((ROOT/BASE/'library/manifest.json').read_bytes())==json.loads(lock.read_bytes())['boundedLibraryManifestSha256'], 'Registered evidence/usage manifest changed after admission'
    checked_artifacts=set()
    for e in p['admissions']:
        expected_public=('dist/content/'+e['manifestEntry']['file']) if e['game']=='country' else ('dist/'+e['game']+'/'+e['release']['file'])
        assert expected_public==e['payload']['public'], 'Public date route differs from admitted payload'
        assert e['payload']['source'].startswith(BASE+'/published/'), 'Payload source escapes bounded publication package'
        payload = read_file(e['payload']['source'])
        prepared_bytes=(ROOT/e['preparedFile']).read_bytes()
        assert sha(prepared_bytes)==e['preparedRawSha256'], 'Exact reviewed runtime snapshot changed'
        prepared=json.loads(gzip.decompress(prepared_bytes) if e['preparedFile'].endswith('.gz') else prepared_bytes)
        expected=copy.deepcopy(prepared)
        expected.pop('reviewStatus',None)
        expected.pop('playerCatalog',None)
        assert sha((ROOT / e['payload']['source']).read_bytes()) == e['payload']['sha256']
        assert payload['id'] == e['id'] and len(payload['questions']) == 5
        effective = [payload['questions'][0],payload['questions'][1],payload['countryGames']['oddOneOut'],payload['questions'][4],payload['questions'][3]] if e['game'] == 'country' else payload['questions']
        assert [q['type'] for q in effective] == ['choice','choice','odd-one-out','ranking','free' if e['game']=='country' else 'country-board']
        board = effective[4]
        assert 5 <= len(board['rows']) <= 13 and len(board['rows']) == board['boardLimit'], 'Invalid closed board size'
        assert e['boardReview']['size'] == len(board['rows']) and e['boardReview']['basis'], 'Board exception lacks review'
        if e['game']!='country':
            assert len(payload.get('guessNames', [])) > len(board['rows']), 'Missing exact broad picker hydration'
        expected_effective=[expected['questions'][0],expected['questions'][1],expected['countryGames']['oddOneOut'],expected['questions'][4],expected['questions'][3]] if e['game']=='country' else expected['questions']
        for i,(q, eq, link) in enumerate(zip(effective,expected_effective,e['rounds']), 1):
            assert digest(q) == link['publicRoundSha256'], 'Public round changed'
            dataset_id, version = link['datasetId'], link['version']
            assert version in manifest['datasets'].get(dataset_id, []), 'Unregistered evidence version'
            body = json.loads(gzip.decompress((ROOT / BASE / 'library/snapshots' / (version + '.json.gz')).read_bytes()))
            assert digest(body) == version and body['id'] == dataset_id, 'Evidence snapshot changed'
            assert q.get('sourceKeys') == [dataset_id] and q.get('sourceVersions') == {dataset_id:version}, 'Round evidence links changed'
            eq['sourceKeys']=[dataset_id]
            eq['sourceVersions']={dataset_id:version}
            assert body['records'][0]['questionClaims'] == link['claims'], 'Claim envelope differs'
            claims={k:copy.deepcopy(q[k]) for k in ['answer','rows','oddOut','detail','tidbit','comparisonResult','boardContext','questionNote','year'] if k in q}
            assert claims == link['claims'], 'Displayed facts/scope differ from registered claims'
            assert q.get('tidbit') and q.get('source'), 'Missing teaching/source copy'
            usage_version=manifest['questions'].get(link['usageKey'])
            assert usage_version, 'Missing registered question usage'
            usage=json.loads(gzip.decompress((ROOT/BASE/'library/snapshots'/(usage_version+'.json.gz')).read_bytes()))
            assert digest(usage)==usage_version, 'Question usage snapshot changed'
            assert usage['payload']=={'question':q} and usage['evidence']=={dataset_id:version}, 'Stale question/source usage registration'
            assert usage.get('review',{}).get('basis') and usage['review']['contentHash']==digest({'question':q}) and usage['review']['evidenceHash']==digest({dataset_id:version}), 'Missing exact root source/editorial admission review'
            for artifact in body['provenance'].get('sourceArtifacts',[])+body['provenance'].get('reviewArtifacts',[]):
                name=artifact.get('included')
                if name and name not in checked_artifacts:
                    assert sha((ROOT/name).read_bytes())==artifact['sha256'], 'Claim proof artifact changed'
                    checked_artifacts.add(name)
        assert expected==payload, 'Publication changed the exact reviewed catalog, aliases, question or display scope'
        if e.get('recognitionException'):
            assert len(e['recognitionException']['reason']) >= 40 and len(e['recognitionException']['familiarAnswers']) >= 5, 'Older franchise game lacks recognition review'
        if re.search(r'2006\D+2016',payload.get('theme','')):
            assert e.get('recognitionException'), 'Historical franchise edition lacks an explicit recognition exception'
        if public:
            assert (ROOT / e['payload']['public']).read_bytes() == (ROOT / e['payload']['source']).read_bytes(), 'Published curated payload differs'
    artifacts = read_file(BASE + '/artifacts.json')
    for e in artifacts['artifacts']:
        if e.get('included'):
            assert sha((ROOT / e['included']).read_bytes()) == e['sha256'], 'Packaged proof artifact changed'
    weekly.check(public)
    if public:
        for path, e in p['calendars'].items():
            assert read_file(path) == weekly.extend(path,e['after']), 'Authorized curated calendar not applied: ' + path
        for e in p.get('loaderOutputs', []):
            assert sha((ROOT/e['public']).read_bytes()) == e['sha256'], 'Admitted loader changed'
        if require_browser:verify_browser(p)
        subprocess.run(['node',str(ROOT/BASE/'routes.cjs')],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
    return {'games':len(p['admissions']),'rounds':len(p['admissions'])*5,'protectedFiles':len(p['protectedPublicFiles'])}


def outputs():
    p = policy()
    check(p, public=False)
    out = publication_outputs()
    for e in p.get('loaderOutputs', []):
        body=(ROOT/e['source']).read_bytes()
        assert sha(body)==e['sha256'], 'Loader source changed'
        out[e['public']]=body
    out.update({path:encoded(weekly.extend(path,e['after'])) for path,e in p['calendars'].items()})
    world=weekly.extend('dist/content/manifest.json',p['calendars']['dist/content/manifest.json']['after'])
    out['content/release-queue.json']=encoded({'schemaVersion':1,'editions':[r['edition']for r in world.get('releaseHistory',[])+world['releaseSchedule']]})
    status=read_file('content/review-status.json')
    for e in p['admissions']:
        if e['game']=='country':
            status['games'][e['id']]=dict(approved=True,approvalBasis='explicit-release-request',approvedAt='2026-12-20',automatedValidation=True,sourceRegistry=BASE+'/library/manifest.json')
    weekly.season.approvals(status)
    out['content/review-status.json']=encoded(status)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepare', action='store_true', help='Prepare bounded registry and provisional/ready calendar package')
    parser.add_argument('--write', action='store_true', help='Apply ready package locally; no network/deployment')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--check-local', action='store_true', help='Verify local source/calendar admission before root public browser binding')
    parser.add_argument('--bind-browser', nargs='+', metavar='REPORT', help='Bind completed actual dated-public reports, after root browser execution')
    args = parser.parse_args()
    if args.bind_browser:
        result=bind_browser(args.bind_browser)
        print(json.dumps({'games':result['games'],'actualPublicBrowserFlows':result['flows']}))
    elif args.prepare:
        import runpy
        runpy.run_path(str(ROOT / BASE / 'prepare.py'), run_name='__main__')
    elif args.write:
        pending = outputs()  # Validate the entire plan before the first mutation.
        for name, body in pending.items():
            path = ROOT / name
            path.parent.mkdir(parents=True, exist_ok=True)
            if not path.exists() or path.read_bytes() != body:
                path.write_bytes(body)
        print(json.dumps(check()))
    else:
        print(json.dumps(check(require_browser=args.check)))


if __name__ == '__main__':
    main()
