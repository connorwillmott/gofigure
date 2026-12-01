"""Validate draft NFL days against saved source tables and independent weekly sums."""
import argparse
from collections import Counter
import json
import hashlib
from pathlib import Path
import build_football_pilot as b
import build_football_expansion as expansion
import audit_football_games as original_audit

ROOT = Path(__file__).resolve().parents[1]


def audit(directory):
    config = expansion.configure()
    data, weekly, teams, _ = expansion.load_sources(directory)
    original_audit.FIELDS.update({label: field for field, label in b.METRICS.items()})
    snapshot = json.loads((ROOT / 'content/nfl-expansion-sources.json').read_text())
    assert hashlib.sha256(expansion.CORRECTIONS.read_bytes()).hexdigest() == snapshot['correctionsSha256']
    for name, expected_hash in snapshot['inputSha256'].items():
        assert hashlib.sha256((directory / name).read_bytes()).hexdigest() == expected_hash, f'Source snapshot changed: {name}'
    tables = snapshot['tables']
    tables = {(table['day'], table['round']): table for table in tables}
    catalog = set(json.loads((ROOT / 'dist/nfl/players-expansion.json').read_text()))
    public = json.loads((ROOT / 'dist/nfl/schedule.json').read_text())['releases']
    review = json.loads((ROOT / 'dist/nfl/review-schedule.json').read_text())['releases']
    assert len(public) == 40 and {r['day'] for r in public} == set(range(1, 41)), 'Approved NFL schedule is incomplete'
    assert len(review) == 40
    review_ids = {r['id']: r for r in review}
    assert all(review_ids[r['id']]['file'] == r['file'] and review_ids[r['id']]['day'] == r['day'] for r in public)
    assert [r['date'] for r in review[:2]] == [r['date'] for r in public[:2]]
    assert sum(bool(r.get('reviewOnly')) for r in review) == 0
    assert [e['day'] for e in config['editions']] == list(range(21, 41))
    seen = {tuple(spec) for _, specs, board in b.EDITIONS for spec in specs}
    seen.update(board for _, _, board in b.EDITIONS if isinstance(board, tuple) and board[0] != 'draft')
    mc_counts = Counter()
    for edition in config['editions']:
        payload = json.loads((ROOT / f"dist/nfl/day-{edition['day']}.json").read_text())
        assert payload.get('playerCatalog') == 'players-expansion.json' and payload['theme'] == edition['theme']
        assert len(payload['questions']) == 5
        assert payload['questions'][0]['answer'] != payload['questions'][1]['answer'], 'Same MC answer twice in one day'
        for number, (question, definition, kind) in enumerate(zip(payload['questions'], [*edition['rounds'], edition['board']], ['choice', 'choice', 'odd-one-out', 'ranking', 'country-board']), 1):
            label = f"Day {edition['day']} round {number}"
            spec = (definition['season'], definition['metric'], definition['scope'])
            assert spec not in seen, f'{label}: reused exact period/metric/scope'
            seen.add(spec)
            rebuilt, ranked = expansion.make_question(data, weekly, teams, definition, kind)
            assert question == rebuilt, f'{label}: question differs from source replay'
            stored = tables[(edition['day'], number)]
            assert stored['period'] == spec[0] and stored['metric'] == spec[1] and stored['scope'] == spec[2]
            assert stored['observations'] == [dict(playerId=p.player_id, name=p.name, value=p.value) for p in ranked], f'{label}: archived table mismatch'
            if number < 3:
                assert len(set(question['options'])) == 4
                vectors = original_audit.choice_vectors(question, spec, weekly[spec[0]])
                # Fractional sack values must not identify the answer among
                # alternatives that can only ever be integers.
                if spec[1] == 'def_sacks':
                    assert all(float(row[2].replace(',', '')).is_integer() for row in question['rows']), label
                mc_counts[question['answer']] += 1
            if number == 3:
                decoy = question['oddOut']
                assert float(decoy['value'].replace(',', '')) < min(float(row[2].replace(',', '')) for row in question['rows']), label
                assert decoy['rank'] == 1 + sum(p.value > float(decoy['value'].replace(',', '')) for p in ranked), label
            if number == 4:
                assert len(question['rows']) == len(set(row[2] for row in question['rows'])) == 4, label
            if number == 5:
                limit = question['boardLimit']
                assert 7 <= limit <= 10 and limit == len(question['rows']), label
                assert question['rows'] == [row + [1 + sum(p.value > ranked[index].value for p in ranked)] for index, row in enumerate(b.rows(b.player_figures(ranked[:limit])))]
                assert len(ranked) == limit or ranked[limit - 1].value > ranked[limit].value, label
                assert all(row[1] in catalog for row in question['rows']), label
                assert len(question['boardTeamHints']) == limit and all(question['boardTeamHints']), label
    assert max(mc_counts.values()) <= 6, 'Overused MC answer template'
    print('20 expansion editions / 100 questions passed: complete source replay, 40 answer + 120 distractor weekly vectors, no reused source specification, fair board cutoffs, team clues, and approved calendar consistency.')
    print('MC answers:', dict(mc_counts))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshots', type=Path)
    audit(parser.parse_args().snapshots)
