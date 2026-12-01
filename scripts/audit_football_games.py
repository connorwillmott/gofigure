"""Replay all scheduled NFL questions against frozen nflverse snapshots.

This checks source consistency, not whether a question is fun or easy.
Run: python3 scripts/audit_football_games.py ../nfl-pilot-data
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import build_football_pilot as builder


FIELDS = {label: field for field, label in builder.METRICS.items()}
FIELDS.update({'Receiving targets': 'targets', 'First downs on runs': 'rushing_first_downs',
               'Kickoff returns': 'kickoff_returns', 'Tackles for loss': 'def_tackles_for_loss',
               'Completions of 40+ yards': 'passing_40', 'Runs of 10+ yards': 'rushing_10',
               'Catches of 40+ yards': 'receiving_40', 'Field goals missed': 'fg_missed',
               'Field goals attempted': 'fg_att'})
THRESHOLDS = {'Games with 10+ carries': ('carries', 10),
              'Games with 50+ rushing yards': ('rushing_yards', 50),
              'Games with 50+ receiving yards': ('receiving_yards', 50),
              'Games with 3+ catches': ('receptions', 3),
              'Games with a touchdown pass': ('passing_tds', 1),
              'Games with 3+ field goals made': ('fg_made', 3),
              'Games with a quarterback hit': ('def_qb_hits', 1)}


def choice_vectors(question, spec, weekly):
    """Recalculate all choices, including distractors, from individual games."""
    _, metric, group = spec
    scoped = [row for row in weekly if group not in builder.TEAM_SCOPES or row['team'] == group]
    vectors = {option: [] for option in question['options']}
    for _, name, figure in question['rows']:
        games = [row for row in scoped if row['player_display_name'] == name]
        ids = {row['player_id'] for row in games}
        if len(ids) > 1:
            # Michael Thomas is two people in 2016. Match the source stat and
            # require a unique ID before inspecting any alternative stat.
            ids = {pid for pid in ids if sum(builder.number(r.get(metric)) for r in games if r['player_id'] == pid) == float(figure.replace(',', ''))}
            assert len(ids) == 1, f'Ambiguous player ID: {name}'
            games = [row for row in games if row['player_id'] in ids]
        assert games, f'No weekly data: {name}'
        for option in vectors:
            if option == 'Games played':
                value = len(games)
            elif option in FIELDS:
                field = FIELDS[option]
                assert all(field in row for row in games), f'Missing weekly field: {field}'
                assert any(builder.number(row.get(field)) for row in weekly), f'Unavailable season-wide stat: {field}'
                value = sum(builder.number(row[field]) for row in games)
            elif option in THRESHOLDS:
                field, threshold = THRESHOLDS[option]
                value = sum(builder.number(row[field]) >= threshold for row in games)
            elif option == 'Field goals made from 50+ yards':
                value = sum(builder.number(row['fg_made_50_59']) + builder.number(row['fg_made_60_']) for row in games)
            elif option == 'Receiving yards per game (rounded)':
                value = round(sum(builder.number(row['receiving_yards']) for row in games) / len(games))
            else:
                raise ValueError(f'No source evaluator for {option}')
            vectors[option].append(value)
    target = [float(row[2].replace(',', '')) for row in question['rows']]
    assert vectors[question['answer']] == target, f'Season/weekly mismatch: {spec}'
    assert all(vector != target for option, vector in vectors.items() if option != question['answer']), f'Two valid choices: {spec}'
    return vectors


def audit(directory):
    root = builder.ROOT
    schedule = json.loads((root / 'dist/nfl/schedule.json').read_text())['releases']
    schedule = sorted((r for r in schedule if r['day'] <= len(builder.EDITIONS)), key=lambda r:r['day'])
    assert len(schedule) == len(builder.EDITIONS)
    data = {season: builder.load(directory, season)
            for _, specs, _ in builder.EDITIONS for season, _, _ in specs}
    weekly = {year: rows if year == 2026 else builder.augment_stats([row for row in builder.read_csv(directory / f'week-{year}.csv')
                                              if row['season_type'] == 'REG'])
              for year, rows in data.items()}
    if 1999 in weekly and len({row['game_id'] for row in weekly[1999]}) != 248:
        print('NOTE: the raw 1999 snapshot is incomplete; affected displayed totals use cited official NFL corrections. Do not reuse it as a complete season without checking official records.')
    logos = builder.load_team_logos(directory)
    teams = builder.load_player_teams(weekly, logos)
    rookies = defaultdict(set)
    for row in builder.read_csv(directory / 'player-metadata.csv'):
        if row['rookie_season'].isdecimal() and row['gsis_id']:
            rookies[int(row['rookie_season'])].add(row['gsis_id'])
    picks = builder.read_csv(directory / 'draft-picks.csv')
    checked = 0
    for release, (theme, specs, board) in zip(schedule, builder.EDITIONS):
        payload = json.loads((root / 'dist/nfl' / release['file']).read_text())
        assert payload['theme'] == theme, release['file']
        expected = [builder.stat(data, weekly, teams, rookies, spec, kind)
                    for spec, kind in zip(specs, ['choice', 'choice', 'odd-one-out', 'ranking'])]
        if isinstance(board, tuple) and board[0] == 'draft':
            final = builder.draft_board(board[1], picks, logos)
        elif isinstance(board, str):
            final = builder.manual_board(board, data)
        else:
            final = builder.stat(data, weekly, teams, rookies, board, 'country-board', board_limit=builder.EDITION_REVISIONS.get(release['day'], {}).get('boardLimit', 7))
        builder.add_player_board_hints(final, logos)
        expected.append(final)
        assert len(payload['questions']) == 5
        for number, (actual, source) in enumerate(zip(payload['questions'], expected), 1):
            label = f"{release['id']} round {number}"
            for field in ['type', 'answer', 'year', 'source', 'rows', 'options', 'oddOut', 'teamsByPlayer',
                          'boardTeamHints', 'boardLimit', 'order', 'unrankedBoard', 'additionalSources',
                          'officialCorrections', 'eligibilityPlayerIds']:
                assert actual.get(field) == source.get(field), f'{label}: {field} disagrees with source replay'
            if number < 3:
                assert len(set(actual['options'])) == 4 and actual['answer'] in actual['options'], label
                choice_vectors(actual, specs[number - 1], weekly[specs[number - 1][0]])
            if number == 3:
                assert float(actual['oddOut']['value'].replace(',', '')) < min(float(row[2].replace(',', '')) for row in actual['rows']), label
            if number == 4:
                assert len(set(row[2] for row in actual['rows'])) == 4, label
            if number == 5:
                assert actual['boardTitle'] == builder.board_context(actual, board), label
                assert actual['boardLimit'] == len(actual['rows']) >= 5, label
                assert len({row[1] for row in actual['rows']}) == len(actual['rows']), label
                if actual.get('boardTeamHints'):
                    assert len(actual['boardTeamHints']) == actual['boardLimit'], label
                catalog = json.loads((root / 'dist/nfl' / ('teams.json' if payload['entity'] == 'team' else 'players.json')).read_text())
                assert all(row[1] in catalog for row in actual['rows']), f'{label}: board entry missing from picker'
            checked += 1
    for table in builder.REVISIONS.get('officialTables', []):
        actual = json.loads((root / f"dist/nfl/day-{table['day']}.json").read_text())['questions'][table['round'] - 1]
        official = dict(table['rows'])
        assert actual['source'] == table['source']
        for row in actual['rows']:
            assert float(row[2].replace(',', '')) == official[row[1]], f"Official NFL mismatch: {row[1]}"
        if actual.get('oddOut'):
            assert float(actual['oddOut']['value'].replace(',', '')) == official[actual['oddOut']['country']]
    print(f'{len(schedule)} editions / {checked} questions passed frozen-source and gameplay-structure checks.')
    print('All 40 MC answers and 120 distractor vectors checked against weekly data; no alternate choice matches the full displayed set.')
    print('Manual historical totals still need their cited records; this does not independently verify hardcoded history or refresh 2026 data.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshots', type=Path)
    audit(parser.parse_args().snapshots)
