"""Apply or undo only the exact NFL replacements, preserving archived releases."""

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "content/nfl-complete-seasons"
CALENDAR = "dist/nfl/schedule.json"
# A named game/week can be the point of the puzzle. A running total that
# stopped in that week is a different scope, even if the theme omits it.
PARTIAL = re.compile(
    r"\b(?:through|thru|as of|up to|after|ending)(?: the)?(?: end of)?(?: completed)? "
    r"(?:(?:the )?\d{4} )?(?:nfl )?(?:week|wk)\.?\s*\d+"
    r"|\b(?:season (?:so far|to date|watch)|mid[- ]?season|first \d+ (?:games|weeks))\b"
    r"|\b(?:weeks|wks)\.?\s*1\s*[-–—]\s*\d+",
    re.I,
)


def cutoff_in(row, game):
    text = [row.get("themeLabel", ""), game["theme"]]
    for question in game["questions"]:
        text.extend(v for key, v in question.items() if isinstance(v, str) and key != "source")
    hit = PARTIAL.search(" | ".join(text))
    return hit.group() if hit else None


def changes():
    prior = json.loads((BASE / "original.json").read_bytes())
    new = json.loads((BASE / "changes.json").read_bytes())["entries"]
    assert len(prior) == len(new) == len({e["date"] for e in new}) == 52
    for old, entry in zip(prior, new):
        assert old["date"] == entry["date"] > "2026-12-30" and old["id"] == entry["id"]
        assert entry["file"] == "complete-seasons/" + entry["id"].lower() + ".json"
        row = {**old, "file": entry["file"]}
        row.pop("themeLabel", None)
        yield old, row, entry


def transform(path, schedule, undo=False):
    if path != CALENDAR:
        return schedule
    table = {
        before["date"]: (after, before) if undo else (before, after) for before, after, _ in changes()
    }
    rows = schedule["releases"]
    if undo and not any(row["file"].startswith("complete-seasons/") for row in rows):
        return schedule
    result = []
    for row in rows:
        if row["date"] in table:
            expected, replacement = table.pop(row["date"])
            assert row == expected, "Unexpected NFL release " + row["date"]
            row = replacement
        result.append(row)
    assert not table, "Missing NFL replacements"
    return {**schedule, "releases": result}


def check():
    def sha(file):
        return hashlib.sha256(file.read_bytes()).hexdigest()

    assert sha(BASE / "stats.json.gz") == json.loads((BASE / "changes.json").read_bytes())["stats"]
    for original, replacement, entry in changes():
        for row, key in [(original, "prior"), (replacement, "sha256")]:
            assert sha(ROOT / "dist/nfl" / row["file"]) == entry[key], row["file"]
    for sport in ("nfl", "mlb"):
        folder = ROOT / "dist" / sport
        for row in json.loads((folder / "schedule.json").read_bytes())["releases"]:
            if row["date"] <= "2026-12-30":
                continue
            game = json.loads((folder / row["file"]).read_bytes())
            hit = cutoff_in(row, game)
            assert not hit, (sport, row["date"], hit)


if __name__ == "__main__":
    check()
    print("No partial season cutoffs detected in the sports schedules after December 30, 2026.")
