#!/usr/bin/env python3
"""Build and source-check the 100-day World Bank edition bank.

The editorial master is content/catalog.sqlite. dist/content/ contains the
small static files the browser needs: a manifest and one file per game.
"""

import argparse
import csv
import glob
import json
import math
import random
import re
import sqlite3
import subprocess
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
METRICS_PATH = ROOT / "content" / "metrics.tsv"
DISTRACTORS_PATH = ROOT / "content" / "distractors.tsv"
EDITION_METRICS_PATH = ROOT / "content" / "edition-metric-overrides.tsv"
DEFAULT_META = ROOT / "content" / "wdi-metadata.json"
OUTPUT = ROOT / "dist" / "content"
MANIFEST = OUTPUT / "manifest.json"
DB_PATH = ROOT / "content" / "catalog.sqlite"
START_DATE = "2026-11-27"
MIN_COUNTRIES = 50
LAST_YEAR = 2025
FIRST_YEAR = 2018

COUNTRY_OVERRIDES = {
    "Congo, Dem. Rep.": "DR Congo", "Congo, Rep.": "Republic of the Congo",
    "Korea, Rep.": "South Korea", "Korea, Dem. People's Rep.": "North Korea",
    "Egypt, Arab Rep.": "Egypt", "Iran, Islamic Rep.": "Iran",
    "Gambia, The": "The Gambia", "Bahamas, The": "Bahamas",
    "Russian Federation": "Russia", "Turkiye": "Türkiye",
    "Venezuela, RB": "Venezuela", "Hong Kong SAR, China": "Hong Kong",
    "Macao SAR, China": "Macao", "Slovak Republic": "Slovakia",
    "Micronesia, Fed. Sts.": "Micronesia", "Lao PDR": "Laos",
    "Syrian Arab Republic": "Syria", "Yemen, Rep.": "Yemen",
    "Kyrgyz Republic": "Kyrgyzstan", "Cabo Verde": "Cape Verde",
    "Cote d'Ivoire": "Ivory Coast", "Brunei Darussalam": "Brunei",
    "Czechia": "Czechia", "Türkiye": "Türkiye",
    "Somalia, Fed. Rep.": "Somalia",
}
LEVELS = ["Easy", "Moderate", "Easy", "Medium", "Expert"]
TYPES = ["choice", "choice", "free", "free", "ranking"]


def read_metrics():
    with METRICS_PATH.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    if len(rows) != 100 or len({m["code"] for m in rows}) != 100:
        raise ValueError("metrics.tsv must contain exactly 100 unique indicator definitions")
    for m in rows:
        m["aliases"] = [v.strip() for v in m["aliases"].split("|") if v.strip()]
    return rows


def read_distractor_overrides():
    if not DISTRACTORS_PATH.exists():
        return {}
    with DISTRACTORS_PATH.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    overrides = {}
    for row in rows:
        options = [row[f"distractor_{n}"] for n in range(1, 4)]
        if row["code"] in overrides or len(set(options)) != 3:
            raise ValueError(f"Invalid or duplicate distractor override for {row['code']}")
        overrides[row["code"]] = options
    return overrides


def read_edition_metric_overrides():
    if not EDITION_METRICS_PATH.exists():
        return {}
    with EDITION_METRICS_PATH.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    overrides = {}
    for row in rows:
        key = (row["edition"], int(row["slot"]))
        if key in overrides or key[1] not in range(1, 6):
            raise ValueError(f"Invalid or duplicate edition metric override for {key}")
        overrides[key] = row["code"]
    return overrides


def flag(iso2):
    if len(iso2) != 2 or not iso2.isalpha():
        return ""
    return "".join(chr(127397 + ord(char)) for char in iso2.upper())


def compact_number(value):
    magnitude = abs(value)
    for scale, suffix in ((1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")):
        if magnitude >= scale:
            return f"{value / scale:,.1f}{suffix}"
    if value.is_integer():
        return f"{value:,.0f}"
    return f"{value:,.1f}"


def figure(m, raw):
    value = float(raw)
    fmt = m["format"]
    if fmt in {"compact", "money", "money_pc", "money_pc_int", "area", "volume", "mass"}:
        return compact_number(value)
    return f"{value:,.1f}"


def unit_format(m):
    fmt, unit = m["format"], m["unit"]
    if fmt == "money":
        return {"prefix": unit}
    if fmt == "money_pc":
        return {"prefix": unit, "suffix": "/person"}
    if fmt == "money_pc_int":
        return {"prefix": unit, "suffix": "/person"}
    return {"suffix": unit}


def choice_group(fmt):
    if fmt == "percent": return "share"
    if fmt in {"money", "money_pc", "money_pc_int"}: return "money"
    if fmt in {"compact", "area", "volume", "mass"}: return "quantity"
    return "rate"


def token_set(text):
    stop = {"the", "of", "in", "to", "by", "per", "a", "and", "for", "from", "with", "share", "people", "country"}
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 3 and w not in stop}


def shown_magnitude(metric, raw):
    shown = figure(metric, raw).replace(",", "")
    match = re.fullmatch(r"(-?\d+(?:\.\d+)?)([KMBT]?)", shown)
    if not match:
        return math.log10(max(abs(float(raw)), 1e-12))
    scale = {"": 1, "K": 1e3, "M": 1e6, "B": 1e9, "T": 1e12}[match.group(2)]
    return math.log10(max(abs(float(match.group(1)) * scale), 1e-12))


def rank_similarity(left, right):
    common = [(a["rank"], b["rank"]) for code, a in left.items()
              if a["rank"] <= 10 and (b := right.get(code)) and b["rank"] <= 10]
    concordant = discordant = 0
    for i, (a1, b1) in enumerate(common):
        for a2, b2 in common[i + 1:]:
            product = (a1 - a2) * (b1 - b2)
            concordant += product > 0
            discordant += product < 0
    return (concordant - discordant) / max(1, concordant + discordant)


def make_options(metric, metrics, rng):
    override = read_distractor_overrides().get(metric["code"])
    if override:
        labels = {m["label"] for m in metrics}
        if any(label not in labels for label in override) or metric["label"] in override:
            raise ValueError(f"Invalid curated distractor override for {metric['code']}")
        return [metric["label"], *override]
    group = choice_group(metric["format"])
    target_tokens = token_set(metric["label"])
    candidates = [m for m in metrics if m["code"] != metric["code"] and m["family"] != metric["family"]]
    same_group = [m for m in candidates if choice_group(m["format"]) == group]
    sensible = [m for m in same_group if not (target_tokens & token_set(m["label"]))]
    pool = sensible or same_group or candidates
    target_rows = {row["iso2"]: row for row in metric["observations"][:10]}
    scored = []
    for candidate in pool:
        candidate_rows = {row["iso2"]: row for row in candidate.get("observations", [])}
        common = [(target_rows[code], candidate_rows[code]) for code in target_rows
                  if code in candidate_rows]
        overlap = sum(row["rank"] <= 10 for _, row in common)
        if common:
            scale_distance = sum(abs(shown_magnitude(metric, left["raw"])
                                     - shown_magnitude(candidate, right["raw"]))
                                 for left, right in common) / len(common)
        else:
            scale_distance = 3.0
        similarity = rank_similarity(target_rows, candidate_rows)
        score = (scale_distance * 0.8 + abs(overlap - 3) * 0.12
                 + max(0, abs(similarity) - 0.7) * 0.4
                 + (0.1 if family_domain(metric["family"]) == family_domain(candidate["family"]) else 0)
                 + rng.random() * 0.04)
        scored.append((score, candidate))
    scored.sort(key=lambda item: item[0])
    # Prefer broad subject variety, but don't force an out-of-scale option just
    # to get three different families.
    result = []
    chosen = []
    while scored and len(result) < 3:
        def adjusted(item):
            score, candidate = item
            repeated_family = sum(other["family"] == candidate["family"] for other in chosen)
            repeated_domain = sum(family_domain(other["family"]) == family_domain(candidate["family"])
                                  for other in chosen)
            return score + repeated_family * 0.42 + repeated_domain * 0.12
        selected = min(scored, key=adjusted)
        scored.remove(selected)
        candidate = selected[1]
        chosen.append(candidate)
        result.append(candidate["label"])
    if len(result) < 3:
        for m in candidates:
            if m["label"] not in result and m["label"] != metric["label"]:
                result.append(m["label"])
            if len(result) == 3:
                break
    if len(result) != 3:
        raise ValueError(f"Not enough answer choices for {metric['label']}")
    return [metric["label"], *result]


def family_domain(family):
    return {
        "people": "people", "age": "people", "cities": "people",
        "economy": "money", "trade": "money", "work": "money", "finance": "money",
        "land": "nature", "nature": "nature", "environment": "nature", "energy": "nature", "food": "nature",
        "health": "wellbeing", "education": "wellbeing", "society": "wellbeing",
        "digital": "infrastructure", "transport": "infrastructure", "travel": "infrastructure",
    }.get(family, family)


def build_snapshots(metrics, snapshot_files, metadata_file, country_codes):
    metadata_response = json.loads(metadata_file.read_text(encoding="utf-8"))
    meta = metadata_response.get("indicators", metadata_response[1] if isinstance(metadata_response, list) else [])
    metadata = {item["id"]: item for item in meta}
    observation_map = defaultdict(lambda: defaultdict(dict))
    api_updated = {}
    for path in snapshot_files:
        body = json.loads(Path(path).read_text(encoding="utf-8"))
        if not isinstance(body, list) or len(body) < 2 or not isinstance(body[1], list):
            raise ValueError(f"Invalid World Bank response: {path}")
        updated = body[0].get("lastupdated")
        for row in body[1]:
            code = row["indicator"]["id"]
            api_updated[code] = updated
            if code not in {m["code"] for m in metrics} or row.get("value") is None:
                continue
            iso2 = row.get("country", {}).get("id", "")
            if iso2 not in country_codes or row.get("obs_status") == "F":
                continue
            year = int(row["date"])
            observation_map[code][year][iso2] = {
                "name": COUNTRY_OVERRIDES.get(row["country"]["value"], row["country"]["value"]),
                "raw": float(row["value"]),
            }

    curated = []
    for metric in metrics:
        official = metadata.get(metric["code"])
        source_id = (official.get("sourceId") if "sourceId" in official
                     else official.get("source", {}).get("id")) if official else None
        if not official or source_id != "2":
            raise ValueError(f"{metric['code']} is not a World Development Indicators series")
        years = observation_map.get(metric["code"], {})
        chosen_year = next((y for y in range(LAST_YEAR, FIRST_YEAR - 1, -1)
                            if len(years.get(y, {})) >= MIN_COUNTRIES), None)
        if chosen_year is None:
            raise ValueError(f"{metric['code']} has fewer than {MIN_COUNTRIES} country observations")
        ordered = sorted(years[chosen_year].items(), key=lambda item: (-item[1]["raw"], item[1]["name"]))
        observations = []
        for rank, (iso2, item) in enumerate(ordered, 1):
            item["iso2"] = iso2
            item["rank"] = rank
            observations.append(item)
        metric = dict(metric)
        metric.update({"officialName": official["name"], "year": chosen_year,
                       "sourceUpdated": api_updated.get(metric["code"]),
                       "sourceUrl": f"https://data.worldbank.org/indicator/{metric['code']}?end={chosen_year}&start={chosen_year}",
                       "apiUrl": f"https://api.worldbank.org/v2/country/all/indicator/{metric['code']}?date={chosen_year}&format=json&per_page=300&source=2",
                       "observations": observations})
        curated.append(metric)

    # Feedback clues are generated from reviewed subject families, never from
    # raw country guesses. Exact acceptance remains tied to each metric's aliases.
    for metric in curated:
        related = [m["label"] for m in curated if m["code"] != metric["code"] and m["family"] == metric["family"]]
        nearby = [m["label"] for m in curated if m["code"] != metric["code"]
                  and family_domain(m["family"]) == family_domain(metric["family"])]
        metric["hot"] = related[:8]
        metric["warm"] = [label for label in nearby if label not in metric["hot"]][:12]
        metric["aliases"] = list(dict.fromkeys([metric["label"], metric["officialName"], *metric["aliases"]]))
    return curated


def metric_puzzle(metric, slot, seed, rows_count=10):
    rows = metric["observations"]
    rng = random.Random(seed)
    question_note = None
    if metric["code"] in {"SE.PRM.ENRR", "SE.SEC.ENRR", "SE.TER.ENRR"}:
        question_note = "Gross enrollment counts students of all ages against the population in the official school-age group, so it can exceed 100%."
    elif metric["code"] == "SE.PRM.CMPT.ZS":
        question_note = "This rate counts entrants to the final primary grade regardless of age against the population at the official entry age; age differences and population estimates can push it over 100%."
    detail = (
        f"{metric['year']} · {metric['officialName']}. Ranked among {len(rows)} countries with a reported value. "
        f"World Bank data release last updated {metric['sourceUpdated']}; retrieved 2026-11-28. Display values are rounded."
    )
    if question_note:
        detail += " " + question_note
    puzzle = {
        "level": LEVELS[slot - 1], "answer": metric["label"], "aliases": metric["aliases"],
        "hot": metric["hot"], "warm": metric["warm"], "detail": detail,
        "source": metric["sourceUrl"], "sourceApi": metric["apiUrl"],
        "attribution": "World Bank · World Development Indicators",
        "year": metric["year"], "indicatorCode": metric["code"], "metricFamily": metric["family"],
        "unitFormat": unit_format(metric),
        "rows": [[flag(item["iso2"]), item["name"], figure(metric, item["raw"]), item["rank"]]
                 for item in rows[:rows_count]],
        "type": TYPES[slot - 1],
    }
    if question_note:
        puzzle["questionNote"] = question_note
    # Retain the odd-one-out and ranking datasets' ten visible reference rows.
    if slot in (3, 5):
        puzzle["type"] = "free" if slot == 3 else "ranking"
    if slot == 5:
        puzzle["options"] = [puzzle["answer"]]
    else:
        puzzle["options"] = make_options(metric, METRIC_CACHE, rng)
    return puzzle


METRIC_CACHE = []


def choose_schedule(metrics, odd_metric, game_number, history, rng):
    available = [m for m in metrics if m["code"] != odd_metric["code"]]
    chosen = []
    chosen_families = {odd_metric["family"]}
    recent_ids = {code for past in history[-6:] for code in past}
    for slot in range(5):
        eligible = [m for m in available if m["code"] not in {x["code"] for x in chosen}
                    and m["family"] not in chosen_families]
        if slot == 4:
            eligible = [m for m in eligible
                        if len({figure(m, row["raw"]) for row in m["observations"][:10]}) >= 4]
            if not eligible:
                raise ValueError(f"No ranking metric has four distinct displayed values for edition {game_number}")
        if slot < 2:
            preferred = [m for m in eligible if choice_group(m["format"]) in {"share", "money", "quantity"}]
            if len(preferred) >= 2 - slot:
                eligible = preferred
        eligible.sort(key=lambda m: (m["code"] in recent_ids, m["code"]))
        # A seeded sample from the least recently shown candidates keeps the
        # daily run varied without making the rotation unpredictable.
        cutoff = min(16, len(eligible))
        candidate = rng.choice(eligible[:cutoff])
        chosen.append(candidate)
        chosen_families.add(candidate["family"])
    history.append({m["code"] for m in chosen} | {odd_metric["code"]})
    return chosen


def persist_metrics(db_path, metrics):
    db = sqlite3.connect(db_path)
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript("""
      CREATE TABLE IF NOT EXISTS metric_snapshots (
        code TEXT PRIMARY KEY, label TEXT NOT NULL, official_name TEXT NOT NULL,
        family TEXT NOT NULL, reference_year INTEGER NOT NULL, source_url TEXT NOT NULL,
        source_api_url TEXT NOT NULL, attribution TEXT NOT NULL, source_updated TEXT,
        retrieved_at TEXT NOT NULL, unit_format_json TEXT NOT NULL, country_count INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS metric_observations (
        code TEXT NOT NULL REFERENCES metric_snapshots(code) ON DELETE CASCADE,
        reference_year INTEGER NOT NULL, source_rank INTEGER NOT NULL, country_code TEXT NOT NULL,
        country TEXT NOT NULL, raw_value REAL NOT NULL, display_value TEXT NOT NULL,
        PRIMARY KEY(code,reference_year,country_code)
      );
      CREATE INDEX IF NOT EXISTS metric_observations_rank_idx ON metric_observations(code,reference_year,source_rank);
    """)
    for m in metrics:
        db.execute("INSERT OR REPLACE INTO metric_snapshots VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", (
            m["code"], m["label"], m["officialName"], m["family"], m["year"], m["sourceUrl"], m["apiUrl"],
            "World Bank · World Development Indicators", m["sourceUpdated"], "2026-11-28",
            json.dumps(unit_format(m), ensure_ascii=False), len(m["observations"])))
        db.execute("DELETE FROM metric_observations WHERE code=?", (m["code"],))
        db.executemany("INSERT INTO metric_observations VALUES(?,?,?,?,?,?,?)", [
            (m["code"], m["year"], item["rank"], item["iso2"], item["name"], item["raw"], figure(m, item["raw"]))
            for item in m["observations"]])
    db.commit()
    db.close()


def store_edition(db_path, edition):
    db = sqlite3.connect(db_path)
    db.execute("INSERT OR REPLACE INTO editions(id,day_index,is_playtest,payload_json) VALUES(?,?,0,?)",
               (edition["id"], edition["index"], json.dumps(edition["payload"], ensure_ascii=False, separators=(",", ":"))))
    db.commit(); db.close()


def build(snapshot_files, metadata_file):
    metrics = read_metrics()
    codes_text = re.search(r"const countryCodes = `([^`]+)`", (ROOT / "dist" / "game.js").read_text())
    if not codes_text:
        raise ValueError("Could not read the country's ISO list from game.js")
    country_codes = set(codes_text.group(1).split())
    sourced = build_snapshots(metrics, snapshot_files, metadata_file, country_codes)
    global METRIC_CACHE
    METRIC_CACHE = sourced
    persist_metrics(DB_PATH, sourced)

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    existing = {entry["id"]: entry for entry in manifest["editions"]}
    old_odd_codes = {"AG.LND.TOTL.K2", "IS.SHP.GOOD.TU", "AG.LND.FRST.K2", "IS.AIR.PSGR", "SP.POP.TOTL", "ER.H2O.INTR.K3"}
    odd_pool = [m for m in sourced if m["code"] not in old_odd_codes and any(
        6 <= row["rank"] <= 50 and figure(m, row["raw"]) != figure(m, m["observations"][4]["raw"])
        and row["raw"] < m["observations"][4]["raw"] for row in m["observations"])]
    if len(odd_pool) < 93:
        raise ValueError(f"Only {len(odd_pool)} unique odd-one-out metrics are available; need 93")
    # Preserve the seven current editions. Give every additional day its own
    # category for round three, and vary the decoy's real rank from 6 through 50.
    rng = random.Random(726100)
    rng.shuffle(odd_pool)
    odd_metrics = odd_pool[:93]
    edition_metric_overrides = read_edition_metric_overrides()
    metrics_by_code = {metric["code"]: metric for metric in sourced}
    history = []
    all_entries = [existing[f"RF-{n:03d}"] for n in range(1, 8)]
    new_editions = []
    for day_index, odd_metric in enumerate(odd_metrics, start=7):
        game_number = day_index + 1
        code_id = f"RF-{game_number:03d}"
        schedule_rng = random.Random(20261127 + day_index)
        core = choose_schedule(sourced, odd_metric, game_number, history, schedule_rng)
        for (edition_id, slot), code in edition_metric_overrides.items():
            if edition_id != code_id:
                continue
            if code not in metrics_by_code:
                raise ValueError(f"{code_id} metric override references unknown indicator {code}")
            core[slot - 1] = metrics_by_code[code]
        core_codes = [metric["code"] for metric in core]
        if len(core_codes) != len(set(core_codes)):
            raise ValueError(f"{code_id} metric overrides duplicate a question category")
        if odd_metric["code"] in core_codes:
            raise ValueError(f"{code_id} repeats its odd-one-out category in the base questions")
        questions = [metric_puzzle(metric, slot, f"{code_id}:{slot}") for slot, metric in enumerate(core, 1)]
        # Each daily question has a single reference-year snapshot and ten
        # countries; the ranking remains a four-country challenge at play time.
        decoy_rank = 6 + ((day_index * 13 + 9) % 45)
        rows = odd_metric["observations"]
        fifth_raw = rows[4]["raw"]
        safe_decoys = [row for row in rows if 6 <= row["rank"] <= 50
                       and row["raw"] < fifth_raw
                       and figure(odd_metric, row["raw"]) != figure(odd_metric, fifth_raw)]
        if not safe_decoys:
            raise ValueError(f"{odd_metric['label']} has no visibly distinct odd-one-out rank")
        requested = next((row for row in safe_decoys if row["rank"] == decoy_rank), None)
        decoy = requested or safe_decoys[(game_number * 7) % len(safe_decoys)]
        odd = metric_puzzle(odd_metric, 3, f"{code_id}:odd", rows_count=10)
        odd["oddOut"] = {"flag": flag(decoy["iso2"]), "country": decoy["name"],
                         "value": figure(odd_metric, decoy["raw"]), "rank": decoy_rank}
        odd["type"] = "odd-one-out"
        payload = {"schemaVersion": 1, "id": code_id, "questions": questions,
                   "countryGames": {"oddOneOut": odd}}
        path = OUTPUT / "editions" / f"{code_id}.json"
        path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        new_editions.append({"id": code_id, "index": day_index,
                             "file": f"editions/{code_id}.json", "payload": payload})
        all_entries.append({"id": code_id, "index": day_index, "file": f"editions/{code_id}.json"})

    manifest["schemaVersion"] = 2
    manifest["cycleStartDate"] = START_DATE
    manifest["sourceCatalog"] = "SQLite editorial catalog; World Bank WDI snapshots"
    manifest["editions"] = all_entries
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    db = sqlite3.connect(DB_PATH)
    for edition in new_editions:
        db.execute("INSERT OR REPLACE INTO editions(id,day_index,is_playtest,payload_json) VALUES(?,?,0,?)",
                   (edition["id"], edition["index"], json.dumps(edition["payload"], ensure_ascii=False, separators=(",", ":"))))
    db.commit(); db.close()
    print(f"Built {len(new_editions)} new editions from {len(sourced)} sourced indicators; preserved RF-001–RF-007.")
    print("Each new odd-one-out uses a unique category and a real rank from 6 to 50.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--metadata", type=Path, default=DEFAULT_META)
    parser.add_argument("--snapshots", default=str(ROOT / "work" / "wb-snapshots" / "batch-*.json"), help="Glob of World Bank API JSON snapshots")
    args = parser.parse_args()
    files = sorted(glob.glob(args.snapshots))
    if not files:
        raise SystemExit(f"No World Bank snapshots matched {args.snapshots}")
    build(files, args.metadata)


if __name__ == "__main__":
    main()
