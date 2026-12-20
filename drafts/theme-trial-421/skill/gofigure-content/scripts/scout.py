#!/usr/bin/env python3
"""Read-only search and board comparisons for the Go Figure authoring skill."""
from collections import Counter, defaultdict
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import re
import unicodedata

GAMES = ("country", "pop", "history", "nature", "nfl", "mlb")
ALIASES = {"nature-science": "nature", "world": "country", "football": "nfl"}


def normalize(text):
    text = unicodedata.normalize("NFKD", str(text).casefold())
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in text if not unicodedata.combining(c))))


def snapshot(library, sha):
    if not re.fullmatch("[a-f0-9]{64}", sha):
        raise ValueError("Invalid evidence hash")
    data = json.loads(gzip.decompress((library / "snapshots" / (sha + ".json.gz")).read_bytes()))
    raw = json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    if hashlib.sha256(raw).hexdigest() != sha:
        raise ValueError("Snapshot checksum mismatch for " + sha)
    return data


def unpack(saved):
    raw = saved["payload"]
    question = raw.get("question", raw)
    if not isinstance(question, dict) or not ("answer" in question or "prompt" in question):
        raise ValueError("Unknown question shape")
    return question


def summary(game, edition, theme, number, question, **extra):
    game = ALIASES.get(game, game)
    rows = question.get("rows", [])
    if number == 5:
        rows = rows[:int(question.get("boardLimit") or (7 if game == "country" else len(rows)))]
    names = [r[1] for r in rows if len(r) >= 2 and isinstance(r[1], str)]
    clues = [question.get(k) for k in ("options", "oddOut", "detail", "year", "boardTitle", "boardContext", "questionNote") if question.get(k)]
    return dict(game=game, edition=edition, theme=theme, round=number, _clues=clues,
                task=question.get("answer", ""), prompt=question.get("prompt", ""),
                names=names, source=question.get("source", ""), **extra)


def public(repo):
    dist = (repo / "dist").resolve()
    for game in GAMES:
        calendar = dist / ("content/manifest.json" if game == "country" else game + "/schedule.json")
        data = json.loads(calendar.read_text(encoding="utf-8"))
        paths = {x["id"]: x["file"] for x in data.get("editions", []) + data.get("themeEditions", [])}
        releases = data.get("releaseHistory", []) + (data["releaseSchedule"] if game == "country" else data["releases"])
        for item in releases:
            edition = item.get("edition") or item["id"]
            file = (calendar.parent / (paths[edition] if game == "country" else item["file"])).resolve()
            if dist not in file.parents:
                raise ValueError("Expected a public game file in dist")
            game_data = json.loads(file.read_text(encoding="utf-8"))
            questions = game_data["questions"]
            # World stores the live odd round separately and its board before its ranking.
            if game == "country":
                questions = [questions[0], questions[1], game_data["countryGames"]["oddOneOut"],
                             questions[4], questions[3]]
            if len(questions) != 5:
                raise ValueError("Expected five active questions in " + edition)
            for i, question in enumerate(questions, 1):
                yield summary(game, edition, item.get("themeLabel") or game_data.get("theme", ""),
                              i, question, date=item["date"])


def archive(library):
    manifest = json.loads((library / "manifest.json").read_text(encoding="utf-8"))
    for key, sha in manifest["questions"].items():
        saved = snapshot(library, sha)
        ctx = saved["context"]
        yield summary(ctx["game"], ctx["edition"], ctx.get("theme", ""), ctx["round"],
                      unpack(saved), key=key, evidence=list(saved.get("evidence", {})))


def compare(names, boards):
    target = set(normalize(name) for name in names) - {""}
    if not target:
        return []
    matches = []
    for other in boards:
        found = set(normalize(n) for n in other["names"]) - {""}
        shared = sorted(target & found)
        if not shared:
            continue
        if target == found or len(shared) >= 3:
            matches.append(dict(edition=other["edition"], date=other["date"], task=other["task"],
                                match="same set" if target == found else "overlap", shared=shared))
    return sorted(matches, key=lambda x: (-len(x["shared"]), x["date"]))


def digest_text(repo):
    """A portable, dated overlap reference for a writer without filesystem access."""
    rows = list(public(repo))
    days = defaultdict(list)
    for row in rows:
        days[row["game"],row["date"],row["edition"]].append(row)
    yield "# Go Figure calendar reference for editors"
    yield ""
    yield "Contains spoilers. Rebuild from the latest approved public checkout before a new batch."
    yield "This covers dated games, including future dates. It excludes unscheduled drafts and independent holds."
    yield "Each line contains the date, edition, theme, four task labels, then the board and its visible answer set."
    yield "These are clues for finding overlap. Recheck the full source for exact values, accepted aliases and repeated observations."
    for game in GAMES:
        yield ""
        yield "## " + {"country":"World", "pop":"Pop Culture", "nfl":"NFL", "mlb":"MLB",
                       "nature":"Nature & Science", "history":"History"}[game]
        yield ""
        for (g, day, edition), group in sorted(days.items()):
            if g != game:
                continue
            tasks = [str(row["task"] or row["prompt"]) for row in group]
            yield "- " + " · ".join([day, edition, group[0]["theme"] or "Untitled"]) + " — " + " / ".join(tasks) + " — " + ", ".join(group[-1]["names"])


def scout(repo, library=None, game=None, search="", names=None, limit=8):
    live = list(public(repo))
    old = list(archive(library)) if library else []
    terms = normalize(search).split()
    def hit(row):
        text = normalize(" ".join(str(row.get(k, "")) for k in
                                  ("edition", "theme", "task", "prompt", "names", "source", "evidence", "_clues")))
        return (not game or row["game"] == game) and all(t in text for t in terms)
    boards = [row for row in live if row["round"] == 5]
    dates = defaultdict(list)
    for row in boards:
        dates[row["game"]].append(row["date"])
    output = {
        "calendarRounds": len(live), "librarySnapshots": len(old) if library else None,
        "lastDates": {g:max(ds) for g, ds in dates.items()},
        "scope": "Latest listed dates may hide gaps. Library matches include old and rejected drafts. Names alone do not prove repetition. Confirm using source, scope, period and the shipped resolver.",
    }
    if names:
        output["boardMatches"] = compare(names, boards)
    if terms:
        for label, rows in [("calendar", live), ("library", old)]:
            matches = [r for r in rows if hit(r)]
            output[label + "MatchCount"] = len(matches)
            ranked = sorted(matches, key=lambda r: -r["round"])[:limit]
            output[label + "Examples"] = [{k:v for k,v in m.items() if k != "_clues"} for m in ranked]
    elif library and not names:
        scheduled = {(r["game"], r["edition"]) for r in boards}
        missing = scheduled - {(r["game"],r["edition"]) for r in old}
        output["scheduledIdsAbsentFromLibrary"] = len(missing)
        output["missingByGame"] = dict(Counter(g for g, _ in sorted(missing)))
        candidates = [r for r in old if r["round"] == 5 and (not game or r["game"] == game)
                      and (r["game"], r["edition"]) not in scheduled]
        def signature(row):
            return frozenset(normalize(n) for n in row["names"]) - {""}
        by_set = defaultdict(list)
        for board in boards:
            if signature(board):
                by_set[signature(board)].append(board)
        collisions = [[c["key"], b["edition"], b["date"]]
                      for c in candidates for b in by_set.get(signature(c), [])]
        output["otherLibraryBoards"] = len(candidates)
        output["identicalBoardPairs"] = len(collisions)
        output["examples"] = collisions[:limit]
    if game:
        counts = Counter(normalize(r["task"]) for r in live if r["game"]==game and r["round"]==4)
        output["repeatedRankingLabels"] = [(k,n) for k,n in counts.most_common(limit) if k and n > 1]
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, required=True, help="Current public checkout root")
    parser.add_argument("--library", type=Path, help="Optional offline content/library folder")
    parser.add_argument("--game", choices=GAMES)
    parser.add_argument("--search", default="", help="All words, including player-visible row names")
    parser.add_argument("--board", nargs="+", help="Exact candidate names, one argument per answer")
    parser.add_argument("--limit", type=int, default=8)
    parser.add_argument("--digest", action="store_true", help="Print a compact editorial calendar for agents without repo access")
    args = parser.parse_args()
    if args.digest:
        print(chr(10).join(digest_text(args.repo)))
        raise SystemExit(0)
    print(json.dumps(scout(args.repo, args.library, args.game, args.search, args.board,
                           max(1, min(50, args.limit))), indent=2, ensure_ascii=False))
