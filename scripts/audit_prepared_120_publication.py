#!/usr/bin/env python3
"""Read-only integrity gate for the reviewed 80-of-120 future-content release.

Default CI protects this release while allowing later UI work and dated additions.
Use --release-lock for the one-time exact release inventory and frozen UI check.
No sibling checkout is required.
"""
import argparse
import copy
import gzip
import hashlib
import json
import re
import sys
import unicodedata
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
BASE = 'content/prepared-120-publication'
COUNTS = {'country': 14, 'pop': 11, 'nfl': 26, 'mlb': 29}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode()


def normalize(value):
    text = unicodedata.normalize('NFKD', value.lower())
    text = re.sub(r'[\u0300-\u036f]', '', text).replace('’', '').replace("'", '')
    return re.sub(r'^(the |most )', '', re.sub('[^a-z0-9]+', ' ', text).strip())


class Store:
    """Read real files; overrides permit isolated negative tests without writes."""
    def __init__(self, root=ROOT, overrides=None):
        self.root = Path(root).resolve()
        self.overrides = overrides or {}

    def relative(self, name):
        path = (self.root / name).resolve()
        require(path.is_relative_to(self.root), 'Path escapes release checkout: ' + str(name))
        return str(path.relative_to(self.root))

    def bytes(self, name):
        key = self.relative(name)
        return self.overrides[key] if key in self.overrides else (self.root / key).read_bytes()

    def read(self, name):
        return json.loads(self.bytes(name))

    def exists(self, name):
        key = self.relative(name)
        return key in self.overrides or (self.root / key).exists()


def validate_calendar_tail(s, path, old, current):
    """Later publishing remains allowed, but cannot insert dates or reuse IDs."""
    key = 'releaseSchedule' if path.endswith('manifest.json') else 'releases'
    prefix, releases = old[key], current[key]
    require(len(releases) >= len(prefix), 'Calendar lost established releases: ' + path)
    ids = [r.get('edition', r.get('id')) for r in releases]
    require(all(ids) and len(ids) == len(set(ids)), 'Calendar has duplicate/missing edition IDs: ' + path)
    for i, release in enumerate(releases[len(prefix):], 1):
        day = str(date.fromisoformat(prefix[-1]['date']) + timedelta(days=i))
        require(release['date'] == day, 'Calendar append is not consecutive: ' + path)
        ident = release.get('edition', release.get('id'))
        if key == 'releaseSchedule':
            entry = next((e for e in current['editions'] + current['themeEditions'] if e['id'] == ident), None)
            require(entry is not None, 'Future World edition is absent from manifest: ' + ident)
            payload_path = 'dist/content/' + entry['file']
        else:
            payload_path = s.relative(str(Path(path).parent / release['file']))
        require(s.exists(payload_path) and s.read(payload_path)['id'] == ident,
                'Later calendar payload missing or assigned to another edition: ' + ident)


def validate_protected(s, release_lock=False):
    baseline = s.read(BASE + '/protected-baseline.json')
    require(len(baseline['payloads']) == 116, 'Protected baseline must contain 116 old payloads')
    for group in (('payloads', 'applicationAssets') if release_lock else ('payloads',)):
        for path, expected in baseline[group].items():
            require(sha(s.bytes(path)) == expected, 'Protected ' + group + ' changed: ' + path)
    for path, old in baseline['calendars'].items():
        current = s.read(path)
        from daily_calendar_revision import historical
        current = historical(path, current, s.read)
        from sports_calendar_revision import calendar_for_original_audit
        current = calendar_for_original_audit(s, path, current, release_lock)
        from nature_board_corrections import calendar_for_original_audit as nature_calendar_for_original_audit
        current = nature_calendar_for_original_audit(s, path, current, release_lock)
        if path.endswith('manifest.json'):
            extending = ('releaseSchedule', 'themeEditions')
        elif release_lock and ('/history/' in path or '/nature/' in path):
            require(current == old, 'Release-lock new-domain calendar changed: ' + path)
            continue
        else:
            extending = ('releases',)
        for key, value in old.items():
            if key in extending:
                require(current[key][:len(value)] == value, 'Established calendar prefix changed: ' + path + ':' + key)
            else:
                require(current.get(key) == value, 'Established calendar metadata changed: ' + path + ':' + key)
        require(set(current) == set(old), 'Unexpected calendar metadata: ' + path)
        validate_calendar_tail(s, path, old, current)
    return baseline


def validate_archive(s):
    receipt = s.read(BASE + '/source-review-carryforward.json')
    archive_bytes = s.bytes(BASE + '/original-payloads.json.gz')
    require(sha(archive_bytes) == receipt['originalArchiveSHA256'], 'Original archive checksum differs')
    originals = json.loads(gzip.decompress(archive_bytes))
    require(len(originals) == 120, 'Original archive must contain 120 editions')
    require(Counter(key.split('/')[0] for key in originals) == Counter(dict.fromkeys(COUNTS, 30)), 'Archive needs 30 per game')
    signoff = s.read(BASE + '/review-signoff.json')
    require(signoff['games'] == 120 and signoff['rounds'] == 600, 'Original review scope differs')
    require(receipt['changedOriginalInputs'] == [] and receipt['originalQuestionPayloads'] == 120, 'Original source review was invalidated')
    result = {}
    for key, raw in originals.items():
        expected = signoff['files'].get('content/extra-30/games/' + key)
        require(expected and sha(raw.encode()) == expected, 'Archive does not match old signoff: ' + key)
        result[key] = json.loads(raw)
    return result


def apply_pop_repairs(s, original, current):
    """Reconstruct only documented catalog/copy/swap repairs, preserving facts."""
    expected = copy.deepcopy(original)
    ident = original['id']
    receipts = s.read(BASE + '/pop-targeted-repairs.json')['repairs']
    for r in receipts:
        if r.get('id', r.get('edition')) != ident:
            continue
        kind = r.get('kind')
        if kind == 'related-catalog-repair':
            old_names = expected['guessNames']
            require(set(r['removedCandidates']).issubset(old_names), 'Catalog removal not in original: ' + ident)
            expected['guessNames'] = [n for n in old_names if n not in r['removedCandidates']] + r['addedCandidates']
            proof = r['proof']
            require(set(r['addedCandidates']).issubset({x['name'] for x in proof['namesAndExcerpts']}), 'Catalog additions lack saved evidence: ' + ident)
            require(r['boardRowsUnchanged'] and r['allQuestionEnvelopesUnchanged'], 'Unexpected catalog repair scope: ' + ident)
        elif kind == 'visible-board-film-period':
            require(r['changedFields'] == ['questions[4].questionNote'], 'Unapproved film-period repair: ' + ident)
            require(expected['questions'][4].get('questionNote') == r['before'], 'Film period before-value differs: ' + ident)
            expected['questions'][4]['questionNote'] = r['after']
        elif kind == 'meaningful-board-scope-copy':
            require(ident == 'POP-052' and set(r['changedFields']) == {'questions[4].answer', 'questions[4].boardTitle', 'questions[4].detail'}, 'Unapproved board scope repair: ' + ident)
            require(len(r['proof']['nonRemixTrackNames']) == len(expected['questions'][4]['rows']) == 8, 'Gaga natural closed-set scope differs')
            for field in ('answer', 'boardTitle', 'detail'):
                expected['questions'][4][field] = current['questions'][4][field]
        elif kind == 'theme-scope-and-opening-order':
            require(r['questionMappingNewToOld'] == [1, 0, 2, 3, 4], 'Only whole opening-question swap is approved: ' + ident)
            require(expected['theme'] == r['themeBefore'], 'Theme repair before-value differs: ' + ident)
            expected['theme'] = r['themeAfter']
            expected['questions'] = [expected['questions'][i] for i in r['questionMappingNewToOld']]
        elif ident == 'POP-044' and kind is None:
            require('Alexis Claire Rose' in expected['guessNames'], 'Duplicate identity missing')
            expected['guessNames'].remove('Alexis Claire Rose')
            expected['aliases']['alexis claire rose'] = 'alexis rose'
        else:
            raise AssertionError('Unknown Pop repair kind: ' + str(kind))
    for r in s.read(BASE + '/runtime-compatibility-repairs.json'):
        if r['edition'] != ident:
            continue
        if r.get('kind') == 'alias-key-normalization':
            require(r['field'] == 'aliases' and r['after'] == normalize(r['before']), 'Alias-key edit changes identity: ' + ident)
            aliases = expected['aliases']
            target = aliases.pop(r['before'])
            require(r['after'] not in aliases or aliases[r['after']] == target, 'Alias-key collision: ' + ident)
            aliases[r['after']] = target
        else:
            require(r['field'].startswith('aliases.'), 'Only alias targets may be canonicalized')
            key = r['field'][len('aliases.'):]
            require(expected['aliases'][key] == r['before'], 'Alias target before-value differs: ' + ident)
            require(normalize(r['before']) == r['after'], 'Alias target changes identity: ' + ident)
            expected['aliases'][key] = r['after']
    # Ordering candidate names is not a factual edit; additions/deletions are fully constrained above.
    require(Counter(expected['guessNames']) == Counter(current['guessNames']), 'Undocumented picker identity changes: ' + ident)
    expected['guessNames'] = current['guessNames']
    return expected


def validate_sources(s, originals):
    world = s.read(BASE + '/world-current-review.json')
    world_entries = {r['edition']: r for r in world['entries']}
    pop_entries = {r['id']: r for r in s.read(BASE + '/pop-current-review.json')['games']}
    sports_entries = {r['id']: r for r in s.read(BASE + '/sports-current-review.json')['editions']}
    scopes = {r['edition']: r for r in world['metadataTransforms']}
    sports = {r['id']: r for r in s.read(BASE + '/sports-current-review.json')['metadataTransforms']}
    expected_keys = set(originals)
    actual_keys = {str(p.relative_to(s.root / BASE / 'games')) for p in (s.root / BASE / 'games').glob('*/*.json')}
    require(actual_keys == expected_keys, 'Prepared game files differ from original archive inventory')
    result = {}
    for key, original in originals.items():
        game = key.split('/')[0]
        current = s.read(BASE + '/games/' + key)
        ident = original['id']
        expected = copy.deepcopy(original)
        if game == 'country' and ident in scopes:
            r = scopes[ident]
            require(r['field'] == 'questions[3].sourceScope', 'Unknown World metadata transform')
            scope = original['questions'][3]['questionNote'].split(' · ')[0]
            require(r['value'] == scope and scope in {'world', 'Africa', 'Americas', 'Mediterranean', 'Northern Europe', 'South America'}, 'World scope differs from reviewed cohort: ' + ident)
            expected['questions'][3]['sourceScope'] = scope
        elif game == 'pop':
            expected = apply_pop_repairs(s, original, current)
        elif game in ('nfl', 'mlb') and ident in sports:
            r = sports[ident]
            require(original['theme'] == r['oldTheme'], 'Sports theme original differs: ' + ident)
            expected['theme'] = r['newTheme']
        require(current == expected, 'Unrecorded source/fact changes: ' + key)
        current_hash = sha(s.bytes(BASE + '/games/' + key))
        if game == 'country':
            require(world_entries[ident]['originalSHA256'] == sha(encoded(original)), 'World original review receipt differs: ' + ident)
            require(world_entries[ident]['reviewedSHA256'] == current_hash, 'World current review receipt differs: ' + ident)
        elif game == 'pop':
            require(pop_entries[ident]['payloadSha256'] == current_hash, 'Pop current review receipt differs: ' + ident)
        else:
            require(sports_entries[ident]['sha256'] == current_hash, 'Sports current review receipt differs: ' + ident)
        result[ident] = (game, current, BASE + '/games/' + key)
    return result


def selections(s):
    world = s.read(BASE + '/world-current-review.json')
    pop = s.read(BASE + '/pop-current-review.json')
    sports = s.read(BASE + '/sports-current-review.json')
    chosen = {'country': world['eligibleOrder'], 'pop': pop['preferredOrder']}
    for game in ('nfl', 'mlb'):
        chosen[game] = sports['releaseOrders'][game]
    for game, ids in chosen.items():
        require(len(ids) == len(set(ids)) == COUNTS[game], 'Selected count/order differs: ' + game)
    require({r['edition'] for r in world['entries'] if r['decision'] == 'pass'} == set(chosen['country']), 'World held/pass selection differs')
    require({r['id'] for r in pop['games'] if r['status'] == 'pass'} == set(chosen['pop']), 'Pop held/pass selection differs')
    for game in ('nfl', 'mlb'):
        require({r['id'] for r in sports['editions'] if r['game'] == game and r['status'] == 'pass'} == set(chosen[game]), 'Sports held/pass selection differs: ' + game)
    return chosen


def validate_publication(s, baseline, sources, release_lock=False):
    chosen = selections(s)
    wp = s.read(BASE + '/world-pop-release-plan.json')['entries']
    require(Counter(r['game'] for r in wp) == Counter({'country': 14, 'pop': 11}), 'Unexpected World/Pop release records')
    sports = s.read(BASE + '/sports-release-plan.json')['sports']
    records = {}
    for game in COUNTS:
        entries = [r for r in wp if r['game'] == game] if game in ('country', 'pop') else sports[game]['extensions']
        ids = [r.get('edition', r.get('id')) for r in entries]
        require(ids == chosen[game], 'Release plan selection/order differs: ' + game)
        records[game] = entries
        path = 'dist/content/manifest.json' if game == 'country' else f'dist/{game}/schedule.json'
        old = baseline['calendars'][path]
        current = s.read(path)
        from daily_calendar_revision import historical
        current = historical(path, current, s.read)
        from sports_calendar_revision import calendar_for_original_audit
        current = calendar_for_original_audit(s, path, current, release_lock)
        from nature_board_corrections import calendar_for_original_audit as nature_calendar_for_original_audit
        current = nature_calendar_for_original_audit(s, path, current, release_lock)
        releases_key = 'releaseSchedule' if game == 'country' else 'releases'
        prefix = old[releases_key]
        appended = current[releases_key][len(prefix):]
        require(len(appended) >= COUNTS[game], 'Calendar lost a planned release: ' + game)
        if release_lock:
            require(len(appended) == COUNTS[game], 'Release-lock calendar contains additional releases: ' + game)
        validate_calendar_tail(s, path, old, current)
        for i, (r, actual) in enumerate(zip(entries, appended), 1):
            ident = r.get('edition', r.get('id'))
            require(sources[ident][0] == game, 'Cross-game payload assignment')
            source = sources[ident][1]
            require(r['source'] == sources[ident][2], 'Release source path differs: ' + ident)
            require(sha(s.bytes(r['source'])) == r.get('sourceSHA256', r.get('sourceSha256')), 'Release source checksum differs: ' + ident)
            day = str(date.fromisoformat(prefix[-1]['date']) + timedelta(days=i))
            require(r['date'] == actual['date'] == day, 'New release date is not consecutive: ' + ident)
            require(actual.get('edition', actual.get('id')) == ident, 'Calendar assigns another edition: ' + ident)
            if game == 'country':
                require(actual == {'date': day, 'edition': ident}, 'Unexpected World release data: ' + ident)
                theme = next((e for e in current['themeEditions'] if e['id'] == ident), None)
                require(theme and r['publicFile'] == 'dist/content/' + theme['file'], 'World manifest file differs: ' + ident)
                expected_index = max(e['index'] for e in old['themeEditions']) + i
                require(theme == {'id': ident, 'index': expected_index, 'file': r['publicFile'][len('dist/content/'):], 'theme': source['theme']}, 'Planned World manifest entry changed: ' + ident)
                expected = copy.deepcopy(source); expected['status'] = 'approved'
                require(s.read(r['approvedSource']) == expected, 'World approved source differs: ' + ident)
                require(s.read(r['publicFile']) == expected, 'World public payload differs: ' + ident)
                require(sha(s.bytes(r['publicFile'])) == r['publishedSHA256'], 'World public checksum differs: ' + ident)
            elif game == 'pop':
                require(actual['file'] == 'games/' + ident.lower() + '.json' and actual['number'] == len(prefix) + i, 'Pop calendar file/number differs: ' + ident)
                require(actual['theme'] == source['theme'], 'Pop theme differs')
                require(r['publicFile'] == 'dist/pop/' + actual['file'], 'Pop public path differs')
                require(s.read(r['publicFile']) == source and sha(s.bytes(r['publicFile'])) == r['publishedSHA256'], 'Pop publication is not exact imported source: ' + ident)
            else:
                require(actual == {k: v for k, v in r.items() if k not in ('source', 'sourceSha256')}, 'Sports public calendar differs: ' + ident)
                public = s.relative(f'dist/{game}/' + actual['file'])
                require(public.startswith(f'dist/prepared/{game}/'), 'Sports public path outside prepared directory')
                payload = s.read(public)
                names = source['guessNames']
                catalog = s.relative(f'dist/{game}/' + payload.get('playerCatalog', ''))
                require(catalog.startswith(f'dist/prepared/{game}/players/'), 'Sports picker path outside edition catalogs')
                require(s.read(catalog) == names, 'Sports picker relocation changed names: ' + ident)
                restored = copy.deepcopy(payload); del restored['playerCatalog']; restored['guessNames'] = names
                if 'playerCatalog' in source:
                    restored['playerCatalog'] = source['playerCatalog']
                require(restored == source, 'Sports question/alias/data changed during relocation: ' + ident)
                require(s.read(BASE + '/published/' + game + '/' + Path(public).name) == payload, 'Sports publication snapshot differs')
                proof = next((p for p in s.read(BASE + '/' + game + '-publication-transforms.json') if p['id'] == ident), None)
                require(proof and sha(s.bytes(public)) == proof['publishedSha256'] and sha(s.bytes(catalog)) == proof['catalogSha256'], 'Sports publication receipt differs: ' + ident)
                require(proof['sourceSha256'] == r['sourceSha256'] and proof['namesCount'] == len(names), 'Sports receipt scope differs: ' + ident)
        if game == 'country':
            expected_count = len(old['themeEditions']) + COUNTS[game]
            require(len(current['themeEditions']) >= expected_count, 'World manifest lost planned additions')
            require([e['id'] for e in current['themeEditions'][len(old['themeEditions']):expected_count]] == chosen[game], 'Planned World manifest prefix changed')
            if release_lock:
                require(len(current['themeEditions']) == expected_count, 'Release-lock World manifest has additional entries')
    selected = {ident for ids in chosen.values() for ident in ids}
    require(len(selected) == 80 and len(set(sources) - selected) == 40, 'Expected exactly80 selected/40 held')
    for ident, (game, _, _) in sources.items():
        if ident in selected:
            continue
        public = f'dist/content/themes/prepared-{ident.lower()}.json' if game == 'country' else f'dist/pop/games/{ident.lower()}.json' if game == 'pop' else f'dist/prepared/{game}/{ident.lower()}.json'
        if s.exists(public):
            calendar_path = 'dist/content/manifest.json' if game == 'country' else f'dist/{game}/schedule.json'
            key = 'releaseSchedule' if game == 'country' else 'releases'
            old_count = len(baseline['calendars'][calendar_path][key])
            from curated_publication import for_legacy_audit
            later = for_legacy_audit(calendar_path,s.read(calendar_path),s.read)[key][old_count + COUNTS[game]:]
            require(not release_lock and any(r.get('edition', r.get('id')) == ident for r in later), 'Held edition leaked into this publication: ' + ident)
    for path, expected in s.read(BASE + '/required-assets.json').items():
        require(sha(s.bytes('dist/' + path.lstrip('/'))) == expected, 'Required public asset changed: ' + path)
    for path, expected in s.read(BASE + '/sports-release-plan.json').get('mlbFrozenSources', {}).items():
        require(sha(s.bytes(path)) == expected, 'Frozen MLB source changed: ' + path)
    return chosen


def audit(s=None, release_lock=False):
    s = s or Store()
    baseline = validate_protected(s, release_lock=release_lock)
    originals = validate_archive(s)
    sources = validate_sources(s, originals)
    selected = validate_publication(s, baseline, sources, release_lock=release_lock)
    return {'mode': 'release-lock' if release_lock else 'ongoing-ci', 'protectedPayloads': 116,
            'verifiedApplicationAssets': len(baseline['applicationAssets']) if release_lock else 0,
            'originalReviewedEditions': 120, 'published': {g: len(v) for g, v in selected.items()},
            'heldFromThisRelease': 40, 'scope': 'Offline integrity and reviewed-transformation audit; not a new factual or enjoyment review.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release-lock', action='store_true', help='One-time exact release/UI lock; default CI permits later reviewed additions and UI changes.')
    args = parser.parse_args()
    print(json.dumps(audit(release_lock=args.release_lock), ensure_ascii=False))
