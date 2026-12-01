#!/usr/bin/env python3
"""Apply explicitly approved country themes and the NFL release order.

The publishing decision is recorded in content/daily-lineups.json. This command
never changes editions before its effective date; check mode never writes files.
"""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def read(path):
    return json.loads((ROOT / path).read_text())

def outputs():
    approval = read('content/daily-lineups.json')
    assert approval['status'] == 'approved'
    start = date.fromisoformat(approval['effectiveDate'])
    manifest = read('dist/content/manifest.json')
    themes = {entry['themeId']: entry for entry in read('content/theme-editions/manifest.json')['themes']}
    pending = {}
    entries = []
    scheduled = [r for r in manifest['releaseSchedule'] if r['date'] < start.isoformat()]
    for index, theme_id in enumerate(approval['countryThemes']):
        entry = themes[theme_id]
        payload = read('content/theme-editions/' + entry['file'])
        payload['status'] = 'approved'
        relative = 'themes/' + entry['file']
        entries.append(dict(id=entry['id'], index=100+index, file=relative, theme=entry['title']))
        pending['dist/content/' + relative] = payload
        scheduled.append(dict(date=(start + timedelta(days=index)).isoformat(), edition=entry['id']))
    assert len(entries) == len({r['id'] for r in entries}) == 15
    manifest['themeEditions'] = entries
    manifest['releaseSchedule'] = scheduled
    pending['dist/content/manifest.json'] = manifest
    queue = dict(schemaVersion=1, editions=[r['edition'] for r in manifest.get('releaseHistory', []) + scheduled])
    pending['content/release-queue.json'] = queue
    status = read('content/review-status.json')
    for entry in entries:
        status['games'][entry['id']] = dict(approved=True, approvalBasis='explicit-release-request', approvedAt=approval['approvedDate'], automatedValidation=True)
    pending['content/review-status.json'] = status
    review = read('dist/nfl/review-schedule.json')
    old = read('dist/nfl/schedule.json')
    historical = {r['date']: r for r in old['releases'] if r['date'] < start.isoformat()}
    releases = [{k:v for k,v in r.items() if k not in ('reviewOnly','tier')} for r in review['releases']]
    assert all(next(r for r in releases if r['date'] == day)['id'] == old_release['id'] for day, old_release in historical.items())
    pending['dist/nfl/schedule.json'] = dict(timeZone=old['timeZone'], startDate=old['startDate'], status='approved', releases=releases)
    return pending

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    for name, payload in outputs().items():
        path = ROOT / name
        if args.check:
            assert path.exists() and json.loads(path.read_text()) == payload, f'Publication differs from approval: {name}'
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n')
    print('Approved daily lineups ' + ('verified.' if args.check else 'published to dist/.'))

if __name__ == '__main__':
    main()
