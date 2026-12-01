"""Build the proposed NFL review calendar without changing public releases.

Stable edition IDs/files retain their saved progress; only queue positions and
proposed dates change. Run after the question builders, or independently.
"""
from datetime import date, timedelta
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORDER_FILE = ROOT / 'content/nfl-release-order.json'


def proposed_schedule(base, order=None):
    order = order or json.loads(ORDER_FILE.read_text())
    by_id = {release['id']: release for release in base['releases']}
    ids = [item['id'] for item in order['editions']]
    assert len(ids) == len(set(ids)) == len(by_id), 'Duplicate or missing NFL editions'
    assert set(ids) == set(by_id), 'Order must include every edition exactly once'
    locked = order['lockedPublished']
    assert ids[:len(locked)] == locked, 'Published games cannot move'
    lead = [item for item in order['editions'] if item['tier'] == 'lead']
    assert len(lead) == order['leadCount'] == 15
    assert all(item['tier'] == 'lead' for item in order['editions'][len(locked):len(locked)+15])
    for index in range(len(locked), len(ids)):
        previous, current = order['editions'][index - 1:index + 1]
        overlap = set(previous['families']) & set(current['families'])
        assert not overlap, f"Similar adjacent themes: {previous['theme']} / {current['theme']} ({overlap})"
        assert previous['boardMetric'] != current['boardMetric'], f"Repeated final-board stat: {previous['theme']} / {current['theme']}"
        assert previous['boardFamily'] != current['boardFamily'], f"Similar final boards: {previous['theme']} / {current['theme']}"
    releases = []
    start = date.fromisoformat(base['startDate'])
    for position, item in enumerate(order['editions'], 1):
        release = dict(by_id[item['id']])
        proposed_date = (start + timedelta(days=position - 1)).isoformat()
        if item['id'] in locked:
            assert release['date'] == proposed_date
        if order.get('status') == 'approved-release-order': release.pop('reviewOnly', None)
        release.update(date=proposed_date, queuePosition=position, tier=item['tier'])
        releases.append(release)
    return {**base, 'status': order.get('status', 'proposed-review-order'), 'releases': releases}


def build():
    target = ROOT / 'dist/nfl/review-schedule.json'
    schedule = proposed_schedule(json.loads(target.read_text()))
    target.write_text(json.dumps(schedule, indent=2) + '\n')
    print('Reordered the proposed 40-game review calendar; public schedule unchanged.')

if __name__ == '__main__':
    build()
