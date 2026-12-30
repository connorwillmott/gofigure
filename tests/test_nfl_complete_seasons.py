import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import nfl_complete_seasons as nfl


class CompleteSeasonTests(unittest.TestCase):
    def test_entire_correction_set_is_reversible(self):
        schedule = json.loads((nfl.ROOT / nfl.CALENDAR).read_bytes())
        old = nfl.transform(nfl.CALENDAR, schedule, undo=True)
        self.assertEqual(nfl.transform(nfl.CALENDAR, old), schedule)
        stale = [
            row
            for row in old["releases"]
            if row["date"] > "2026-12-30"
            and nfl.cutoff_in(row, json.loads((nfl.ROOT / "dist/nfl" / row["file"]).read_bytes()))
        ]
        self.assertEqual(stale, json.loads((nfl.BASE / "original.json").read_bytes()))
        partial = copy.deepcopy(schedule)
        slot = next(i for i, r in enumerate(old["releases"]) if r["date"] == "2027-01-07")
        partial["releases"][slot] = old["releases"][slot]
        with self.assertRaises(AssertionError):
            nfl.transform(nfl.CALENDAR, partial, undo=True)
        nfl.check()

    def test_one_game_or_historical_week_is_safe_but_weekly_snapshots_fail(self):
        sample = {"theme": "Week One", "questions": [{"tidbit": "He scored twice in Week 11."}]}
        self.assertIsNone(nfl.cutoff_in({}, sample))
        self.assertIsNone(nfl.cutoff_in({}, dict(theme="2026 Draft Night", questions=[])))
        self.assertTrue(nfl.cutoff_in({"themeLabel": "The 2026 season · through Week 14"}, sample))
        for field in [
            "year",
            "questionNote",
            "boardTitle",
            "detail",
            "comparisonLabel",
            "tidbit",
            "answer",
        ]:
            for value in [
                "through Week 11",
                "through completed Week 14",
                "thru Wk. 9",
                "weeks 1–13",
                "season to date",
            ]:
                self.assertTrue(nfl.cutoff_in({}, dict(theme="NFL", questions=[{field: value}])))
