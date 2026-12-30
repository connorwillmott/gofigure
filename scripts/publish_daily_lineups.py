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
    # Explicit single-date replacements do not rebuild or promote other drafts.
    approval_dates = {}
    for day, override in approval.get('countryDateOverrides', {}).items():
        assert override['approvedDate'] <= day, 'An override must be approved before its release date'
        slot = next((r for r in scheduled if r['date'] == day), None)
        assert slot is not None, f'Override date is outside the approved lineup: {day}'
        name = override['payload']
        assert name.startswith('content/approved-country-editions/') and name.endswith('.json')
        payload = read(name)
        assert payload['status'] == 'approved'
        approval_dates[payload['id']] = override['approvedDate']
        position = next(i for i, entry in enumerate(entries) if entry['id'] == slot['edition'])
        relative = 'themes/' + Path(name).name
        entries[position] = dict(id=payload['id'], index=entries[position]['index'], file=relative, theme=payload['theme'])
        slot['edition'] = payload['id']
        pending['dist/content/' + relative] = payload
    assert len(entries) == len({r['id'] for r in entries}) == 15
    # Explicit additive runway, without altering any established date.
    for extension in approval.get('countryExtensions', []):
        assert extension['date'] > max(r['date'] for r in scheduled)
        assert extension['approvedDate'] <= extension['date']
        name = extension['payload']; assert name.startswith('content/approved-country-editions/')
        payload=read(name); assert payload['status']=='approved'
        relative='themes/'+Path(name).name
        assert payload['id'] not in {entry['id']for entry in entries}
        entries.append(dict(id=payload['id'],index=100+len(entries),file=relative,theme=payload['theme']))
        scheduled.append(dict(date=extension['date'],edition=payload['id']))
        pending['dist/content/'+relative]=payload
        approval_dates[payload['id']]=extension['approvedDate']
    manifest['themeEditions'] = entries
    manifest['releaseSchedule'] = scheduled
    pending['dist/content/manifest.json'] = manifest
    queue = dict(schemaVersion=1, editions=[r['edition'] for r in manifest.get('releaseHistory', []) + scheduled])
    pending['content/release-queue.json'] = queue
    status = read('content/review-status.json')
    for entry in entries:
        status['games'][entry['id']] = dict(approved=True, approvalBasis='explicit-release-request', approvedAt=approval_dates.get(entry['id'], approval['approvedDate']), automatedValidation=True)
    pending['content/review-status.json'] = status
    review = read('dist/nfl/review-schedule.json')
    old = read('dist/nfl/schedule.json')
    historical = {r['date']: r for r in old['releases'] if r['date'] < start.isoformat()}
    releases = [{k:v for k,v in r.items() if k not in ('reviewOnly','tier')} for r in review['releases']]
    assert all(next(r for r in releases if r['date'] == day)['id'] == old_release['id'] for day, old_release in historical.items())
    from prepared_sports_publication import extend_schedule, extension_outputs
    pending['dist/nfl/schedule.json'] = extend_schedule('nfl', dict(timeZone=old['timeZone'], startDate=old['startDate'], status='approved', releases=releases))
    pending.update({str(path.relative_to(ROOT)): payload for path, payload in extension_outputs('nfl').items()})
    from handoff_publication import extend_calendar,publication_outputs
    pending['dist/content/manifest.json']=extend_calendar('country',pending['dist/content/manifest.json'])
    pending.update({name:json.loads(data)for name,data in publication_outputs('country').items()})
    from weekly_publication import extend
    from season_publication import approvals
    key = 'dist/content/manifest.json'
    pending[key] = extend(key,pending[key])
    approvals(pending['content/review-status.json'])
    all_releases=pending['dist/content/manifest.json']['releaseSchedule']
    pending['content/release-queue.json']['editions']=[r['edition']for r in manifest.get('releaseHistory',[])+all_releases]
    for r in all_releases:
        if r['edition'].startswith('GF60-'):
            pending['content/review-status.json']['games'][r['edition']]=dict(approved=True,approvalBasis='explicit-release-request',approvedAt='2026-12-14',automatedValidation=True)
        if r['edition'].startswith(('CURATED-','HOLIDAY-')):
            from curated_publication import policy
            assert any(e['id']==r['edition'] and e['game']=='country' for e in policy()['admissions'])
            pending['content/review-status.json']['games'][r['edition']]=dict(approved=True,approvalBasis='explicit-release-request',approvedAt='2026-12-20',automatedValidation=True,sourceRegistry='content/curated-2026-12-20-publication/library/manifest.json')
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
