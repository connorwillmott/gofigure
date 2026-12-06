"""Build the Football pilot from nflverse regular-season and weekly player CSV files."""
import argparse
import csv
import json
import hashlib
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = "https://github.com/nflverse/nflverse-data/releases/tag/stats_player"
RECORDS = "https://static.clubs.nfl.com/image/upload/patriots/fvc6qgwyqlztq1muztpi.pdf"
PACKERS = "https://static.www.nfl.com/league/apps/league-site/media-guides/2025/GB.pdf"
DRAFT_SOURCE = "https://www.nfl.com/draft/tracker/{year}/rounds/1"
DRAFT_DATA = "https://github.com/nflverse/nflverse-data/releases/tag/draft_picks"
HALL = "https://www.profootballhof.com/news/pro-football-hall-of-fame-to-enshrine-seven-in-class-of-2024"
WEEK = 11
TEAM_SCOPES = {
    "GB": "Green Bay Packers", "NE": "New England Patriots", "TB": "Tampa Bay Buccaneers",
    "KC": "Kansas City Chiefs", "LA": "Los Angeles Rams", "PHI": "Philadelphia Eagles",
    "DET": "Detroit Lions", "DAL": "Dallas Cowboys", "BAL": "Baltimore Ravens",
    "LAC": "Los Angeles Chargers", "MIA": "Miami Dolphins", "SF": "San Francisco 49ers",
    "BUF": "Buffalo Bills", "SEA": "Seattle Seahawks",
}

METRICS = {
    "games": "Games played",
    "passing_first_downs": "Passing first downs",
    "passing_interceptions": "Passing interceptions",
    "sacks_suffered": "Times sacked",
    "receiving_20": "Catches of 20+ yards",
    "def_tackles_solo": "Solo tackles",
    "rushing_20": "Runs of 20+ yards",
    "receiving_first_downs": "Catches for a first down",
    "passing_yards": "Passing yards",
    "passing_tds": "Passing touchdowns",
    "completions": "Completed passes",
    "attempts": "Pass attempts",
    "rushing_yards": "Rushing yards",
    "rushing_tds": "Rushing touchdowns",
    "carries": "Carries",
    "receiving_yards": "Receiving yards",
    "receptions": "Receptions",
    "receiving_tds": "Receiving touchdowns",
    "fg_made": "Field goals made",
    "fg_made_40_49": "Field goals made from 40–49 yards",
    "pat_made": "Extra points made",
    "def_sacks": "Sacks",
    "def_interceptions": "Interceptions",
    "punt_return_yards": "Punt return yards",
    "targets": "Receiving targets",
    "receiving_yards_after_catch": "Yards after the catch",
    "scrimmage_yards": "Yards from scrimmage",
    "touchdowns_scored": "Total touchdowns",
    "def_pass_defended": "Passes defended",
    "def_fumbles_forced": "Forced fumbles",
    "kickoff_return_yards": "Kickoff return yards",
    "rushing_first_downs": "First downs on runs",
}

# Each multiple-choice round uses a handpicked set. Alternatives should fit
# the scale and position, while putting at least one pair in a different order.
CHOICE_CURATIONS = {
    # Packers
    (2026, 'receiving_tds', 'GB'): (
        ["Tucker Kraft", "Josh Jacobs", "J. Michael Sturdivant", "Savion Williams"],
        ["Games played", "Catches of 20+ yards", "Kickoff returns"]),
    (2026, 'carries', 'GB'): (
        ["Pierre Strong", "Chris Brooks", "Savion Williams", "Tucker Kraft"],
        ["Receptions", "First downs on runs", "Receiving yards per game (rounded)"]),
    # Throwback to 2018
    (2018, 'passing_tds', 'QB'): (
        ["Andy Dalton", "Ryan Fitzpatrick", "Marcus Mariota", "Alex Smith"],
        ["Completions of 40+ yards", "Runs of 10+ yards", "Times sacked"]),
    (2018, 'receiving_tds', 'WR'): (
        ["Tyler Lockett", "Calvin Ridley", "Julio Jones", "Odell Beckham Jr."],
        ["Games with 3+ catches", "Catches of 20+ yards", "Games with 50+ receiving yards"]),
    # Brady’s Super Bowls
    (2016, 'receiving_tds', 'NE'): (
        ["Martellus Bennett", "James White", "Chris Hogan", "Julian Edelman"],
        ["Kickoff returns", "Catches of 20+ yards", "Games with 50+ receiving yards"]),
    (2016, 'sacks_suffered', 'QB'): (
        ["Ryan Fitzpatrick", "Ben Roethlisberger", "Derek Carr", "Tom Brady"],
        ["Passing touchdowns", "Passing interceptions", "Completions of 40+ yards"]),
    # Draft Night · 2021
    (2021, 'receiving_tds', 'rookies'): (
        ["Pat Freiermuth", "DeVonta Smith", "Brevin Jordan", "Rondale Moore"],
        ["Catches of 20+ yards", "Kickoff returns", "Games with 50+ receiving yards"]),
    (2021, 'passing_tds', 'rookies'): (
        ["Davis Mills", "Trevor Lawrence", "Zach Wilson", "Justin Fields"],
        ["Times sacked", "Passing interceptions", "Runs of 10+ yards"]),
    # 2026 Season Watch
    (2026, 'passing_interceptions', 'QB'): (
        ["Daniel Jones", "Drake Maye", "Josh Allen", "Jordan Love"],
        ["Runs of 10+ yards", "Passing touchdowns", "Completions of 40+ yards"]),
    (2026, 'rushing_tds', 'RB'): (
        ["Jonah Coleman", "Aaron Jones", "Saquon Barkley", "Jaylen Warren"],
        ["Games with 3+ catches", "Games with 50+ rushing yards", "Runs of 20+ yards"]),
    # Hall of Famers
    (2004, 'receiving_tds', 'WR'): (
        ["Terrell Owens", "Randy Moss", "Brandon Stokley", "Isaac Bruce"],
        ["Games played", "Games with 3+ catches", "Games with 50+ receiving yards"]),
    (2016, 'def_sacks', None): (
        ["Khalil Mack", "Aaron Donald", "Terrell Suggs", "DeMarcus Ware"],
        ["Tackles for loss", "Games played", "Games with a quarterback hit"]),
    # Run the Ball
    (2020, 'carries', 'RB'): (
        ["AJ Dillon", "James White", "Tevin Coleman", "Devine Ozigbo"],
        ["Receptions", "Receiving targets", "First downs on runs"]),
    (2020, 'rushing_20', 'RB'): (
        ["Phillip Lindsay", "James Conner", "Miles Sanders", "Leonard Fournette"],
        ["Games with 50+ rushing yards", "Games with 3+ catches", "Rushing touchdowns"]),
    # The Kicking Game
    (2023, 'pat_made', 'K'): (
        ["Daniel Carlson", "Dustin Hopkins", "Matt Prater", "Greg Zuerlein"],
        ["Field goals made", "Field goals made from 40–49 yards", "Field goals attempted"]),
    (2023, 'fg_made_40_49', 'K'): (
        ["Evan McPherson", "Brett Maher", "Jason Sanders", "Brandon Aubrey"],
        ["Field goals missed", "Field goals made from 50+ yards", "Games with 3+ field goals made"]),
    # Super Bowl Champions
    (2021, 'receiving_first_downs', 'LA'): (
        ["Darrell Henderson", "Ben Skowronek", "Sony Michel", "DeSean Jackson"],
        ["Games played", "Catches of 20+ yards", "Receiving yards per game (rounded)"]),
    (2020, 'receiving_20', 'TB'): (
        ["Rob Gronkowski", "Scott Miller", "Antonio Brown", "Leonard Fournette"],
        ["Receiving touchdowns", "Games with 3+ catches", "Games played"]),
    # ’90s Football
    (1999, 'passing_tds', 'QB'): (
        ["Doug Flutie", "Troy Aikman", "Steve McNair", "Jake Plummer"],
        ["Times sacked", "Runs of 10+ yards", "Passing interceptions"]),
    (1999, 'receptions', 'WR'): (
        ["Wayne Chrebet", "Terrence Wilkins", "David Boston", "Tim Dwight"],
        ["Catches of 20+ yards", "Catches for a first down", "Receiving yards per game (rounded)"]),
    # Draft Night · 2016
    (2016, 'rushing_20', 'rookie_RB'): (
        ["DeAndre Washington", "Jalen Richard", "Derrick Henry", "Kenneth Dixon"],
        ["Games with 50+ rushing yards", "Rushing touchdowns", "Games with 10+ carries"]),
    (2016, 'receiving_tds', 'rookie_WR'): (
        ["Michael Thomas", "Tyreek Hill", "Malcolm Mitchell", "Will Fuller"],
        ["Games played", "Catches of 20+ yards", "Kickoff returns"]),
    # Draft Night · 2017
    (2017, 'rushing_tds', 'rookie_RB'): (
        ["Aaron Jones", "Marlon Mack", "Christian McCaffrey", "Samaje Perine"],
        ["Games with 10+ carries", "Receiving touchdowns", "Games with 50+ rushing yards"]),
    (2017, 'receiving_20', 'rookie_WR'): (
        ["Kenny Golladay", "Corey Davis", "Chris Godwin Jr.", "Trent Taylor"],
        ["Receiving touchdowns", "Games played", "Games with 3+ catches"]),
    # Draft Night · 2018
    (2018, 'receiving_20', 'rookie_WR'): (
        ["Michael Gallup", "Antonio Callaway", "Christian Kirk", "Anthony Miller"],
        ["Games played", "Games with 3+ catches", "Receiving touchdowns"]),
    (2018, 'passing_tds', 'rookie_QB'): (
        ["Sam Darnold", "Josh Rosen", "Josh Allen", "Lamar Jackson"],
        ["Completions of 40+ yards", "Times sacked", "Runs of 10+ yards"]),
    # Draft Night · 2019
    (2019, 'receiving_tds', 'rookie_WR'): (
        ["A.J. Brown", "Marquise Brown", "Mecole Hardman", "Deebo Samuel Sr."],
        ["Games with 50+ receiving yards", "Catches of 20+ yards", "Games with 3+ catches"]),
    (2019, 'passing_interceptions', 'rookie_QB'): (
        ["Devlin Hodges", "Gardner Minshew", "Drew Lock", "Ryan Finley"],
        ["Games with a touchdown pass", "Completions of 40+ yards", "Runs of 10+ yards"]),
    # Draft Night · 2020
    (2020, 'rushing_20', 'rookie_RB'): (
        ["Cam Akers", "Clyde Edwards-Helaire", "AJ Dillon", "D'Andre Swift"],
        ["Games with 50+ rushing yards", "Games with 3+ catches", "Rushing touchdowns"]),
    (2020, 'receiving_tds', 'rookie_WR'): (
        ["Laviska Shenault Jr.", "CeeDee Lamb", "Jerry Jeudy", "Donovan Peoples-Jones"],
        ["Games with 50+ receiving yards", "Catches of 40+ yards", "Kickoff returns"]),
    # Draft Night · 2022
    (2022, 'passing_interceptions', 'rookie_QB'): (
        ["Kenny Pickett", "Brock Purdy", "Malik Willis", "Sam Howell"],
        ["Completions of 40+ yards", "Passing touchdowns", "Runs of 10+ yards"]),
    (2022, 'receiving_tds', 'rookie_WR'): (
        ["Christian Watson", "Chris Olave", "George Pickens", "Rashid Shaheed"],
        ["Games with 50+ receiving yards", "Catches of 40+ yards", "Kickoff returns"]),
    # Draft Night · 2023
    (2023, 'rushing_20', 'rookie_RB'): (
        ["Jahmyr Gibbs", "Keaton Mitchell", "Tyjae Spears", "Emari Demercado"],
        ["Games with 50+ rushing yards", "Games with 10+ carries", "Games with 3+ catches"]),
    (2023, 'receiving_tds', 'rookie_WR'): (
        ["Jordan Addison", "Puka Nacua", "Ronnie Bell", "Marvin Mims Jr."],
        ["Games with 50+ receiving yards", "Catches of 40+ yards", "Kickoff returns"]),
    # Draft Night · 2024
    (2024, 'receiving_20', 'rookie_WR'): (
        ["Keon Coleman", "Jalen McMillan", "Rome Odunze", "Xavier Worthy"],
        ["Games played", "Receiving touchdowns", "Games with 3+ catches"]),
    (2024, 'rushing_tds', 'rookie_RB'): (
        ["Tyrone Tracy Jr.", "Ray Davis", "Braelon Allen", "Trey Benson"],
        ["Games with 3+ catches", "Games with 50+ rushing yards", "Receiving touchdowns"]),
    # Draft Night · 2025
    (2025, 'passing_interceptions', 'rookie_QB'): (
        ["Shedeur Sanders", "Cam Ward", "Brady Cook", "Jaxson Dart"],
        ["Games with a touchdown pass", "Passing touchdowns", "Runs of 10+ yards"]),
    (2025, 'receiving_tds', 'rookie_WR'): (
        ["Isaac TeSlaa", "Tez Johnson", "Chimere Dike", "Luther Burden III"],
        ["Games with 3+ catches", "Games with 50+ receiving yards", "Catches of 20+ yards"]),
    # Draft Night · 2026
    (2026, 'receiving_tds', 'rookie_WR'): (
        ["Josh Cameron", "Omar Cooper Jr.", "Kevin Coleman Jr.", "KC Concepcion"],
        ["Games with 3+ catches", "Catches of 40+ yards", "Games with 50+ receiving yards"]),
    (2026, 'rushing_tds', 'rookie_RB'): (
        ["Emmett Johnson", "Seth McGowan", "Jeremiyah Love", "Jadarian Price"],
        ["Games with 50+ rushing yards", "Games with 10+ carries", "Games with 3+ catches"]),
}

# Each row defines the data year, metric and optional team or position filter.
EDITIONS = [
    ("Packers", [(2026,"receiving_tds","GB"), (2026,"carries","GB"), (2024,"receiving_yards","GB"), (2024,"rushing_yards","GB")], "packers"),
    ("Throwback to 2018", [(2018,"passing_tds","QB"), (2018,"receiving_tds","WR"), (2018,"rushing_yards","RB"), (2018,"receiving_yards","TE")], (2018,"passing_yards",None)),
    ("Brady’s Super Bowls", [(2016,"receiving_tds","NE"), (2016,"sacks_suffered","QB"), (2020,"receptions","TB"), (2020,"receiving_yards","TB")], "brady"),
    ("Draft Night · 2021", [(2021,"receiving_tds","rookies"), (2021,"passing_tds","rookies"), (2021,"rushing_yards","rookies"), (2021,"receptions","rookies")], ("draft", 2021)),
    ("2026 Season Watch", [(2026,"passing_interceptions","QB"), (2026,"rushing_tds","RB"), (2026,"def_interceptions",None), (2026,"receiving_yards","TE")], (2026,"receptions",None)),
    ("Hall of Famers", [(2004,"receiving_tds","WR"), (2016,"def_sacks",None), (2016,"punt_return_yards",None), (2004,"receiving_yards","WR")], "hall"),
    ("Run the Ball", [(2020,"carries","RB"), (2020,"rushing_20","RB"), (2024,"rushing_tds","QB"), (2024,"rushing_yards","QB")], (2020,"rushing_yards",None)),
    ("The Kicking Game", [(2023,"pat_made","K"), (2023,"fg_made_40_49","K"), (2024,"fg_made","K"), (2024,"pat_made","K")], (2023,"fg_made",None)),
    ("Super Bowl Champions", [(2021,"receiving_first_downs","LA"), (2020,"receiving_20","TB"), (2019,"receiving_yards","KC"), (2016,"receiving_yards","NE")], "champions"),
    ("’90s Football", [(1999,"passing_tds","QB"), (1999,"receptions","WR"), (1999,"rushing_yards","RB"), (1999,"passing_tds","QB")], "mvp"),
]


# First two rounds are handpicked. The next two use a different rookie stat.
DRAFT_EDITIONS = {
    2016: (
        ("rushing_20", "RB"),
        ("receiving_tds", "WR"),
        ("def_tackles_solo", None), ("passing_yards", "QB")),
    2017: (
        ("rushing_tds", "RB"),
        ("receiving_20", "WR"),
        ("def_interceptions", None), ("receiving_yards", "TE")),
    2018: (
        ("receiving_20", "WR"),
        ("passing_tds", "QB"),
        ("rushing_yards", "RB"), ("def_sacks", None)),
    2019: (
        ("receiving_tds", "WR"),
        ("passing_interceptions", "QB"),
        ("def_tackles_solo", None), ("rushing_yards", "RB")),
    2020: (
        ("rushing_20", "RB"),
        ("receiving_tds", "WR"),
        ("def_sacks", None), ("passing_yards", "QB")),
    2022: (
        ("passing_interceptions", "QB"),
        ("receiving_tds", "WR"),
        ("rushing_yards", "RB"), ("receiving_yards", "TE")),
    2023: (
        ("rushing_20", "RB"),
        ("receiving_tds", "WR"),
        ("def_sacks", None), ("passing_yards", "QB")),
    2024: (
        ("receiving_20", "WR"),
        ("rushing_tds", "RB"),
        ("def_tackles_solo", None), ("passing_yards", "QB")),
    2025: (
        ("passing_interceptions", "QB"),
        ("receiving_tds", "WR"),
        ("rushing_yards", "RB"), ("def_sacks", None)),
    2026: (
        ("receiving_tds", "WR"),
        ("rushing_tds", "RB"),
        ("def_tackles_solo", None), ("receiving_yards", "TE")),
}

for year, rounds_for_year in DRAFT_EDITIONS.items():
    specs = [(year, metric, f"rookie_{position}" if position else "rookies")
             for metric, position in rounds_for_year]
    EDITIONS.append((f"Draft Night · {year}", specs, ("draft", year)))

EDITION_ORDER = [
    "Draft Night · 2025", "Draft Night · 2016", "Draft Night · 2017",
    "Draft Night · 2018", "Draft Night · 2022", "Super Bowl Champions",
    "The Kicking Game", "Draft Night · 2023", "Throwback to 2018",
    "Draft Night · 2020", "Draft Night · 2021", "Brady’s Super Bowls",
    "2026 Season Watch", "Run the Ball", "Draft Night · 2026",
    "Draft Night · 2024", "Hall of Famers", "’90s Football",
    "Draft Night · 2019", "Packers",
]
editions_by_theme = {theme: edition for edition in EDITIONS for theme in [edition[0]]}
EDITIONS = [editions_by_theme[theme] for theme in EDITION_ORDER]

# Editorial changes are explicit data, shared by the builder and source audit.
REVISION_FILE = ROOT / "content/nfl-original-revisions.json"
REVISIONS = json.loads(REVISION_FILE.read_text()) if REVISION_FILE.exists() else {}
RANKING_CURATIONS = {}
EDITION_REVISIONS = {item['day']: item for item in REVISIONS.get('editions', [])}
for item in EDITION_REVISIONS.values():
    theme, specs, board = EDITIONS[item['day'] - 1]
    if theme != item['theme']:
        raise ValueError(f"Revision theme mismatch for day {item['day']}")
    specs = list(specs)
    for update in item['rounds']:
        spec = (update['season'], update['metric'], update['scope'])
        specs[update['round'] - 1] = spec
        if update['round'] <= 2:
            CHOICE_CURATIONS[spec] = (update['players'], update['alternatives'])
        if update['round'] == 4 and update.get('players'):
            RANKING_CURATIONS[spec] = update['players']
    EDITIONS[item['day'] - 1] = (item.get('newTheme', theme), specs, board)

TEAMS = "49ers,Bears,Bengals,Bills,Broncos,Browns,Buccaneers,Cardinals,Chargers,Chiefs,Colts,Commanders,Cowboys,Dolphins,Eagles,Falcons,Giants,Jaguars,Jets,Lions,Packers,Panthers,Patriots,Raiders,Rams,Ravens,Saints,Seahawks,Steelers,Texans,Titans,Vikings".split(",")
TEAM_CITIES = "San Francisco,Chicago,Cincinnati,Buffalo,Denver,Cleveland,Tampa Bay,Arizona,Los Angeles,Kansas City,Indianapolis,Washington,Dallas,Miami,Philadelphia,Atlanta,New York,Jacksonville,New York,Detroit,Green Bay,Carolina,New England,Las Vegas,Los Angeles,Baltimore,New Orleans,Seattle,Pittsburgh,Houston,Tennessee,Minnesota".split(",")

def key(value):
    value = unicodedata.normalize("NFKD", value.lower()).replace("’", "").replace("'", "")
    return re.sub(r"[^a-z0-9]+", " ", value).strip()

def read_csv(path):
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))

def augment_stats(rows):
    for row in rows:
        row['scrimmage_yards'] = str(number(row['rushing_yards']) + number(row['receiving_yards']))
        row['touchdowns_scored'] = str(number(row['rushing_tds']) + number(row['receiving_tds']))
    return rows

def load(directory, season):
    rows = augment_stats(read_csv(directory / f"{season}.csv"))
    if season == 2026:
        rows = [row for row in rows if row["season_type"] == "REG" and int(row["week"]) <= WEEK]
    if not rows:
        raise ValueError(f"No player data for {season}")
    return rows

def load_team_logos(directory):
    return {
        row["team_abbr"]: {"name": row["team_name"], "logo": row["team_logo_espn"]}
        for row in read_csv(directory / "team-logos.csv")
        if row["team_logo_espn"].startswith("https://a.espncdn.com/i/teamlogos/nfl/")
    }

def load_player_teams(weekly_data, logos):
    aliases = {"JAC": "JAX", "WSH": "WAS"}
    teams = {}
    for season, weekly in weekly_data.items():
        by_player = defaultdict(set)
        for row in weekly:
            player_id, team = row["player_id"], row["team"]
            if player_id and team and row["season_type"] == "REG":
                by_player[player_id].add(aliases.get(team, team))
        teams[season] = {
            player_id: {team: logos[team] for team in sorted(codes) if team in logos}
            for player_id, codes in by_player.items()
        }
    return teams

def number(value):
    if value in ("", "NA", None):
        return 0
    return float(value)

class PlayerTotal(NamedTuple):
    name: str
    value: float
    player_id: str


def counts(data, metric, group=None):
    totals = Counter()
    names = {}
    for row in data:
        player_id, name = row["player_id"], row["player_display_name"]
        if not player_id or not name:
            continue
        if group and group not in (row["position"], row.get("team")):
            continue
        names[player_id] = name
        totals[player_id] += (1 if metric == "games" and "games" not in row else number(row.get(metric)))
    players = (PlayerTotal(names[player_id], value, player_id)
               for player_id, value in totals.items() if value > 0)
    return sorted(players, key=lambda player: (-player.value, player.name, player.player_id))


def player_figures(players):
    return [(player.name, player.value) for player in players]


def rows(values):
    return [["", name, f"{value:,.1f}" if value % 1 else f"{int(value):,}"] for name, value in values]

def question(kind, answer, values, year, source, attribution, detail, **extra):
    return dict(type=kind, answer=answer, rows=rows(values), year=year, source=source, attribution=attribution,
                detail=detail, options=[], **extra)

def stat(data, weekly_data, player_teams, rookies, spec, kind, board_limit=7, ranking_names=None):
    season, metric, group = spec
    team_scope = group if group in TEAM_SCOPES else None
    position = group.removeprefix("rookie_") if group and group.startswith("rookie_") else None
    if group == "rookies" or position:
        eligible = [row for row in data[season] if row["player_id"] in rookies[season]]
        values = counts(eligible, metric, position)
    elif group in {'hall', 'hall_WR'}:
        eligible_ids = {player['playerId'] for player in REVISIONS['hallEligibility']['players']}
        eligible = [row for row in data[season] if row['player_id'] in eligible_ids]
        values = counts(eligible, metric, 'WR' if group == 'hall_WR' else None)
    elif team_scope:
        values = counts(weekly_data[season], metric, group)
    else:
        values = counts(data[season], metric, group)
    corrections = [item for item in REVISIONS.get('officialCorrections', [])
                   if item['season'] == season and item['metric'] == metric]
    for correction in corrections:
        matches = [player for player in values if player.player_id == correction['playerId']]
        if matches:
            if matches[0].value != correction['snapshotValue']:
                raise ValueError(f'Official correction needs review: {correction}')
            values = [player._replace(value=float(correction['officialValue'])) if player.player_id == correction['playerId'] else player for player in values]
    values.sort(key=lambda player: (-player.value, player.name, player.player_id))
    metric_name = METRICS[metric]
    group_name = {"QB": "Quarterbacks", "RB": "Running backs", "WR": "Wide receivers", "TE": "Tight ends",
                  "K": "Kickers", "GB":"Green Bay Packers", "NE":"New England Patriots",
                  "TB":"Tampa Bay Buccaneers", "KC":"Kansas City Chiefs", "LA":"Los Angeles Rams", "rookies":"Rookies"}.get(group, "All NFL players")
    if position:
        group_name = {"QB": "Rookie quarterbacks", "WR": "Rookie wide receivers", "RB": "Rookie running backs",
                      "TE": "Rookie tight ends"}[position]
    if team_scope:
        group_name = "St. Louis Rams" if team_scope == "LA" and season == 1999 else TEAM_SCOPES[team_scope]
    if group in {'hall', 'hall_WR'}:
        group_name = 'Hall of Fame WRs' if group == 'hall_WR' else 'Hall of Famers'
    span = f"{season} regular season{'s' if isinstance(season, str) and '–' in season else ''}" + (f" through Week {WEEK}" if season == 2026 else "")
    note = f"{group_name} · {span}"
    if kind == "choice":
        names, wrong = CHOICE_CURATIONS[spec]
        by_name = defaultdict(list)
        for player in values:
            by_name[player.name].append(player)
        if any(len(by_name[name]) != 1 for name in names):
            raise ValueError(f"Missing or ambiguous players for {spec}: {[name for name in names if len(by_name[name]) != 1]}")
        selected = sorted((by_name[name][0] for name in names), key=lambda player: -player.value)
        q = question(kind, metric_name, player_figures(selected), season, ARCHIVE, "nflverse", note, questionNote=note)
        q["options"] = [metric_name, *wrong]
    elif kind == "odd-one-out":
        fifth = values[4].value
        leaders = values[:5]
        index = next(i for i in range(5, len(values)) if values[i].value < fifth)
        odd = values[min(index + 2, len(values) - 1)]
        selected = [*leaders, odd]
        rank = 1 + sum(player.value > odd.value for player in values)
        q = question(kind, metric_name, player_figures(leaders), season, ARCHIVE, "nflverse", note, questionNote=note,
                     entityPlural="players", oddThreshold=rows([("", fifth)])[0][2],
                     oddOut=dict(country=odd.name, flag="", value=rows(player_figures([odd]))[0][2], rank=rank))
        for row, player in zip(q["rows"], leaders):
            row.append(1 + sum(other.value > player.value for other in values))
    elif kind == "ranking":
        ranking_names = ranking_names or RANKING_CURATIONS.get(spec)
        shortlist = []
        for entry in values:
            if all(other.value != entry.value for other in shortlist):
                shortlist.append(entry)
            if len(shortlist) == 6:
                break
        if len(shortlist) < 4:
            raise ValueError(f"Not enough distinct ranking values: {spec}")
        selected = shortlist[:2] + shortlist[-2:]
        if ranking_names:
            matches = {name: [player for player in values if player.name == name] for name in ranking_names}
            if len(matches) != 4 or any(len(players) != 1 for players in matches.values()):
                raise ValueError(f'Missing or ambiguous curated ranking players: {spec}')
            selected = sorted((players[0] for players in matches.values()), key=lambda player: -player.value)
            if len({player.value for player in selected}) != 4:
                raise ValueError(f'Tied curated ranking: {spec}')
        q = question(kind, metric_name, player_figures(selected), season, ARCHIVE, "nflverse", note,
                     questionNote=group_name, rankingTitle=f"{metric_name} · {span}", order=[0,1,2,3])
    else:
        limit = board_limit or next((size for size in range(7, min(10, len(values)) + 1)
                                    if size == len(values) or values[size - 1].value > values[size].value), None)
        if not limit or len(values) < limit:
            raise ValueError(f"No fair top 7–10 board cutoff: {spec}")
        board = selected = values[:limit]
        if len(values) > limit and values[limit - 1].value == values[limit].value:
            raise ValueError(f"Tie at board cutoff: {spec} {values[:9]}")
        count_word = {7: "seven", 8: "eight", 9: "nine", 10: "ten"}[limit]
        if metric == "fg_made":
            prompt = f"{count_word.capitalize()} kickers made at least {int(board[-1].value)} field goals in the {span}. Name them."
        elif season == 2026:
            prompt = f"Name the {count_word} players with the most {metric_name.lower()} through Week {WEEK} of the 2026 regular season."
        else:
            prompt = f"Name the {count_word} players with the most {metric_name.lower()} in the {span}."
        q = question(kind, f"{span.capitalize()} {metric_name.lower()} leaders", player_figures(board), season, ARCHIVE,
                     "nflverse", note, prompt=prompt, boardLimit=limit)
        for row, player in zip(q["rows"], board):
            row.append(1 + sum(other.value > player.value for other in board))
    if len({player.name for player in selected}) != len(selected):
        raise ValueError(f"Two selected players share a name for {spec}")
    teams = player_teams[season]
    q["teamsByPlayer"] = {}
    for player in sorted(selected, key=lambda player: player.name):
        marks = teams.get(player.player_id, {})
        if team_scope:
            marks = {team: mark for team, mark in marks.items() if team == team_scope}
        if not marks:
            raise ValueError(f"No team logo for {player.name} ({player.player_id}) in {season}")
        q["teamsByPlayer"][player.name] = list(marks.values())
    if group in {'hall', 'hall_WR'}:
        q['eligibilityPlayerIds'] = sorted(eligible_ids)
        q['additionalSources'] = [{'label': 'Hall of Fame inductees', 'url': REVISIONS['hallEligibility']['source']}]
    used_corrections = [item for item in corrections if item['playerId'] in {player.player_id for player in selected}]
    if used_corrections:
        q['source'] = used_corrections[0]['source']
        q['attribution'] = 'NFL'
        q['officialCorrections'] = used_corrections
        q['additionalSources'] = [{'label': 'nflverse team data', 'url': ARCHIVE}]
    return q

def manual_board(which, data):
    if which == "packers":
        love = dict(player_figures(counts(data[2026], "passing_yards", "GB")))["Jordan Love"]
        entries = [("Brett Favre",61655),("Aaron Rodgers",59055),("Bart Starr",24718),("Lynn Dickey",21369),
                   ("Jordan Love",8154 + 3381 + love),("Tobin Rote",11535),("Don Majkowski",10870)]
        return question("country-board", "Packers career passing yards", sorted(entries,key=lambda item:-item[1]),
                        2026, PACKERS, "Packers media guide", f"Green Bay regular-season totals through Week {WEEK} of 2026. Jordan Love’s total adds the 2025 Packers and 2026 nflverse season figures to the 2025 media guide baseline.",
                        prompt=f"Name Green Bay’s seven career passing-yard leaders through Week {WEEK} of 2026.", boardLimit=7,
                        additionalSources=[{"label":"Packers 2025 passing stats","url":"https://www.packers.com/team/stats/2025/reg"},{"label":"nflverse 2026 stats","url":ARCHIVE}])
    label, prompt, year, source, attribution, names = {
        "brady": ("Tom Brady’s Super Bowl wins", "Name the seven franchises Tom Brady beat in a Super Bowl.", 2020, RECORDS, "NFL Record & Fact Book", "Rams,Panthers,Eagles,Seahawks,Falcons,Chiefs"),
        "hall": ("Pro Football Hall of Fame class of 2024", "Name the seven players in the Pro Football Hall of Fame’s Class of 2024.", 2024, HALL, "Pro Football Hall of Fame", "Dwight Freeney,Randy Gradishar,Devin Hester,Andre Johnson,Steve McMichael,Julius Peppers,Patrick Willis"),
        "champions": ("Super Bowl champions, 2013–2021", "Name the seven franchises that won a Super Bowl from the 2013 through 2021 NFL seasons.", 2021, RECORDS, "NFL Record & Fact Book", "Seahawks,Patriots,Broncos,Eagles,Chiefs,Buccaneers,Rams"),
        "mvp": ("Super Bowl MVPs of the 1991–1997 seasons", "Name the seven Super Bowl MVPs for the 1991 through 1997 NFL seasons.", 1997, RECORDS, "NFL Record & Fact Book", "Mark Rypien,Troy Aikman,Emmitt Smith,Steve Young,Larry Brown,Desmond Howard,Terrell Davis")
    }[which]
    names = names.split(",")
    return question("country-board", label, [(name, i + 1) for i, name in enumerate(names)],
                    year, source, attribution, "The board accepts answers in any order.", prompt=prompt,
                    boardLimit=len(names), hideBoardValues=True, unrankedBoard=which in {"hall","brady","champions"})


def draft_board(year, picks, logos):
    top_seven = sorted((row for row in picks if row["season"] == str(year) and int(row["pick"]) <= 7),
                       key=lambda row: int(row["pick"]))
    if [int(row["pick"]) for row in top_seven] != list(range(1, 8)):
        raise ValueError(f"Expected exactly picks 1–7 in the {year} draft")
    teams = {"SDG": "SD", "SFO": "SF", "TAM": "TB", "NWE": "NE", "LVR": "LV", "KAN": "KC"}
    display_names = {"Will Anderson": "Will Anderson Jr.", "Paris Johnson": "Paris Johnson Jr."}
    entries = [(display_names.get(row["pfr_player_name"], row["pfr_player_name"]), int(row["pick"])) for row in top_seven]
    hints = []
    for row in top_seven:
        code = teams.get(row["team"], row["team"])
        mark = logos[code]
        hints.append({**mark, "name": "Washington"} if year == 2020 and code == "WAS" else mark)
    return question("country-board", f"First seven picks in the {year} draft", entries,
                    year, DRAFT_SOURCE.format(year=year), "NFL draft tracker",
                    "The logos show the teams that made each selection. The board accepts answers in any order.",
                    prompt=f"Name the first seven players picked in the {year} NFL Draft.",
                    boardLimit=7, hideBoardValues=True, boardTeamHints=[[team] for team in hints],
                    additionalSources=[{"label":"nflverse draft results","url":DRAFT_DATA}])

def add_player_board_hints(board, logos):
    if board.get("boardTeamHints"):
        return
    # For awards, use one verified career team or the team the player won with.
    award_teams = {
        "Pro Football Hall of Fame class of 2024": ("IND", "DEN", "CHI", "HOU", "CHI", "CAR", "SF"),
        "Super Bowl MVPs of the 1991–1997 seasons": ("WAS", "DAL", "DAL", "SF", "DAL", "GB", "DEN"),
    }
    team_codes = award_teams.get(board["answer"])
    if team_codes:
        board["boardTeamHints"] = [[{**logos[code], "name": "Washington"} if code == "WAS" else logos[code]]
                                   for code in team_codes]
        board["boardHintNote"] = ("Logos show a team each Hall of Famer played for."
                                 if board["answer"].startswith("Pro Football")
                                 else "Logos show the teams the MVPs played for in those Super Bowls.")
    elif board.get("teamsByPlayer"):
        board["boardTeamHints"] = [board["teamsByPlayer"].get(row[1], []) for row in board["rows"]]
        board["boardHintNote"] = "Logos show the teams each player played for that season."


def board_context(board, spec):
    """Describe the actual set: draft order, an unordered set, or stat leaders."""
    if isinstance(spec, tuple) and spec[0] == "draft":
        return f"First 7 draft picks · {spec[1]}"
    if isinstance(spec, tuple):
        season, metric, _ = spec
        period = f"{season} regular season" + (f" through Week {WEEK}" if season == 2026 else "")
        return f"Top {board['boardLimit']} · {METRICS[metric]} · {period}"
    return {
        "brady": "Teams Brady beat in a Super Bowl",
        "champions": "Super Bowl winners · 2013–2021 seasons",
        "hall": "Hall of Fame · Class of 2024",
        "mvp": "Super Bowl MVPs · 1991–1997 seasons",
        "packers": f"Packers career passing yards · Through Week {WEEK}, 2026",
    }[spec]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshots", type=Path, help="Directory with nflverse player-stat CSVs named by season")
    args = parser.parse_args()
    data = {season:load(args.snapshots,season) for season in {item[0] for _, specs, _ in EDITIONS for item in specs}}
    weekly_data = {
        season: rows if season == 2026 else augment_stats([
            row for row in read_csv(args.snapshots / f"week-{season}.csv") if row["season_type"] == "REG"
        ])
        for season, rows in data.items()
    }
    if 2013 in weekly_data:
        season_rows = weekly_data[2013]
        team_games = defaultdict(set)
        for row in season_rows:
            team_games[row['team']].add(row['game_id'])
        if len({row['game_id'] for row in season_rows}) != 256 or len(team_games) != 32 or any(len(games) != 16 for games in team_games.values()):
            raise ValueError('Incomplete 2013 source coverage')
    logos = load_team_logos(args.snapshots)
    player_teams = load_player_teams(weekly_data, logos)
    rookies = defaultdict(set)
    for row in read_csv(args.snapshots / "player-metadata.csv"):
        year = row["rookie_season"]
        if year.isdecimal() and row["gsis_id"]:
            rookies[int(year)].add(row["gsis_id"])
    picks = read_csv(args.snapshots / "draft-picks.csv")
    all_players = set()
    for snapshot in data.values():
        for metric in ("passing_yards", "rushing_yards", "receiving_yards", "fg_made", "def_sacks", "def_interceptions"):
            all_players.update(player.name for player in counts(snapshot, metric)[:100])
    manual = [manual_board(board,data) for _,_,board in EDITIONS if isinstance(board,str)]
    all_players.update(row[1] for board in manual if board["rows"][0][1] not in TEAMS for row in board["rows"])
    output = ROOT / "dist" / "nfl"
    output.mkdir(parents=True,exist_ok=True)
    pending = {output / "pilot.json": json.dumps([theme for theme,_,_ in EDITIONS],ensure_ascii=False)+"\n"}
    for day,(theme,specs,board) in enumerate(EDITIONS,1):
        questions = [stat(data,weekly_data,player_teams,rookies,spec,kind) for spec,kind in zip(specs,["choice","choice","odd-one-out","ranking"])]
        if board[0] == "draft":
            final = draft_board(board[1], picks, logos)
        elif isinstance(board, str):
            final = manual_board(board, data)
        else:
            final = stat(data, weekly_data, player_teams, rookies, board, "country-board", board_limit=EDITION_REVISIONS.get(day, {}).get('boardLimit', 7))
        add_player_board_hints(final, logos)
        final["boardTitle"] = board_context(final, board)
        questions.append(final)
        if final["rows"][0][1] not in TEAMS:
            all_players.update(row[1] for row in final["rows"])
        teams = final["rows"][0][1] in TEAMS
        aliases = (dict(zip((key(f"{city} {team}") for city,team in zip(TEAM_CITIES,TEAMS)),map(key,TEAMS))) if teams else {})
        aliases.update({"st louis rams":"rams","tampa bay":"buccaneers","bucs":"buccaneers"} if teams else
                       {"big ben":"ben roethlisberger","terrell davis td":"terrell davis","aj brown":"a j brown","dj moore":"dj moore","jsn":"jaxon smith njigba"})
        if board[0] == "draft":
            aliases.update({"will anderson": "will anderson jr", "paris johnson": "paris johnson jr",
                            "j c latham": "jc latham", "derek stingley": "derek stingley jr",
                            "marvin harrison": "marvin harrison jr"})
            if board[1] == 2019:
                aliases["josh allen"] = "josh hines allen"
            if board[1] == 2017:
                aliases["mitch trubisky"] = "mitchell trubisky"
        revision = EDITION_REVISIONS.get(day, {}).get('revision', 5 if theme in {"Super Bowl Champions", "The Kicking Game"} else 4)
        payload = dict(revision=revision, theme=theme, entity="team" if teams else "player", questions=questions,
                       aliases=aliases)
        pending[output / f"day-{day}.json"] = json.dumps(payload,ensure_ascii=False,indent=2)+"\n"
    pending[output / "players.json"] = json.dumps(sorted(all_players),ensure_ascii=False)+"\n"
    pending[output / "teams.json"] = json.dumps(TEAMS,ensure_ascii=False)+"\n"
    for name, expected in REVISIONS.get('preservedEditions', {}).items():
        if hashlib.sha256(pending[output / name].encode()).hexdigest() != expected:
            raise ValueError(f'Refusing to change published edition {name}')
    for path, content in pending.items():
        # Preserve published bytes when only JSON key order differs on rebuild.
        if path.exists() and json.loads(path.read_text()) == json.loads(content):
            continue
        path.write_text(content)

if __name__ == "__main__":
    main()
