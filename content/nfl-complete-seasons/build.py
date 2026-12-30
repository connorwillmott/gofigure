"""Rebuild the date-specific corrections from full-season rows, retaining original IDs."""

import gzip
import hashlib
import json
import sys
from collections import Counter

from extract import FIELDS, FULL, TEAM, base

root = base.parents[1]
folder = root / "dist/nfl"
data = json.load(gzip.open(base / "stats.json.gz"))
keys = {label: k for k, label in FIELDS.items()}
names = data["names"]
original = json.loads((base / "original.json").read_bytes())


def fmt(n, decimal=False):
    return f"{n:,.1f}" if decimal or n % 1 else f"{n:,.0f}"


def digest(b):
    return hashlib.sha256(b).hexdigest()


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode()


def source(q, ref):
    q["source"] = (
        data["receipts"][ref]["url"]
        if ref in ("games", "draft-picks")
        else "https://github.com/nflverse/nflverse-data/releases/tag/stats_player"
    )
    q["attribution"] = "nflverse"


def question(i, title, scope, year):
    return dict(
        type=["choice", "choice", "odd-one-out", "ranking", "country-board"][i],
        answer=title,
        questionNote=scope,
        year=year,
        options=[],
    )


def fill(q, rows, scope, unit="players"):
    n = [v for name, v in rows]
    assert n == sorted(n, reverse=True)
    places = [["", name, fmt(v, any(x % 1 for x in n))] for name, v in rows]
    typ = q["type"]
    if typ == "odd-one-out":
        assert n[3] > n[4]
        q.update(
            oddRule=False,
            oddOut=dict(country=rows[4][0], value=places[4][2], flag="", rank=5),
            oddThreshold=n[3],
            comparisonLabel=q["answer"] + " · " + scope,
            comparisonPrompt="Who had the fewest?" if unit == "players" else "Which had the fewest?",
            comparisonOrderLabel="Highest to lowest",
            comparisonResult=f"{rows[4][0]} had the fewest of these five.",
        )
        places.pop()
    if typ == "ranking":
        assert len(set(n)) == 4
        q.update(order=[0, 1, 2, 3], rankingTitle=q["answer"] + " · " + scope, questionNote="")
    if typ == "country-board":
        total = len(rows)
        q.update(
            boardTitle=f"Top {total} · " + q["answer"] + " · " + scope,
            boardLimit=total,
            boardContext=scope,
            maxGuesses=5,
            suggestions=False,
        )
        for j, row in enumerate(places, 1):
            row.append(j)
    q["rows"] = places


def cutoff(vals, wanted):
    possible = [k for k in range(7, 11) if k < len(vals) and vals[k - 1] > vals[k] and vals[k - 1] > 0]
    if not possible:
        possible = [
            k for k in [6, 11, 12] if k < len(vals) and vals[k - 1] > vals[k] and vals[k - 1] > 0
        ]
    if not possible:
        raise ValueError(str(vals[:16]))
    return min(possible, key=lambda n: abs(n - wanted))


def make_player(old, i, k, scope, year, used, avoid):
    pool = data["pools"][k]
    field = old["statKey"]
    ans = FIELDS[field]
    q = question(i, ans, scope, year)
    source(q, "stats")
    q["statKey"] = field

    def stat(pid, f=field):
        return pool[pid].get(f, 0)

    def name(pid):
        return names[pid]

    candidates = sorted((p for p in pool if stat(p) > 0), key=lambda p: (-stat(p), name(p), p))
    if i == 4:
        n = cutoff([stat(x) for x in candidates], old.get("boardLimit", 8))
        ids = candidates[:n]
    else:
        prior = list(old.get("playerIds", []))
        if i == 2:
            prior.append(
                next(
                    (pid for pid in candidates if name(pid) == old.get("oddOut", {}).get("country")),
                    None,
                )
            )
        ids = []
        if k in ["OT", "DIV"]:
            prior = [candidates[x] for x in old["seeds"]]
        # Anchor both opening clues in familiar names. Permit up to two overlaps
        # with the board when excluding every QB would leave only backups.
        if i < 2 and k not in ("OT", "DIV"):
            prior = [
                candidates[x]
                for x in ([0, 1, 2, 3] if field.startswith("passing_") else [0, 1, 3, 5])
                if x < len(candidates)
            ] + prior
        allow = (
            max(0, (2 if field.startswith("passing_") else 1) - len(used.intersection(avoid)))
            if i < 2
            else 0
        )
        for pid in prior + candidates:
            if (
                pid not in pool
                or pid in ids
                or stat(pid) <= 0
                or (pid in avoid and len(set(ids) & avoid) >= allow)
                or pid in used
            ):
                continue
            if i >= 2 and stat(pid) in [stat(x) for x in ids]:
                continue
            ids.append(pid)
            if len(ids) == (5 if i == 2 else 4):
                break
        if len(ids) < (5 if i == 2 else 4):
            for pid in candidates:
                if pid not in ids and stat(pid) not in [stat(x) for x in ids] and pid not in avoid:
                    ids.append(pid)
                if len(ids) == (5 if i == 2 else 4):
                    break
        if len(ids) < (5 if i == 2 else 4):
            for pid in candidates:
                if pid not in ids and pid not in used and len((set(ids) | used | {pid}) & avoid) <= 2:
                    ids.append(pid)
                if len(ids) == (5 if i == 2 else 4):
                    break
        ids.sort(key=lambda p: -stat(p))
        assert len(ids) == (5 if i == 2 else 4), (k, i, ids)
        used.update(ids)
    if i < 2:
        q["options"] = old["options"]
        assert ans in q["options"]
        q["alternativeStats"] = {a: [stat(p, keys[a]) for p in ids] for a in q["options"] if a != ans}
        assert all(x != [stat(p) for p in ids] for x in q["alternativeStats"].values())
    fill(q, [(name(x), stat(x)) for x in ids], scope)
    q["playerIds"] = ids[:4] if i == 2 else ids
    if i == 2:
        q["oddPlayerId"] = ids[-1]
    leader = ids[0]
    v = stat(leader)
    other = ids[1]
    gap = v - stat(other)
    peak, number = data["peaks"][k][leader + ":" + field]
    phrase = ans.lower()
    if i == 2:
        q["tidbit"] = (
            f"{name(ids[-1])} finished {fmt(stat(ids[-2]) - stat(ids[-1]))} behind {name(ids[-2])}, the next lowest of these five."
        )
    elif i == 4 or i == 3:
        q["tidbit"] = (
            f"{name(leader)} and {name(other)} tied at {fmt(v)}."
            if not gap
            else f"{name(leader)} finished {fmt(gap)} ahead of {name(other)}."
        )
    elif k == "DIV" or k == "OT" or k == "2025" or v == number:
        q["tidbit"] = f"{name(leader)} and {name(other)} combined for {fmt(v + stat(other))} {phrase}."
    else:
        q["tidbit"] = (
            f"{name(leader)} had {fmt(number)} of those {fmt(v)} {phrase} in the {peak} season."
        )
    if k in FULL:
        q["detail"] = (
            f"Only regular-season games for the {FULL[k]} count. Stats with other teams are excluded."
        )
    elif k.isnumeric():
        q["detail"] = (
            f"These totals follow the {k} draft class across every NFL team through the end of the 2025 regular season."
        )
    elif k == "OT":
        q["detail"] = "The entire game counts, including the four quarters before overtime."
    elif k == "DIV":
        q["detail"] = (
            "Only the divisional round counts. A player can appear at most once per postseason in this round."
        )
    elif k == "TE":
        q["detail"] = "Only games in which the player was listed at tight end count."
    else:
        q["detail"] = "A player who changed positions only gets credit for games at the listed position."
    if i == 4:
        nxt = candidates[len(ids)]
        q["detail"] = (
            f"{name(ids[-1])} made the cut with {fmt(stat(ids[-1]))}. The next player, {name(nxt)}, had {fmt(stat(nxt))}."
        )
    elif i in (0, 1):
        candidates2 = [
            (key, val) for key, val in q["alternativeStats"].items() if val[0] > 0 and val[0] != v
        ]
        candidates2 = [(a, v) for a, v in candidates2 if v[0] > 1]
        if candidates2:
            alt, fig = min(candidates2, key=lambda kv: abs(kv[1][0] - v))
            q["detail"] = (
                f"For comparison, {name(leader)} had {fmt(fig[0])} {alt.lower()} in the same stretch."
                if alt != "Times sacked"
                else f"{name(leader)} was sacked {fmt(fig[0])} times in the same stretch."
            )
    elif i in (2, 3) and v != number:
        q["detail"] = f"In the {peak} season alone, {name(leader)} recorded {fmt(number)} {phrase}."
    return q


def opponents(old, i, k, period):
    pool = data["clubs"][k]
    ans = old["answer"]
    seasons = "season wins" in ans
    mode = "L" if "against the" in ans or "who beat" in ans else "W"
    q = question(i, ans, period, "2016–2025")
    source(q, "games")
    pairs = sorted(
        [(team, x[mode]) for team, x in pool.items() if team.isnumeric() == seasons],
        key=lambda x: (-x[1], x[0]),
    )
    if i == 4:
        rows = pairs[: cutoff([v for _, v in pairs], 8)]
    elif i == 2:
        rows = pairs[:4] + [next(t for t in pairs[4:] if t[1] < pairs[3][1])]
    else:
        unique = list({v: t for t, v in reversed(pairs)}.items())[::-1]
        rows = [(unique[x][1], unique[x][0]) for x in (0, 1, max(2, len(unique) // 2), len(unique) - 1)]
        if len(unique) > 5 and rows[-1][1] == 0:
            rows[-1] = (unique[-2][1], unique[-2][0])
    fill(q, rows, period, "teams")
    if i == 2:
        q["comparisonPrompt"] = "Which opponent won the fewest?"
    team = FULL[k].split()[-1]
    top, x = rows[0]
    games = pool[top]["G"]
    q["tidbit"] = (
        f"The {team} won {x} of their {games} games in {top}."
        if seasons
        else (
            f"The {top} beat the {team} {x} times in {games} meetings."
            if mode == "L"
            else f"The {team} beat the {top} {x} times in {games} meetings."
        )
    )
    q["detail"] = "Only regular-season games count. A tie adds a meeting but no win for either team."
    return q


def draft(p):
    picks = data["picks"]
    by = {a[0]: a for a in picks}
    period = "2026 NFL draft"
    qs = []
    teams = Counter(a[1] for a in picks)
    positions = Counter(a[4] for a in picks)
    schools = {a[3]: a[0] for a in reversed(picks)}
    q = question(0, "Overall pick of the first player drafted", period, 2026)
    q["options"] = [q["answer"], "Players drafted", "First-round picks", "Players drafted on Day 3"]
    # Larger pick numbers and a range of first appearances distinguish team size from draft order.
    colleges = ["Indiana", "Ohio St.", "Alabama", "Oregon"]
    fill(
        q,
        [
            (c.replace("St.", "State"), schools[c])
            for c in sorted(colleges, key=schools.get, reverse=True)
        ],
        period,
    )
    q["tidbit"] = "Indiana was first off the board. Oregon waited until pick 16 for Kenyon Sadiq."
    q["detail"] = (
        "Each school gets the overall pick number of its first selection, regardless of position."
    )
    qs.append(q)
    q = question(1, "Total draft picks", period, 2026)
    q["options"] = [
        q["answer"],
        "First pick overall",
        "Picks on the final day",
        "Offensive players drafted",
    ]
    fill(q, [(FULL[t], teams[t]) for t in ["MIA", "BAL", "BUF", "PHI", "DAL"]], period)
    q["tidbit"] = "Miami made two more selections than Baltimore across the seven rounds."
    q["detail"] = "The pick goes to the team that used it, even if it changed hands in a trade."
    qs.append(q)
    q = question(2, "Players drafted by position", period, 2026)
    fill(
        q,
        [
            (label, positions[t])
            for t, label in [
                ("WR", "Wide receivers"),
                ("CB", "Cornerbacks"),
                ("TE", "Tight ends"),
                ("RB", "Running backs"),
                ("QB", "Quarterbacks"),
            ]
        ],
        period,
        "groups",
    )
    q.update(
        comparisonPrompt="Which position had the fewest picks?",
        tidbit="More than three wide receivers went off the board for every quarterback.",
        detail="Positions follow the draft listings. Running backs and fullbacks are counted separately.",
    )
    qs.append(q)
    q = question(3, "Overall pick · wide receivers", period, 2026)
    fill(q, [(by[j][2], j) for j in [39, 24, 20, 8]], period)
    q["rows"].reverse()
    q.update(
        rankingDirection="ascending",
        rankingPrompt="Rank from earliest pick to latest",
        rankingTitle="Wide receivers · 2026 NFL draft",
        tidbit="The Browns took both KC Concepcion and Denzel Boston, 15 picks apart.",
        detail="The first round ended at pick 32. Boston went in the second round.",
    )
    qs.append(q)
    for q in qs:
        source(q, "draft-picks")
    q = p["questions"][4]
    assert [x[1] for x in q["rows"]] == [by[j][2] for j in range(1, 8)]
    q.update(
        tidbit="Ohio State had three players in the first seven picks.",
        detail="Carnell Tate, Arvell Reese and Sonny Styles were all drafted from Ohio State.",
    )
    qs.append(q)
    return qs


def special(old, i):
    if i in (2, 4):
        if i == 4:
            old.update(
                year="2026 Chiefs media guide",
                boardTitle="12 former Andy Reid assistants who became NFL head coaches",
                boardContext="2026 Chiefs media guide · includes interim coaches",
                attribution="Kansas City Chiefs 2026 media guide, p. 13",
            )
        return old
    title = old["answer"]
    c = data["coaches"]
    period = "NFL head coaches · 1999–2025 seasons"
    q = question(i, title, period, "1999–2025")
    source(q, "games")
    rows = sorted([(x[1], c[x[1]][title]) for x in old["rows"]], key=lambda r: -r[1])
    fill(q, rows, period)
    if i == 3:
        for row in q["rows"]:
            row[2] = f"{c[row[1]][title]:.1f}%"
        q.update(
            tidbit="A tie counts as half a win in the calculation.",
            detail="Winning percentage lets coaches with different numbers of games be compared. Playoffs are excluded.",
        )
    else:
        q["options"] = old["options"]
        q["alternativeStats"] = {
            a: [c[n].get(a, 0) for n, _ in rows] for a in q["options"] if a != title
        }
        q.update(
            tidbit=f"{rows[0][0]} also had {c[rows[0][0]]['Playoff wins']} playoff wins in this stretch."
            if i == 0
            else f"{rows[0][0]} won {c[rows[0][0]]['Home wins']} home games over the same span.",
            detail="Every playoff team except the champion ends its run with a loss."
            if i == 0
            else "Road wins follow the official away-team designation. Only regular-season games count.",
        )
        if i == 1:
            q["questionNote"] = "NFL head coaches · regular seasons 1999–2025"
    return q


def new_game(k):
    if k == "DIV":
        spec = [
            (
                "passing_tds",
                [0, 2, 4, 7],
                ["Passing interceptions", "Times sacked", "First downs on runs"],
            ),
            (
                "receptions",
                [0, 2, 6, 9],
                ["Receiving targets", "Receiving touchdowns", "First downs on catches"],
            ),
            ("def_sacks", [0, 2, 4, 6, 10]),
            ("receiving_yards", [3, 4, 7, 10]),
            ("rushing_yards", []),
        ]
    else:
        spec = [
            (
                "receiving_yards",
                [0, 2, 6, 9],
                ["Air yards on targets", "Yards after the catch", "Yards before the catch"],
            ),
            (
                "def_sacks",
                [2, 4, 8, 14],
                ["Defensive interceptions", "Forced fumbles", "Tackles for loss"],
            ),
            ("carries", [0, 2, 5, 7, 12]),
            ("receiving_tds", [1, 3, 5, 9]),
            ("passing_yards", []),
        ]
    return [dict(statKey=f, seeds=s, options=[FIELDS[f]] + (a[0] if a else [])) for f, s, *a in spec]


def build(r):
    src = folder / r["file"]
    p = json.loads(src.read_bytes())
    id = r["id"]
    j = int(id[-3:])
    p.update(id=id, revision=p["revision"] + 1)
    old = p["questions"]
    if id == "NFL-015":
        qs = draft(p)
        ref = json.loads((folder / "curated-2026-12-20/curated-nfl-012.json").read_bytes())
        p["guessNames"] = ref["guessNames"]
        p["aliases"] = {**ref["aliases"], **p["aliases"]}
    elif j == 102:
        qs = [special(q, i) for i, q in enumerate(old)]
    else:
        years = "2016–2025"
        period = years + " regular seasons"
        p["theme"] = p["theme"].replace("2016–2026", years)
        if j in (11, 90):
            k = "OT" if j == 11 else "DIV"
            old = new_game(k)
            p["theme"] = "Games That Went to Overtime" if k == "OT" else "The Divisional Round"
            period = (
                "Full games that went to OT · 2016–2025 regular seasons"
                if k == "OT"
                else "Divisional round · 2016–2025 seasons"
            )
            scope = period
        elif 12 <= j <= 43:
            team = p["theme"].split(" · ")[0]
            k = TEAM[team]
            scope = team + " only · " + period
        elif 76 <= j <= 89:
            k = str(1936 + j)
            years = (k + "–2025") if k != "2025" else k
            scope = k + " draft class · " + years + " regular season" + ("s" if k != "2025" else "")
        else:
            k = {99: "TE", 100: "WR", 101: "RB"}[j]
            if k == "TE":
                years = "2006–2025"
            scope = (
                {"TE": "Tight ends", "WR": "Wide receivers", "RB": "Running backs and fullbacks"}[k]
                + " · "
                + years
                + " regular seasons"
            )
            if k == "RB":
                p["theme"] = "Backfield · " + years
        # Use familiar rushers and receivers instead of backup quarterbacks.
        if j in (14, 78, 86):
            old[4]["statKey"] = "rushing_yards" if j == 14 else "receiving_yards"
        if j in (78, 80):
            old[0].update(
                statKey="def_sacks",
                playerIds=[],
                options=["Sacks", "Solo tackles", "Forced fumbles", "Tackles for loss"],
            )
        if j in (17, 100):
            old[0 if j == 17 else 1].update(
                statKey="targets",
                playerIds=[],
                options=[
                    "Receiving targets",
                    "Receptions",
                    "First downs on catches",
                    "Receiving touchdowns",
                ],
            )
        if j in (78, 79, 86):
            old[3].update(
                statKey={78: "def_interceptions", 79: "receptions", 86: "rushing_yards"}[j], playerIds=[]
            )
        qs = [None] * 5
        used = set()
        avoid = set()
        for i in [4, 0, 1, 2, 3]:
            q = old[i]
            stat = q.get("statKey")
            if stat == "draftOverallPick":
                q.update(
                    rankingPrompt="Rank from earliest pick to latest",
                    rankingTitle="QBs · 2013 NFL draft",
                    questionNote="",
                )
                qs[i] = q
                source(q, "draft-picks")
                continue
            if stat == "college_te_receiving_yards":
                rows = sorted(
                    [(c, x["college_te_rec_yards"]) for c, x in data["pools"]["schools"].items()],
                    key=lambda x: -x[1],
                )
                assert rows[7][1] > rows[8][1] and all(a in p["guessNames"] for a, v in rows[:8])
                b = question(4, q["answer"], scope, years)
                fill(b, rows[:8], scope)
                source(b, "stats")
                b.update(
                    tidbit="Miami and Iowa combined for more than 60,000 receiving yards from NFL tight ends.",
                    detail="Only games at tight end count. Each player is credited to his draft school or, if undrafted, the first college listed in his NFL biography.",
                )
                qs[i] = b
                continue
            if stat:
                qs[i] = make_player(q, i, k, scope, years, used, avoid)
                if i == 4:
                    avoid.update(qs[i]["playerIds"])
            else:
                qs[i] = opponents(q, i, k, period)
    p["questions"] = qs
    return p


def emit(path, raw):
    if "--check" in sys.argv:
        assert path.read_bytes() == raw, f"Rebuild differs for {path}"
    else:
        path.write_bytes(raw)


def main():
    stats = digest((base / "stats.json.gz").read_bytes())
    out = []
    dest = folder / "complete-seasons"
    if "--check" not in sys.argv:
        dest.mkdir(exist_ok=True)
    for r in original:
        try:
            p = build(r)
        except Exception as ex:
            print("ERROR", r["id"], ex, flush=True)
            if "--debug" in sys.argv:
                raise
            continue
        for i, q in enumerate(p["questions"]):
            if not q.get("sourceKeys"):
                key = f"nfl-complete-{r['id'].lower()}-{i + 1}"
                q["sourceKeys"] = [key]
                q["sourceVersions"] = {key: stats}
        path = "complete-seasons/" + r["id"].lower() + ".json"
        raw = encode(p)
        emit(folder / path, raw)
        out.append(
            dict(
                id=r["id"],
                date=r["date"],
                file=path,
                theme=p["theme"],
                sha256=digest(raw),
                prior=digest((folder / r["file"]).read_bytes()),
            )
        )
    if len(out) == 52:
        emit(base / "changes.json", encode(dict(stats=stats, entries=out)))
        print("Verified" if "--check" in sys.argv else "Built", len(out))
    else:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
