"""Build review-only NFL days 21–40 using the shared football question builder.

python3 scripts/build_football_expansion.py ../nfl-pilot-data
Existing days, picker catalog and public release dates are never written here.
"""
import argparse
from collections import defaultdict
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path
import build_football_pilot as b

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'content/nfl-expansion.json'
CORRECTIONS = ROOT / 'content/nfl-source-corrections.json'
NEW_METRICS = {
    'targets': 'Receiving targets', 'rushing_first_downs': 'First downs on runs',
    'passing_first_downs': 'Passing first downs', 'receiving_yards_after_catch': 'Yards after the catch',
    'receiving_first_downs': 'Catches for a first down', 'scrimmage_yards': 'Yards from scrimmage',
    'touchdowns_scored': 'Total touchdowns', 'def_fumbles_forced': 'Forced fumbles',
    'def_pass_defended': 'Passes defended', 'def_qb_hits': 'Quarterback hits',
    'def_tackles_for_loss': 'Tackles for loss', 'def_tds': 'Defensive touchdowns',
    'punt_returns': 'Punt returns', 'kickoff_returns': 'Kickoff returns',
    'kickoff_return_yards': 'Kickoff return yards',
}
DEFINITIONS = {
    'scrimmage_yards': 'Rushing yards plus receiving yards. Passing yards and return yards do not count.',
    'touchdowns_scored': 'Rushing touchdowns plus receiving touchdowns. Touchdown passes thrown do not count.',
    'receiving_yards_after_catch': 'Yards gained after catching the ball.',
    'targets': 'Passes thrown to the player, whether caught or not.',
    'def_qb_hits': 'Hits on the quarterback, including sacks.',
    'def_pass_defended': 'Passes the defender broke up or intercepted.',
}

def configure():
    config = json.loads(CONFIG.read_text())
    b.METRICS.update(NEW_METRICS)
    for edition in config['editions']:
        for q in edition['rounds'][:2]:
            spec = (q['season'], q['metric'], q['scope'])
            assert spec not in b.CHOICE_CURATIONS, f'Duplicate MC source specification: {spec}'
            b.CHOICE_CURATIONS[spec] = (q['players'], q['alternatives'])
    return config


def derive(rows):
    return b.augment_stats(rows)


def load_sources(directory):
    seasons = [2004, *range(2016, 2026)]
    data = {year: derive(b.load(directory, year)) for year in seasons}
    for correction in json.loads(CORRECTIONS.read_text())['corrections']:
        matches = [row for row in data[correction['season']] if row['player_id'] == correction['playerId']]
        assert len(matches) == 1
        row = matches[0]
        assert b.number(row[correction['metric']]) == correction['snapshotValue'], 'Source changed; recheck official correction'
        row[correction['metric']] = str(correction['officialValue'])
        derive([row])
    weekly = {year: derive([row for row in b.read_csv(directory / f'week-{year}.csv') if row['season_type'] == 'REG']) for year in seasons}
    for year, rows in weekly.items():
        games = {row['game_id'] for row in rows}
        expected = 271 if year == 2022 else 272 if year >= 2021 else 256
        assert len(games) == expected, f'Incomplete regular-season coverage for {year}: {len(games)}/{expected}'
        by_team = defaultdict(set)
        for row in rows:
            by_team[row['team']].add(row['game_id'])
        assert len(by_team) == 32 and '' not in by_team, f'Incomplete team coverage for {year}'
        for team, played in by_team.items():
            expected_team = 16 if year < 2021 or year == 2022 and team in {'BUF', 'CIN'} else 17
            assert len(played) == expected_team, f'Incomplete {year} {team} coverage'
    # A genuine complete ten-season window, not selected years disguised as a range.
    data['2016–2025'] = [row for year in range(2016, 2026) for row in data[year]]
    weekly['2016–2025'] = [row for year in range(2016, 2026) for row in weekly[year]]
    logos = b.load_team_logos(directory)
    teams = b.load_player_teams(weekly, logos)
    for year in seasons:
        if year <= 2015:
            for marks in teams[year].values():
                if 'LA' in marks: marks['LA'] = dict(logos['STL'])
    return data, weekly, teams, logos


def ranked_source(data, weekly, spec):
    season, metric, scope = spec
    return b.counts(weekly[season] if scope in b.TEAM_SCOPES else data[season], metric, scope)


def make_question(data, weekly, teams, definition, kind):
    spec = (definition['season'], definition['metric'], definition['scope'])
    question = b.stat(data, weekly, teams, {}, spec, kind, board_limit=definition.get('boardLimit'), ranking_names=definition.get('players') if kind == 'ranking' else None)
    question['sourceMetric'] = spec[1]
    question['sourceScope'] = spec[2]
    corrections = [c for c in json.loads(CORRECTIONS.read_text())['corrections']
                   if c['season'] == spec[0] and c['metric'] == spec[1]]
    if corrections:
        question['additionalSources'] = [{'label': f"NFL · {c['player']}", 'url': c['source']} for c in corrections]
        question['detail'] += '. Official NFL totals replace documented differences in the play-by-play snapshot.'
    if spec[2] == 'LA' and isinstance(spec[0], int) and spec[0] <= 2015:
        if question.get('questionNote'):
            question['questionNote'] = question['questionNote'].replace('Los Angeles Rams', 'St. Louis Rams')
        question['detail'] = question['detail'].replace('Los Angeles Rams', 'St. Louis Rams')
        for marks in question['teamsByPlayer'].values():
            for mark in marks:
                mark['name'] = mark['name'].replace('Los Angeles Rams', 'St. Louis Rams')
    definition_text = DEFINITIONS.get(spec[1])
    if definition_text:
        question['detail'] += '. ' + definition_text
        # Definitions belong next to the category once it has been named,
        # never underneath hidden-stat MC figures where they give the answer away.
        if kind == 'country-board': question['boardHintNote'] = definition_text
        if kind == 'ranking': question['questionNote'] += ' · ' + definition_text
    if kind == 'country-board':
        b.add_player_board_hints(question, {})
        scope = b.TEAM_SCOPES.get(spec[2], {'QB': 'QBs', 'RB': 'RBs', 'WR': 'WRs', 'TE': 'TEs'}.get(spec[2], 'players'))
        if spec[2] == 'LA' and isinstance(spec[0], int) and spec[0] <= 2015: scope = 'St. Louis Rams'
        question['boardTitle'] = f"Top {question['boardLimit']} {scope} · {b.METRICS[spec[1]]} · {spec[0]} regular season{'s' if isinstance(spec[0], str) else ''}"
        if definition_text: question['boardHintNote'] = definition_text
    return question, ranked_source(data, weekly, spec)


def build(directory):
    config = configure()
    data, weekly, teams, _ = load_sources(directory)
    output = ROOT / 'dist/nfl'
    names = set(json.loads((output / 'players.json').read_text()))
    sources = []
    pending = {}
    for edition in config['editions']:
        questions = []
        for number, (definition, kind) in enumerate(zip([*edition['rounds'], edition['board']], ['choice', 'choice', 'odd-one-out', 'ranking', 'country-board']), 1):
            question, values = make_question(data, weekly, teams, definition, kind)
            questions.append(question)
            names.update(row[1] for row in question['rows'])
            if question.get('oddOut'): names.add(question['oddOut']['country'])
            sources.append(dict(day=edition['day'], round=number, period=definition['season'], metric=definition['metric'], scope=definition['scope'], source=b.ARCHIVE,
                                observations=[dict(playerId=p.player_id, name=p.name, value=p.value) for p in values]))
        payload = dict(revision=edition.get("revision", 1), theme=edition['theme'], entity='player', playerCatalog='players-expansion.json',
                       questions=questions, aliases={'big ben': 'ben roethlisberger', 'jsn': 'jaxon smith njigba', 'michael vick': 'mike vick'})
        pending[output / f"day-{edition['day']}.json"] = json.dumps(payload, indent=2, ensure_ascii=False) + '\n'
    pending[output / 'players-expansion.json'] = json.dumps(sorted(names), ensure_ascii=False) + '\n'
    schedule = json.loads((output / 'schedule.json').read_text())
    existing_ids = {r['id'] for r in schedule['releases']}
    for edition in config['editions']:
        day = edition['day']
        if f'NFL-{day:03}' in existing_ids: continue
        schedule['releases'].append(dict(date=(date.fromisoformat(schedule['startDate']) + timedelta(days=day - 1)).isoformat(), day=day, id=f'NFL-{day:03}', file=f'day-{day}.json', reviewOnly=True))
    if (ROOT / 'content/nfl-release-order.json').exists():
        from build_nfl_release_order import proposed_schedule
        schedule = proposed_schedule(schedule)
    pending[output / 'review-schedule.json'] = json.dumps(schedule, indent=2) + '\n'
    input_files = [directory / name for year in [2004, *range(2016, 2026)] for name in [f'{year}.csv', f'week-{year}.csv']] + [directory / 'team-logos.csv']
    fingerprints = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in input_files}
    pending[ROOT / 'content/nfl-expansion-sources.json'] = json.dumps(dict(provenance='Frozen local nflverse snapshots with explicitly cited official NFL corrections; source replay is not a fresh data download.', inputSha256=fingerprints, correctionsSha256=hashlib.sha256(CORRECTIONS.read_bytes()).hexdigest(), tables=sources), ensure_ascii=False) + '\n'
    # Finish constructing the entire batch before replacing any review files.
    for path, content in pending.items():
        # Preserve published bytes when only JSON key order differs on rebuild.
        if path.exists() and json.loads(path.read_text()) == json.loads(content):
            continue
        path.write_text(content)
    print('Built 20 review-only NFL editions / 100 rounds. Public schedule and original days untouched.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshots', type=Path)
    build(parser.parse_args().snapshots)
