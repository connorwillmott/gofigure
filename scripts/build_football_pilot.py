"""Build the Football pilot from nflverse regular-season and weekly player CSV files."""
import argparse
import csv
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = "https://github.com/nflverse/nflverse-data/releases/tag/stats_player"
RECORDS = "https://static.clubs.nfl.com/image/upload/patriots/fvc6qgwyqlztq1muztpi.pdf"
PACKERS = "https://static.www.nfl.com/league/apps/league-site/media-guides/2025/GB.pdf"
DRAFT = "https://www.nfl.com/draft/tracker/2021/rounds/1"
HALL = "https://www.profootballhof.com/news/pro-football-hall-of-fame-to-enshrine-seven-in-class-of-2024"
WEEK = 11

METRICS = {
    "passing_yards": ("Passing yards", ["Rushing yards", "Receiving yards", "Punt yards"]),
    "passing_tds": ("Passing touchdowns", ["Times sacked", "Rushing touchdowns", "Passing interceptions"]),
    "completions": ("Completed passes", ["Pass attempts", "Carries", "Receptions"]),
    "attempts": ("Pass attempts", ["Completed passes", "Carries", "Receiving targets"]),
    "rushing_yards": ("Rushing yards", ["Receiving yards", "Kickoff return yards", "Passing yards"]),
    "rushing_tds": ("Rushing touchdowns", ["Receiving touchdowns", "Games played", "Runs of 20+ yards"]),
    "carries": ("Carries", ["Receptions", "Completed passes", "Receiving targets"]),
    "receiving_yards": ("Receiving yards", ["Rushing yards", "Kickoff return yards", "Passing yards"]),
    "receptions": ("Receptions", ["Receiving targets", "Carries", "Completed passes"]),
    "receiving_tds": ("Receiving touchdowns", ["Rushing touchdowns", "Games played", "Catches of 40+ yards"]),
    "fg_made": ("Field goals made", ["Extra points made", "Points scored", "Kickoffs"]),
    "fg_made_40_49": ("Field goals made from 40–49 yards", ["Missed extra points", "Kickoffs out of bounds", "Field goals made from 50+ yards"]),
    "pat_made": ("Extra points made", ["Field goals made", "Touchbacks on kickoffs", "Punts inside the 20"]),
    "def_sacks": ("Sacks", ["Interceptions", "Forced fumbles", "Solo tackles"]),
    "def_interceptions": ("Interceptions", ["Forced fumbles", "Defensive touchdowns", "Fumble recoveries"]),
    "punt_return_yards": ("Punt return yards", ["Receiving yards", "Rushing yards", "Kickoff return yards"]),
}

# Each row defines the data year, metric and optional team or position filter.
EDITIONS = [
    ("Packers", [(2026,"receiving_yards","GB"), (2026,"carries","GB"), (2024,"receptions","GB"), (2024,"rushing_yards","GB")], "packers"),
    ("Throwback to 2018", [(2018,"passing_tds","QB"), (2018,"receptions","WR"), (2018,"rushing_yards","RB"), (2018,"receiving_yards","TE")], (2018,"passing_yards",None)),
    ("Brady’s Super Bowls", [(2016,"receiving_yards","NE"), (2016,"passing_tds","QB"), (2020,"receptions","TB"), (2020,"receiving_yards","TB")], "brady"),
    ("Draft Night", [(2021,"receiving_yards","rookies"), (2021,"passing_tds","rookies"), (2021,"rushing_yards","rookies"), (2021,"receptions","rookies")], "draft"),
    ("2026 Season Watch", [(2026,"passing_yards","QB"), (2026,"rushing_tds","RB"), (2026,"def_interceptions",None), (2026,"receiving_yards","TE")], (2026,"receptions",None)),
    ("Hall of Famers", [(2004,"receiving_tds","WR"), (2016,"def_sacks",None), (2016,"punt_return_yards",None), (2004,"receiving_yards","WR")], "hall"),
    ("Run the Ball", [(2020,"carries","RB"), (2020,"rushing_tds","RB"), (2024,"rushing_tds","QB"), (2024,"rushing_yards","QB")], (2020,"rushing_yards",None)),
    ("The Kicking Game", [(2023,"pat_made","K"), (2023,"fg_made_40_49","K"), (2024,"fg_made","K"), (2024,"pat_made","K")], (2023,"fg_made",None)),
    ("Super Bowl Champions", [(2021,"receptions","LA"), (2020,"receiving_tds","TB"), (2020,"receiving_yards","KC"), (2016,"receiving_yards","NE")], "champions"),
    ("’90s Football", [(1999,"passing_yards","QB"), (1999,"receiving_yards","WR"), (1999,"rushing_yards","RB"), (1999,"passing_tds","QB")], "mvp"),
]

TEAMS = "49ers,Bears,Bengals,Bills,Broncos,Browns,Buccaneers,Cardinals,Chargers,Chiefs,Colts,Commanders,Cowboys,Dolphins,Eagles,Falcons,Giants,Jaguars,Jets,Lions,Packers,Panthers,Patriots,Raiders,Rams,Ravens,Saints,Seahawks,Steelers,Texans,Titans,Vikings".split(",")
TEAM_CITIES = "San Francisco,Chicago,Cincinnati,Buffalo,Denver,Cleveland,Tampa Bay,Arizona,Los Angeles,Kansas City,Indianapolis,Washington,Dallas,Miami,Philadelphia,Atlanta,New York,Jacksonville,New York,Detroit,Green Bay,Carolina,New England,Las Vegas,Los Angeles,Baltimore,New Orleans,Seattle,Pittsburgh,Houston,Tennessee,Minnesota".split(",")
ROOKIES = set("Trevor Lawrence,Zach Wilson,Trey Lance,Kyle Pitts,Ja'Marr Chase,Jaylen Waddle,Penei Sewell,DeVonta Smith,Mac Jones,Justin Fields,Davis Mills,Najee Harris,Travis Etienne,Javonte Williams,Michael Carter,Elijah Mitchell,Khalil Herbert,Rhamondre Stevenson,Amon-Ra St. Brown,Rashod Bateman,Elijah Moore,Rondale Moore,Kadarius Toney,Nico Collins,Pat Freiermuth,Chuba Hubbard,Kenneth Gainwell,Demetric Felton,Jermar Jefferson,Larry Rountree III,Chris Evans,Kene Nwangwu,Jaret Patterson".split(","))

def key(value):
    value = unicodedata.normalize("NFKD", value.lower()).replace("’", "").replace("'", "")
    return re.sub(r"[^a-z0-9]+", " ", value).strip()

def load(directory, season):
    with (directory / f"{season}.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    if season == 2026:
        rows = [row for row in rows if row["season_type"] == "REG" and int(row["week"]) <= WEEK]
    if not rows:
        raise ValueError(f"No player data for {season}")
    return rows

def number(value):
    if value in ("", "NA", None):
        return 0
    return float(value)

def counts(data, metric, group=None):
    totals = Counter()
    for row in data:
        name = row["player_display_name"]
        if not name:
            continue
        if group == "rookies" and name not in ROOKIES:
            continue
        if group and group != "rookies" and group not in (row["position"], row.get("team", row.get("recent_team"))):
            continue
        totals[name] += number(row.get(metric))
    return sorted(((name, value) for name, value in totals.items() if value > 0), key=lambda pair: (-pair[1], pair[0]))

def rows(values):
    return [["", name, f"{value:,.1f}" if value % 1 else f"{int(value):,}"] for name, value in values]

def question(kind, answer, values, year, source, attribution, detail, **extra):
    return dict(type=kind, answer=answer, rows=rows(values), year=year, source=source, attribution=attribution,
                detail=detail, options=[], **extra)

def stat(data, spec, kind):
    season, metric, group = spec
    values = counts(data[season], metric, group)
    metric_name, wrong = METRICS[metric]
    group_name = {"QB": "Quarterbacks", "RB": "Running backs", "WR": "Wide receivers", "TE": "Tight ends",
                  "K": "Kickers", "GB":"Green Bay Packers", "NE":"New England Patriots",
                  "TB":"Tampa Bay Buccaneers", "KC":"Kansas City Chiefs", "LA":"Los Angeles Rams", "rookies":"2021 rookies"}.get(group, "All NFL players")
    span = f"{season} regular season" + (f" through Week {WEEK}" if season == 2026 else "")
    note = f"{group_name} · {span}"
    if kind == "choice":
        indices = (0, 2, 4, 6) if len(values) >= 7 else range(min(4, len(values)))
        sample = [values[i] for i in indices]
        if len(sample) != 4:
            raise ValueError(f"Not enough choices for {spec}")
        q = question(kind, metric_name, sample, season, ARCHIVE, "nflverse", note, questionNote=note)
        q["options"] = [metric_name, *wrong]
    elif kind == "odd-one-out":
        fifth = values[4][1]
        leaders = values[:5]
        index = next(i for i in range(5, len(values)) if values[i][1] < fifth)
        name, value = values[min(index + 2, len(values) - 1)]
        rank = 1 + sum(total > value for _, total in values)
        q = question(kind, metric_name, leaders, season, ARCHIVE, "nflverse", note, questionNote=note,
                     entityPlural="players", oddThreshold=rows([("", fifth)])[0][2], oddOut=dict(country=name, flag="", value=rows([(name,value)])[0][2], rank=rank))
        for row, (_, total) in zip(q["rows"], leaders):
            row.append(1 + sum(value > total for _, value in values))
    elif kind == "ranking":
        shortlist = []
        for entry in values:
            if all(other[1] != entry[1] for other in shortlist):
                shortlist.append(entry)
            if len(shortlist) == 6:
                break
        if len(shortlist) < 4:
            raise ValueError(f"Not enough distinct ranking values: {spec}")
        selected = shortlist[:2] + shortlist[-2:]
        q = question(kind, metric_name, selected, season, ARCHIVE, "nflverse", note, questionNote=note, order=[0,1,2,3])
    else:
        board = values[:7]
        if values[6][1] == values[7][1]:
            raise ValueError(f"Tie at board cutoff: {spec} {values[:9]}")
        if metric == "fg_made":
            prompt = f"Seven kickers made at least {int(board[-1][1])} field goals in the {span}. Name them."
        elif season == 2026:
            prompt = f"Name the seven players with the most {metric_name.lower()} through Week {WEEK} of the 2026 regular season."
        else:
            prompt = f"Name the seven players with the most {metric_name.lower()} in the {span}."
        q = question(kind, f"{span.capitalize()} {metric_name.lower()} leaders", board, season, ARCHIVE,
                     "nflverse", note, prompt=prompt, boardLimit=7)
        for row, (_, total) in zip(q["rows"], board):
            row.append(1 + sum(value > total for _, value in board))
    return q

def manual_board(which, data):
    if which == "packers":
        love = dict(counts(data[2026], "passing_yards", "GB"))["Jordan Love"]
        entries = [("Brett Favre",61655),("Aaron Rodgers",59055),("Bart Starr",24718),("Lynn Dickey",21369),
                   ("Jordan Love",8154 + 3381 + love),("Tobin Rote",11535),("Don Majkowski",10870)]
        return question("country-board", "Packers career passing yards", sorted(entries,key=lambda item:-item[1]),
                        2026, PACKERS, "Packers media guide", f"Green Bay regular-season totals through Week {WEEK} of 2026. Jordan Love’s total adds the 2025 Packers and 2026 nflverse season figures to the 2025 media guide baseline.",
                        prompt=f"Name Green Bay’s seven career passing-yard leaders through Week {WEEK} of 2026.", boardLimit=7,
                        additionalSources=[{"label":"Packers 2025 passing stats","url":"https://www.packers.com/team/stats/2025/reg"},{"label":"nflverse 2026 stats","url":ARCHIVE}])
    label, prompt, year, source, attribution, names = {
        "brady": ("Tom Brady’s Super Bowl wins", "Name the six franchises Tom Brady beat in a Super Bowl.", 2020, RECORDS, "NFL Record & Fact Book", "Rams,Panthers,Eagles,Seahawks,Falcons,Chiefs"),
        "draft": ("First seven picks in the 2021 draft", "Name the first seven players picked in the 2021 NFL Draft.", 2021, DRAFT, "NFL draft tracker", "Trevor Lawrence,Zach Wilson,Trey Lance,Kyle Pitts,Ja'Marr Chase,Jaylen Waddle,Penei Sewell"),
        "hall": ("Pro Football Hall of Fame class of 2024", "Name the seven players in the Pro Football Hall of Fame’s Class of 2024.", 2024, HALL, "Pro Football Hall of Fame", "Dwight Freeney,Randy Gradishar,Devin Hester,Andre Johnson,Steve McMichael,Julius Peppers,Patrick Willis"),
        "champions": ("Super Bowl champions, 2014–2021", "Name the six franchises that won a Super Bowl from the 2014 through 2021 NFL seasons.", 2021, RECORDS, "NFL Record & Fact Book", "Patriots,Broncos,Eagles,Chiefs,Buccaneers,Rams"),
        "mvp": ("Super Bowl MVPs of the 1991–1997 seasons", "Name the seven Super Bowl MVPs for the 1991 through 1997 NFL seasons.", 1997, RECORDS, "NFL Record & Fact Book", "Mark Rypien,Troy Aikman,Emmitt Smith,Steve Young,Larry Brown,Desmond Howard,Terrell Davis")
    }[which]
    names = names.split(",")
    return question("country-board", label, [(name, i + 1) for i, name in enumerate(names)],
                    year, source, attribution, "The board accepts answers in any order.", prompt=prompt,
                    boardLimit=len(names), hideBoardValues=True, unrankedBoard=which in {"hall","brady","champions"})

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshots", type=Path, help="Directory with nflverse player-stat CSVs named by season")
    args = parser.parse_args()
    data = {season:load(args.snapshots,season) for season in {item[0] for _, specs, _ in EDITIONS for item in specs}}
    all_players = set()
    for snapshot in data.values():
        for metric in ("passing_yards", "rushing_yards", "receiving_yards", "fg_made", "def_sacks", "def_interceptions"):
            all_players.update(name for name, _ in counts(snapshot, metric)[:100])
    manual = [manual_board(board,data) for _,_,board in EDITIONS if isinstance(board,str)]
    all_players.update(row[1] for board in manual if board["rows"][0][1] not in TEAMS for row in board["rows"])
    output = ROOT / "dist" / "nfl"
    output.mkdir(parents=True,exist_ok=True)
    (output / "pilot.json").write_text(json.dumps([theme for theme,_,_ in EDITIONS],ensure_ascii=False)+"\n")
    for day,(theme,specs,board) in enumerate(EDITIONS,1):
        questions = [stat(data,spec,kind) for spec,kind in zip(specs,["choice","choice","odd-one-out","ranking"])]
        final = manual_board(board,data) if isinstance(board,str) else stat(data,board,"country-board")
        questions.append(final)
        if final["rows"][0][1] not in TEAMS:
            all_players.update(row[1] for row in final["rows"])
        teams = final["rows"][0][1] in TEAMS
        aliases = (dict(zip((key(f"{city} {team}") for city,team in zip(TEAM_CITIES,TEAMS)),map(key,TEAMS))) if teams else {})
        aliases.update({"st louis rams":"rams","tampa bay":"buccaneers","bucs":"buccaneers"} if teams else
                       {"big ben":"ben roethlisberger","terrell davis td":"terrell davis","aj brown":"a j brown","dj moore":"dj moore","jsn":"jaxon smith njigba"})
        payload = dict(theme=theme, entity="team" if teams else "player", questions=questions,
                       aliases=aliases)
        (output / f"day-{day}.json").write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    (output/"players.json").write_text(json.dumps(sorted(all_players),ensure_ascii=False)+"\n")
    (output/"teams.json").write_text(json.dumps(TEAMS,ensure_ascii=False)+"\n")

if __name__ == "__main__":
    main()
