import json
import subprocess
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from scripts import release_schedule as schedule


class ReleaseScheduleTests(unittest.TestCase):
    today = date(2026, 12, 17)

    def days(self, count):
        return {self.today + timedelta(days=offset) for offset in range(count)}

    def test_monitor_covers_the_same_calendars_as_home(self):
        result = subprocess.check_output(
            ["node", "-p", "JSON.stringify(require('./dist/games.js').definitions)"],
            cwd=schedule.ROOT, text=True)
        self.assertEqual(schedule.CALENDARS, {
            game["name"]: game["calendar"].lstrip("/") for game in json.loads(result)
        })

    def test_exactly_fourteen_days_including_today_is_enough(self):
        calendars = {name: self.days(14) for name in schedule.CALENDARS}
        self.assertFalse(schedule.runway_report(calendars, self.today, 14)[0])
        for name in calendars:
            with self.subTest(category=name):
                short = {**calendars, name: self.days(13)}
                self.assertTrue(schedule.runway_report(short, self.today, 14)[0])
                self.assertFalse(schedule.runway_report(short, self.today, 0)[0])

    def test_gap_ends_a_run_but_does_not_remove_later_days_from_the_total(self):
        calendars = {name: self.days(19) for name in schedule.CALENDARS}
        calendars["History"].remove(date(2026, 12, 22))
        calendars["Nature & Science"] = self.days(7)
        calendars["Pop Culture"] = self.days(18)
        low, report = schedule.runway_report(calendars, self.today, 14)
        self.assertTrue(low)
        self.assertIn("| History | 5 | 2026-12-21 | 2026-12-22 |", report)
        self.assertIn("fewer than 6 games is 2026-12-22", report)
        self.assertIn("fewer than 4 games is 2027-01-05", report)
        calendars["History"] = self.days(5)
        self.assertIn("fewer than 4 games is 2027-01-04",
                      schedule.runway_report(calendars, self.today, 14)[1])

    def test_empty_calendars_report_today(self):
        low, report = schedule.runway_report({name: set() for name in schedule.CALENDARS}, self.today, 14)
        self.assertTrue(low)
        self.assertIn("| World | 0 | — | 2026-12-17 |", report)
        self.assertIn("fewer than 4 games is 2026-12-17", report)

    def test_missing_edition_picker_and_duplicate_dates(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / "mlb"
            folder.mkdir()
            path = folder / "schedule.json"
            row = {"id": "MLB-001", "date": self.today.isoformat(), "file": "game.json"}
            path.write_text(json.dumps({"releases": [row]}))
            self.assertEqual(schedule.available_dates(path, self.today), set())
            game = folder / "game.json"
            game.write_text(json.dumps({"id": row["id"], "playerCatalog": "../players.json"}))
            self.assertEqual(schedule.available_dates(path, self.today), set())
            (folder.parent / "players.json").write_text("[]")
            self.assertEqual(schedule.available_dates(path, self.today), {self.today})
            game.write_text(json.dumps({"id": "MLB-002", "playerCatalog": "../players.json"}))
            self.assertEqual(schedule.available_dates(path, self.today), set())
            path.write_text(json.dumps({"releases": [row, row]}))
            with self.assertRaises(ValueError):
                schedule.available_dates(path, self.today)

    def test_world_uses_the_manifest_and_nfl_supports_legacy_files(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / "nfl"
            folder.mkdir()
            manifest = folder.parent / "manifest.json"
            world = {"id": "THEME-one", "file": "one.json"}
            manifest.write_text(json.dumps({"themeEditions": [world], "releaseSchedule": [
                {"edition": world["id"], "date": self.today.isoformat()}]}))
            self.assertEqual(schedule.available_dates(manifest, self.today), set())
            (folder.parent / world["file"]).write_text(json.dumps(world))
            self.assertEqual(schedule.available_dates(manifest, self.today), {self.today})
            path = folder / "schedule.json"
            row = {"id": "NFL-001", "date": self.today.isoformat(), "file": "one.json"}
            path.write_text(json.dumps({"releases": [row]}))
            (folder / "one.json").write_text('{"entity":"team"}')
            (folder / "players.json").write_text("[]")
            self.assertEqual(schedule.available_dates(path, self.today), set())
            (folder / "teams.json").write_text("[]")
            self.assertEqual(schedule.available_dates(path, self.today), {self.today})
