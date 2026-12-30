#!/usr/bin/env python3
"""Publish only reviewed future sports extensions from frozen local inputs."""
import argparse
import hashlib
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'content/prepared-120-publication'
PLAN = BASE / 'sports-release-plan.json'


def read(path):
    return json.loads(Path(path).read_text())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def json_text(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + '\n'


def validate_baseline(sport):
    entry = read(PLAN)['sports'][sport]
    for relative, expected in entry['baselineFiles'].items():
        assert digest((ROOT / relative).read_bytes()) == expected, f'Existing sports data changed: {relative}'
    return entry


def extension_outputs(sport):
    if not PLAN.exists():
        return {}
    entry = validate_baseline(sport)
    review = {r['id']: r for r in read(BASE / 'sports-current-review.json')['editions']}
    outputs = {}
    proofs = []
    for release in entry['extensions']:
        source = ROOT / release['source']
        assert digest(source.read_bytes()) == release['sourceSha256'], f'Prepared source changed: {source}'
        payload = read(source)
        assert payload['id'] == release['id'] and review[payload['id']]['status'] == 'pass'
        assert review[payload['id']]['sha256'] == release['sourceSha256']
        names = payload.pop('guessNames')
        assert isinstance(names, list) and len(names) > 500 and len(names) == len(set(names))
        catalog_bytes = json_text(names).encode()
        catalog_file = f"../prepared/{sport}/players/{payload['id'].lower()}-{digest(catalog_bytes)[:20]}.json"
        payload['playerCatalog'] = catalog_file
        public_file = ROOT / 'dist' / sport / release['file']
        catalog_path = ROOT / 'dist' / sport / catalog_file
        assert public_file.resolve().is_relative_to(ROOT / 'dist/prepared')
        outputs[public_file.resolve()] = payload
        outputs[catalog_path.resolve()] = names
        outputs[BASE / 'published' / sport / source.name] = payload
        outputs[BASE / 'published' / sport / 'players' / Path(catalog_file).name] = names
        original = read(source)
        assert {k: v for k, v in payload.items() if k != 'playerCatalog'} == {
            k: v for k, v in original.items() if k not in ('guessNames', 'playerCatalog')
        }
        assert names == original['guessNames']
        proofs.append(dict(id=payload['id'], source=release['source'], sourceSha256=release['sourceSha256'],
                           publishedSha256=digest(json_text(payload).encode()),
                           catalogSha256=digest(catalog_bytes), namesCount=len(names),
                           playerCatalog=catalog_file, questionsAndAliasesUnchanged=True,
                           changes=['remove inline guessNames', 'relocate identical names to edition/hash catalog']))
    outputs[BASE / f'{sport}-publication-transforms.json'] = proofs
    from sports_additions import outputs as added_outputs
    outputs.update(added_outputs(sport))
    from handoff_publication import publication_outputs
    outputs.update({ROOT/name:json.loads(data) for name,data in publication_outputs(sport).items()})
    return outputs


def extend_schedule(sport, schedule):
    if not PLAN.exists():
        return schedule
    from weekly_publication import extend
    from season_publication import batch
    path = f'dist/{sport}/schedule.json'
    from nfl_complete_seasons import transform
    schedule = transform(path,schedule,undo=True)
    # The historical transformation only accepts its own inputs. Peel back
    # the exact, complete tail when checking a previously built schedule.
    tail = [a['release'] for a in batch()['entries'] if a['game'] == sport]
    if tail and schedule['releases'][-len(tail):] == tail:
        schedule = {**schedule, 'releases':schedule['releases'][:-len(tail)]}
    return extend(path, historical_schedule(sport, schedule))


def historical_schedule(sport, schedule):
    entry = validate_baseline(sport)
    from sports_calendar_revision import POLICY, validate_current, apply_revision
    if (ROOT / POLICY).exists():
        try:
            validate_current(sport, schedule)
        except AssertionError:
            pass  # An original publisher input still needs its archival checks below.
        else:
            from handoff_publication import extend_calendar
            return extend_calendar(sport,schedule)
    baseline = entry['baselineReleases']
    assert schedule['releases'][:len(baseline)] == baseline, f'{sport}: established dates changed'
    expected = baseline + [{k: v for k, v in r.items() if k not in ('source', 'sourceSha256')}
                           for r in entry['extensions']]
    assert schedule['releases'] in (baseline, expected), f'{sport}: unapproved releases in schedule'
    dates = [r['date'] for r in expected]
    assert dates == [str(date.fromisoformat(dates[0]) + timedelta(days=n)) for n in range(len(dates))]
    assert len({r['id'] for r in expected}) == len(expected)
    from handoff_publication import extend_calendar
    return extend_calendar(sport,apply_revision(sport, {**schedule, 'releases': expected}))


def validate_assets():
    for file, expected in read(BASE / 'required-assets.json').items():
        assert digest((ROOT / 'dist' / file.lstrip('/')).read_bytes()) == expected, f'Prepared asset changed: {file}'
    for file, expected in read(PLAN).get('mlbFrozenSources', {}).items():
        assert digest((ROOT / file).read_bytes()) == expected, f'Frozen MLB source changed: {file}'


def validate_published(sport):
    validate_assets()
    expected = extension_outputs(sport)
    for path, payload in expected.items():
        assert path.exists() and path.read_text() == json_text(payload), f'Prepared publication differs: {path}'
    schedule = read(ROOT / 'dist' / sport / 'schedule.json')
    assert schedule == extend_schedule(sport, schedule)
    return len(read(PLAN)['sports'][sport]['extensions'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    validate_assets()
    for sport in ('nfl', 'mlb'):
        files = extension_outputs(sport)
        schedule_path = ROOT / 'dist' / sport / 'schedule.json'
        files[schedule_path] = extend_schedule(sport, read(schedule_path))
        for path, value in files.items():
            text = json_text(value)
            if args.check:
                assert path.exists() and path.read_text() == text, f'Publication differs: {path}'
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
    print('Reviewed sports extensions ' + ('verified.' if args.check else 'written locally.'))


if __name__ == '__main__':
    main()
