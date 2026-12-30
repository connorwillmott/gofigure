FIELDS = {
    "scrimmage_yards": "Rushing + receiving yards",
    "games": "Games played",
    "completions": "Completed passes",
    "attempts": "Pass attempts",
    "passing_yards": "Passing yards",
    "passing_tds": "Passing touchdowns",
    "passing_interceptions": "Passing interceptions",
    "sacks_suffered": "Times sacked",
    "carries": "Carries",
    "rushing_yards": "Rushing yards",
    "rushing_tds": "Rushing touchdowns",
    "receptions": "Receptions",
    "targets": "Receiving targets",
    "receiving_yards": "Receiving yards",
    "receiving_tds": "Receiving touchdowns",
    "receiving_yards_after_catch": "Yards after the catch",
    "rushing_first_downs": "First downs on runs",
    "receiving_first_downs": "First downs on catches",
    "def_sacks": "Sacks",
    "def_interceptions": "Defensive interceptions",
    "def_fumbles_forced": "Forced fumbles",
    "def_tackles_solo": "Solo tackles",
    "fg_made": "Field goals made",
    "pat_made": "Extra points made",
    "pt_att": "Punts",
    "kickoff_return_yards": "Kickoff return yards",
    "punt_return_yards": "Punt return yards",
}
TEAM = {
    "49ers": "SF",
    "Bears": "CHI",
    "Bengals": "CIN",
    "Bills": "BUF",
    "Broncos": "DEN",
    "Browns": "CLE",
    "Buccaneers": "TB",
    "Cardinals": "ARI",
    "Chargers": "LAC",
    "Chiefs": "KC",
    "Colts": "IND",
    "Commanders": "WAS",
    "Cowboys": "DAL",
    "Dolphins": "MIA",
    "Eagles": "PHI",
    "Falcons": "ATL",
    "Giants": "NYG",
    "Jaguars": "JAX",
    "Jets": "NYJ",
    "Lions": "DET",
    "Packers": "GB",
    "Panthers": "CAR",
    "Patriots": "NE",
    "Raiders": "LV",
    "Rams": "LAR",
    "Ravens": "BAL",
    "Saints": "NO",
    "Seahawks": "SEA",
    "Steelers": "PIT",
    "Texans": "HOU",
    "Titans": "TEN",
    "Vikings": "MIN",
}
FIX = {"LA": "LAR", "STL": "LAR", "SD": "LAC", "OAK": "LV", "WSH": "WAS", "JAC": "JAX"}
FULL = {
    "SF": "San Francisco 49ers",
    "CHI": "Chicago Bears",
    "CIN": "Cincinnati Bengals",
    "BUF": "Buffalo Bills",
    "DEN": "Denver Broncos",
    "CLE": "Cleveland Browns",
    "TB": "Tampa Bay Buccaneers",
    "ARI": "Arizona Cardinals",
    "LAC": "Los Angeles Chargers",
    "KC": "Kansas City Chiefs",
    "IND": "Indianapolis Colts",
    "WAS": "Washington Commanders",
    "DAL": "Dallas Cowboys",
    "MIA": "Miami Dolphins",
    "PHI": "Philadelphia Eagles",
    "ATL": "Atlanta Falcons",
    "NYG": "New York Giants",
    "JAX": "Jacksonville Jaguars",
    "NYJ": "New York Jets",
    "DET": "Detroit Lions",
    "GB": "Green Bay Packers",
    "CAR": "Carolina Panthers",
    "NE": "New England Patriots",
    "LV": "Las Vegas Raiders",
    "LAR": "Los Angeles Rams",
    "BAL": "Baltimore Ravens",
    "NO": "New Orleans Saints",
    "SEA": "Seattle Seahawks",
    "PIT": "Pittsburgh Steelers",
    "HOU": "Houston Texans",
    "TEN": "Tennessee Titans",
    "MIN": "Minnesota Vikings",
}

# Build the compact input table from archived nflverse player-game, schedule,
# college and draft extracts. Use the *season* field even for January games.
import csv
import gzip
import hashlib
import io
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

base = Path(__file__).parent
FIELDS.update(
    receiving_air_yards="Air yards on targets",
    rushing_fumbles="Fumbles on runs",
    rushing_fumbles_lost="Fumbles lost on runs",
    def_pass_defended="Passes defended",
    def_tackles_for_loss="Tackles for loss",
    before="Yards before the catch",
)


def extract(folder):
    receipts = {}

    def read(key):
        receipt = json.loads(
            (folder / (key + (".receipt.json" if "/" in key else ".csv.receipt.json"))).read_bytes()
        )
        raw = gzip.decompress((folder / (key + ".csv.gz")).read_bytes())
        assert hashlib.sha256(raw).hexdigest() == receipt["rawSha256"], key
        receipts[key] = {k: receipt[k] for k in ("url", "retrievedAt", "rawSha256")}
        return csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))

    pools = defaultdict(lambda: defaultdict(Counter))
    seasonal = defaultdict(lambda: defaultdict(Counter))
    names = {}
    draft = {}
    picks = []
    clubs = defaultdict(lambda: defaultdict(Counter))
    coaches = defaultdict(Counter)
    playoff = defaultdict(set)
    matches = {}
    colleges = {}
    for r in read("draft-picks"):
        year = int(r["season"])
        if 2012 <= year <= 2025 and r["gsis_id"]:
            draft[r["gsis_id"]] = str(year)
        if r["gsis_id"] and r["college"]:
            colleges[r["gsis_id"]] = r["college"]
        if year == 2026:
            picks.append([int(r["pick"]), r["team"], r["pfr_player_name"], r["college"], r["position"]])
    for r in read("specials/players"):
        if r["college_name"]:
            colleges.setdefault(r["gsis_id"], r["college_name"].split(";")[0])
    for r in read("games"):
        y = int(r["season"])
        if not 1999 <= y <= 2025:
            continue
        assert r["home_score"] and r["away_score"], r["game_id"]
        reg = r["game_type"] == "REG"
        matches[r["game_id"]] = (y, r["game_type"], r["overtime"] == "1")
        for side, other in [("home", "away"), ("away", "home")]:
            a, b = [FIX.get(r[t + "_team"], r[t + "_team"]) for t in (side, other)]
            won = float(r[side + "_score"]) > float(r[other + "_score"])
            lost = float(r[side + "_score"]) < float(r[other + "_score"])
            name = r[side + "_coach"]
            c = coaches[name]
            if reg:
                c["Regular-season wins"] += won
                c["Regular-season losses"] += lost
                c["ties"] += not (won or lost)
                c["Home wins" if side == "home" else "Road wins"] += won
                if y >= 2016:
                    for opponent in [FULL[b], str(y)]:
                        d = clubs[a][opponent]
                        d["W"] += won
                        d["L"] += lost
                        d["G"] += 1
            else:
                c["Playoff wins"] += won
                c["Playoff losses"] += lost
                c["Conference championship games"] += r["game_type"] == "CON"
                playoff[name].add(y)
                c["Seasons with a playoff game"] = len(playoff[name])
    for name, c in coaches.items():
        w, l, t = c["Regular-season wins"], c["Regular-season losses"], c["ties"]
        if w + l + t:
            c["Regular-season winning percentage"] = round(100 * (w + t / 2) / (w + l + t), 1)
    # The Bills–Bengals cancellation left the 2022 season with one fewer game.
    for year in range(2006, 2026):
        assert sum(1 for y, kind, ot in matches.values() if y == year and kind == "REG") == (
            256 if year < 2021 else 271 if year == 2022 else 272
        )
        assert sum(1 for y, kind, ot in matches.values() if y == year and kind != "REG") == (
            11 if year < 2020 else 13
        )
        seen = set()
        games = set()
        for r in read(f"stats_player_week_{year}"):
            pid = r["player_id"]
            gid = r["game_id"]
            t = FIX.get(r["team"], r["team"])
            y, kind, ot = matches[gid]
            assert year == y and (gid, pid, t) not in seen
            seen.add((gid, pid, t))
            games.add(gid)
            reg = kind == "REG"
            pos = r["position"]
            keys = []
            if reg and pos == "TE":
                keys.append("TE")
            if year >= 2016:
                if reg:
                    keys.append(t)
                    if pos in ("WR", "RB", "FB"):
                        keys.append("WR" if pos == "WR" else "RB")
                    if ot:
                        keys.append("OT")
                if kind == "DIV":
                    keys.append("DIV")
            if reg and pid in draft and year >= int(draft[pid]):
                keys.append(draft[pid])
            if not keys:
                continue
            names[pid] = r["player_display_name"] or r["player_name"]
            v = {k: float(r[k]) for k in FIELDS if r.get(k) and float(r[k])}
            v["scrimmage_yards"] = v.get("receiving_yards", 0) + v.get("rushing_yards", 0)
            v["before"] = v.get("receiving_yards", 0) - v.get("receiving_yards_after_catch", 0)
            for k in keys:
                pools[k][pid].update(v)
                for stat, value in v.items():
                    if value:
                        seasonal[k][pid, stat][y] += value
            if "TE" in keys and v.get("receiving_yards"):
                college = colleges.get(pid, "Unknown")
                if college in ("Miami", "Miami (FL)", "Miami (Fla.)"):
                    college = "Miami (Florida)"
                college = {
                    "Penn St.": "Penn State",
                    "Miami (OH)": "Miami (Ohio)",
                    "Ohio St.": "Ohio State",
                    "Michigan St.": "Michigan State",
                    "Florida St.": "Florida State",
                }.get(college, college)
                pools["schools"][college]["college_te_rec_yards"] += v["receiving_yards"]
        assert games == {g for g in matches if matches[g][0] == year}, (year, len(games))
        print(year, len(games), flush=True)
    peaks = {
        k: {
            pid + ":" + stat: max(c.items(), key=lambda i: (i[1], -i[0])) for (pid, stat), c in d.items()
        }
        for k, d in seasonal.items()
    }
    data = dict(
        peaks=peaks,
        receipts=receipts,
        pools=pools,
        names=names,
        clubs=clubs,
        coaches=coaches,
        picks=picks,
    )
    blob = gzip.compress(json.dumps(data, sort_keys=True, separators=(",", ":")).encode(), mtime=0)
    if "--check" in sys.argv:
        assert gzip.decompress(blob) == gzip.decompress((base / "stats.json.gz").read_bytes())
    else:
        (base / "stats.json.gz").write_bytes(blob)


if __name__ == "__main__":
    extract(Path(sys.argv[1]))
