#!/usr/bin/env python3
"""Import, validate, and export Go Figure's SQLite editorial catalog.

SQLite is the editable source of truth. The static site receives a manifest and
one small JSON payload per edition, so a browser never downloads the whole bank.
"""

import argparse
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB = ROOT / "content" / "catalog.sqlite"
DEFAULT_MANIFEST = ROOT / "dist" / "content" / "manifest.json"

SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS editions (
  id TEXT PRIMARY KEY,
  day_index INTEGER NOT NULL,
  is_playtest INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS datasets (
  id INTEGER PRIMARY KEY,
  edition_id TEXT NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  reference_year TEXT,
  source_url TEXT,
  attribution TEXT,
  payload_json TEXT NOT NULL,
  UNIQUE(edition_id, slot, role)
);
CREATE TABLE IF NOT EXISTS country_values (
  dataset_id INTEGER NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  source_rank INTEGER,
  flag TEXT,
  country TEXT NOT NULL,
  display_value TEXT,
  PRIMARY KEY(dataset_id, position)
);
CREATE INDEX IF NOT EXISTS datasets_title_idx ON datasets(title);
CREATE INDEX IF NOT EXISTS country_values_country_idx ON country_values(country);
"""


def connect(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.executescript(SCHEMA)
    return db


def source_year(detail):
    if not isinstance(detail, str):
        return None
    year = detail.split(" · ", 1)[0].split("–", 1)[0].strip()
    return year if year.isdigit() else None


def add_dataset(db, edition_id, slot, role, dataset):
    if not isinstance(dataset, dict):
        return
    title = dataset.get("answer") or dataset.get("category") or dataset.get("title") or role
    cur = db.execute(
        """INSERT INTO datasets
           (edition_id,slot,role,title,reference_year,source_url,attribution,payload_json)
           VALUES(?,?,?,?,?,?,?,?)""",
        (edition_id, slot, role, title, source_year(dataset.get("detail")),
         dataset.get("source"), dataset.get("attribution"),
         json.dumps(dataset, ensure_ascii=False, separators=(",", ":"))),
    )
    rows = dataset.get("rows") or []
    for position, row in enumerate(rows, start=1):
        if not isinstance(row, list) or len(row) < 2:
            continue
        db.execute(
            "INSERT INTO country_values VALUES(?,?,?,?,?,?)",
            (cur.lastrowid, position, row[3] if len(row) > 3 else position,
             row[0] if len(row) > 0 else "", row[1], row[2] if len(row) > 2 else ""),
        )


def import_bank(db, manifest_path):
    manifest = json.loads(manifest_path.read_text())
    entries = [(item["id"], item["index"], manifest_path.parent / item["file"], False)
               for item in manifest["editions"]]
    if manifest.get("playtestFile"):
        entries.append(("playtest", len(entries), manifest_path.parent / manifest["playtestFile"], True))
    db.execute("DELETE FROM editions")
    for edition_id, day_index, path, is_playtest in entries:
        payload = json.loads(path.read_text())
        db.execute("INSERT INTO editions VALUES(?,?,?,?)",
                   (edition_id, day_index, int(is_playtest),
                    json.dumps(payload, ensure_ascii=False, separators=(",", ":"))))
        for slot, dataset in enumerate(payload.get("questions", []), start=1):
            add_dataset(db, edition_id, slot, "question", dataset)
        odd = payload.get("countryGames", {}).get("oddOneOut")
        if odd:
            add_dataset(db, edition_id, 3, "odd_one_out", odd)
    db.commit()
    return manifest


def validate(db):
    errors = []
    editions = list(db.execute("SELECT * FROM editions ORDER BY day_index"))
    daily = [edition for edition in editions if not edition["is_playtest"]]
    if len(daily) != 100:
        errors.append(f"catalog has {len(daily)} daily editions; expected exactly 100")
    expected_ids = [f"RF-{number:03d}" for number in range(1, 101)]
    actual_ids = [edition["id"] for edition in daily]
    if actual_ids != expected_ids:
        errors.append("daily editions must be RF-001 through RF-100 in order")
    odd_categories = {}
    observations = {(row["code"], row["reference_year"], row["country"]): row
                    for row in db.execute("SELECT code,reference_year,country,source_rank,display_value FROM metric_observations")}
    for edition in editions:
        payload = json.loads(edition["payload_json"])
        if payload.get("id") != edition["id"] and not edition["is_playtest"]:
            errors.append(f"{edition['id']}: payload id does not match catalog id")
        questions = payload.get("questions", [])
        if len(questions) != 5:
            errors.append(f"{edition['id']}: has {len(questions)} base questions, expected 5")
        expected_types = ["choice", "choice", "free", "free", "ranking"]
        for slot, question in enumerate(questions, 1):
            if slot <= len(expected_types) and question.get("type") != expected_types[slot - 1]:
                errors.append(f"{edition['id']} Q{slot}: type is {question.get('type')!r}, expected {expected_types[slot - 1]!r}")
            if not question.get("source") or not str(question["source"]).startswith("https://"):
                errors.append(f"{edition['id']} Q{slot}: missing HTTPS source")
            if not question.get("attribution"):
                errors.append(f"{edition['id']} Q{slot}: missing source attribution")
            rows = question.get("rows", [])
            code = question.get("indicatorCode")
            year = question.get("year")
            # Editions 008–100 were built directly from the saved World Bank
            # snapshots. Compare each displayed value and rank to that source
            # record so accidental payload edits cannot silently drift.
            if not edition["is_playtest"] and int(edition["id"][-3:]) >= 8 and code and year:
                for row in rows:
                    if not isinstance(row, list) or len(row) < 4:
                        errors.append(f"{edition['id']} Q{slot}: malformed source row")
                        continue
                    source_row = observations.get((code, int(year), row[1]))
                    if not source_row or source_row["source_rank"] != row[3] or source_row["display_value"] != row[2]:
                        errors.append(f"{edition['id']} Q{slot}: {row[1]} does not match its saved source snapshot")
            if slot != 5 and len(rows) < 10:
                errors.append(f"{edition['id']} Q{slot}: has {len(rows)} countries; needs at least 10")
            if slot == 5 and len(rows) < 4:
                errors.append(f"{edition['id']} Q5: ranking needs at least four source countries")
            if slot == 5 and len({str(row[2]) for row in rows if isinstance(row, list) and len(row) > 2}) < 4:
                errors.append(f"{edition['id']} Q5: ranking needs at least four visibly distinct values")
            countries = [str(row[1]).casefold() for row in rows if isinstance(row, list) and len(row) > 1]
            if len(countries) != len(set(countries)):
                errors.append(f"{edition['id']} Q{slot}: duplicate country rows")
            if slot <= 2:
                options = question.get("options", [])
                if len(options) != 4 or len({str(option).casefold() for option in options}) != 4:
                    errors.append(f"{edition['id']} Q{slot}: expected four distinct multiple-choice options")
                if question.get("answer") not in options:
                    errors.append(f"{edition['id']} Q{slot}: correct answer is missing from the choices")
        odd = payload.get("countryGames", {}).get("oddOneOut")
        if not edition["is_playtest"]:
            if not odd:
                errors.append(f"{edition['id']}: missing odd-one-out dataset")
            else:
                if not odd.get("source") or not str(odd["source"]).startswith("https://"):
                    errors.append(f"{edition['id']} odd-one-out: missing HTTPS source")
                if not odd.get("attribution"):
                    errors.append(f"{edition['id']} odd-one-out: missing source attribution")
                odd_rows = odd.get("rows", [])
                odd_countries = [str(row[1]).casefold() for row in odd_rows if isinstance(row, list) and len(row) > 1]
                if len(odd_rows) < 10:
                    errors.append(f"{edition['id']} odd-one-out: has {len(odd_rows)} countries; needs at least 10")
                if len(odd_countries) != len(set(odd_countries)):
                    errors.append(f"{edition['id']} odd-one-out: duplicate country rows")
                if [row[3] for row in odd_rows[:5] if isinstance(row, list) and len(row) > 3] != [1, 2, 3, 4, 5]:
                    errors.append(f"{edition['id']} odd-one-out: reference list does not begin with source ranks 1–5")
                category = odd.get("indicatorCode") or odd.get("answer")
                if category in odd_categories:
                    errors.append(f"{edition['id']} odd-one-out repeats {category} from {odd_categories[category]}")
                else:
                    odd_categories[category] = edition["id"]
                decoy_rank = odd.get("oddOut", {}).get("rank")
                odd_code = odd.get("indicatorCode")
                odd_year = odd.get("year")
                odd_decoy = odd.get("oddOut", {})
                if not edition["is_playtest"] and int(edition["id"][-3:]) >= 8 and odd_code and odd_year:
                    source_decoy = observations.get((odd_code, int(odd_year), odd_decoy.get("country")))
                    if (not source_decoy or source_decoy["source_rank"] != odd_decoy.get("rank")
                            or source_decoy["display_value"] != odd_decoy.get("value")):
                        errors.append(f"{edition['id']} odd-one-out: decoy does not match its saved source snapshot")
                if edition["id"] >= "RF-008" and not (isinstance(decoy_rank, int) and 6 <= decoy_rank <= 50):
                    errors.append(f"{edition['id']} odd-one-out: decoy rank must be from 6 to 50")
                if odd_rows and odd.get("oddOut", {}).get("value") == odd_rows[4][2]:
                    errors.append(f"{edition['id']} odd-one-out: decoy ties the fifth-place value after rounding")
    return errors


def export_bank(db, output, manifest_template):
    output.mkdir(parents=True, exist_ok=True)
    template = json.loads(manifest_template.read_text())
    entries = []
    for row in db.execute("SELECT * FROM editions WHERE is_playtest=0 ORDER BY day_index"):
        relative = f"editions/{row['id']}.json"
        (output / relative).parent.mkdir(parents=True, exist_ok=True)
        payload = json.loads(row["payload_json"])
        (output / relative).write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
        entries.append({"id": row["id"], "index": row["day_index"], "file": relative})
    playtest = db.execute("SELECT payload_json FROM editions WHERE is_playtest=1").fetchone()
    if playtest:
        (output / "editions" / "playtest.json").write_text(
            json.dumps(json.loads(playtest[0]), ensure_ascii=False, indent=2) + "\n")
    template["editions"] = entries
    (output / "manifest.json").write_text(json.dumps(template, ensure_ascii=False, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("import", "validate", "export"))
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument("--out", type=Path, default=ROOT / "dist" / "content")
    args = parser.parse_args()
    db = connect(args.db)
    if args.command == "import":
        import_bank(db, args.manifest)
        print(f"Imported {db.execute('SELECT count(*) FROM editions').fetchone()[0]} editions into {args.db}")
    elif args.command == "validate":
        errors = validate(db)
        if errors:
            print("Catalog validation findings:")
            print("\n".join(f"- {error}" for error in errors))
            raise SystemExit(1)
        print("Catalog checks passed")
    else:
        export_bank(db, args.out, args.manifest)
        print(f"Exported daily edition files to {args.out}")


if __name__ == "__main__":
    main()
