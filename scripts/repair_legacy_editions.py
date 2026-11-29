#!/usr/bin/env python3
"""Complete short legacy country lists from their cited sources."""

import csv
import glob
import json
import re
from pathlib import Path

from build_wdi_editions import COUNTRY_OVERRIDES, flag, figure, read_metrics

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist" / "content"
CHOICE_OVERRIDES_PATH = ROOT / "content" / "edition-choice-overrides.tsv"
COUNTRY_CODES = set(re.search(r"const countryCodes = `([^`]+)`", (ROOT / "dist" / "game.js").read_text()).group(1).split())
METRICS = {m["code"]: m for m in read_metrics()}

SOURCE_CODES = {
    "Total population": "SP.POP.TOTL",
    "Life expectancy at birth": "SP.DYN.LE00.IN",
    "Container port traffic": "IS.SHP.GOOD.TU",
    "Forest area": "AG.LND.FRST.K2",
    "Land area": "AG.LND.TOTL.K2",
    "GDP per capita": "NY.GDP.PCAP.CD",
    "Farmed fish and seafood production": "ER.FSH.AQUA.MT",
    "Gross domestic product": "NY.GDP.MKTP.CD",
    "Air passengers carried by registered airlines": "IS.AIR.PSGR",
    "Mobile cellular subscriptions": "IT.CEL.SETS",
    "Population density": "EN.POP.DNST",
    "Total fertility rate": "SP.DYN.TFRT.IN",
    "Exports of goods and services": "NE.EXP.GNFS.CD",
    "Renewable internal freshwater resources": "ER.H2O.INTR.K3",
    "Urban population": "SP.URB.TOTL",
    "Share of people aged 65 or older": "SP.POP.65UP.TO.ZS",
    "Wild fish and seafood catch": "ER.FSH.CAPT.MT",
    "Total reserves including gold": "FI.RES.TOTL.CD",
    "Maize production": "AG.PRD.CREL.MT",
    "Agricultural land area": "AG.LND.AGRI.K2",
    "High-technology exports": "TX.VAL.TECH.CD",
    "Personal remittances received": "BX.TRF.PWKR.CD",
    "Potato production": "AG.PRD.CREL.MT",
    "Sugarcane production": "AG.PRD.CREL.MT",
    "Annual births per thousand people": "SP.DYN.CBRT.IN",
    "Departures by registered airlines": "IS.AIR.DPRT",
}


def snapshots():
    result = {}
    for path in glob.glob(str(ROOT / "work" / "wb-snapshots" / "batch-*.json")) + ["/tmp/wb-extra-legacy.json"]:
        if not Path(path).exists():
            continue
        data = json.loads(Path(path).read_text())
        if not isinstance(data, list) or len(data) < 2 or not isinstance(data[1], list):
            continue
        for row in data[1]:
            if row.get("value") is None or row.get("country", {}).get("id") not in COUNTRY_CODES:
                continue
            key = (row["indicator"]["id"], int(row["date"]))
            result.setdefault(key, {})[row["country"]["id"]] = {
                "name": COUNTRY_OVERRIDES.get(row["country"]["value"], row["country"]["value"]),
                "value": float(row["value"]),
            }
    return result


def display(code, value):
    m = METRICS.get(code)
    if m:
        return figure(m, value)
    if code in {"ER.FSH.AQUA.MT", "TX.VAL.TECH.CD", "IT.CEL.SETS", "IP.PAT.RESD", "IS.AIR.PSGR", "IS.AIR.DPRT", "IS.SHP.GOOD.TU", "AG.PRD.CREL.MT"}:
        return f"{value / 1e9:.1f}B" if value >= 1e9 else f"{value / 1e6:.1f}M" if value >= 1e6 else f"{value / 1e3:.1f}K" if value >= 1e3 else f"{value:,.0f}"
    return f"{value:,.1f}"


def fill_from_wdi(puzzle, code, data):
    values = data.get((code, 2022), {})
    if len(values) < 10:
        return False
    ranked = sorted(values.items(), key=lambda pair: (-pair[1]["value"], pair[1]["name"]))
    puzzle["rows"] = [[flag(iso2), item["name"], display(code, item["value"]), rank]
                       for rank, (iso2, item) in enumerate(ranked[:10], 1)]
    puzzle["year"] = 2022
    puzzle["indicatorCode"] = code
    return True


COFFEE = [
    ("Luxembourg", 5.31), ("Finland", 3.77), ("Sweden", 2.59), ("Norway", 2.57),
    ("Denmark", 2.04), ("Austria", 2.03), ("Switzerland", 1.87), ("Netherlands", 1.79),
    ("Greece", 1.71), ("Germany", 1.61), ("Lebanon", 1.60), ("Brazil", 1.58),
    ("Canada", 1.57), ("Belgium", 1.57), ("Slovenia", 1.49), ("France", 1.48),
    ("Croatia", 1.47), ("Italy", 1.44), ("Estonia", 1.44), ("Lithuania", 1.43),
    ("Cyprus", 1.42), ("Portugal", 1.41), ("Czech Republic", 1.25),
    ("United States", 1.22), ("Australia", 1.14), ("Ireland", 1.13),
    ("Spain", 1.06), ("Costa Rica", 1.05), ("Poland", 0.95), ("Japan", 0.93),
]
COUNTRY_ISO = {
    "Luxembourg":"LU", "Finland":"FI", "Sweden":"SE", "Norway":"NO", "Denmark":"DK",
    "Switzerland":"CH", "Netherlands":"NL",
    "Austria":"AT", "Greece":"GR", "Germany":"DE", "Lebanon":"LB", "Brazil":"BR",
    "Canada":"CA", "Belgium":"BE", "Slovenia":"SI", "France":"FR", "Croatia":"HR",
    "Italy":"IT", "Estonia":"EE", "Lithuania":"LT", "Cyprus":"CY", "Portugal":"PT",
    "Czech Republic":"CZ", "United States":"US", "Australia":"AU", "Ireland":"IE",
    "Spain":"ES", "Costa Rica":"CR", "Poland":"PL", "Japan":"JP",
}
WORLD_CUP_FINALS = [
    ("Germany", "DE", 8), ("Brazil", "BR", 7), ("Italy", "IT", 6),
    ("Argentina", "AR", 6), ("France", "FR", 4), ("Netherlands", "NL", 3),
    ("Czechoslovakia", "", 2), ("Hungary", "HU", 2), ("Uruguay", "UY", 2),
    ("Croatia", "HR", 1), ("England", "GB", 1), ("Spain", "ES", 1), ("Sweden", "SE", 1),
]


def coffee_puzzle(puzzle):
    puzzle.update({
        "year": 2025,
        "detail": "2025 · Cafely estimates of daily cups of coffee per person. The source table also reports lifetime totals; countries are re-sorted here by daily cups. Display values are rounded to one decimal.",
        "rows": [[flag(COUNTRY_ISO[country]), country, f"{cups:.1f}", rank]
                 for rank, (country, cups) in enumerate(COFFEE, 1)],
        "attribution": "Cafely · 2025 estimates",
    })


def world_cup_puzzle(puzzle):
    puzzle.update({
        "answer": "Men’s FIFA World Cup final appearances",
        "aliases": ["men's world cup final appearances", "world cup finals reached", "times a country reached the men's world cup final", "fifa world cup finalists", "number of final appearances"],
        "hot": ["Men’s FIFA World Cup titles", "World Cup wins"],
        "warm": ["FIFA World Cup tournament appearances", "World Cup matches won", "Olympic gold medals"],
        "detail": "1930–2022 · Final appearances counted from the men's FIFA World Cup finals list. West Germany is counted with Germany; the 1950 deciding match is treated as a final. Display values are whole appearances.",
        "source": "https://en.wikipedia.org/wiki/List_of_FIFA_World_Cup_finals",
        "attribution": "FIFA World Cup final results, 1930–2022",
        "year": 2022,
        "rows": [[flag(code), country, str(value), rank]
                 for rank, (country, code, value) in enumerate(WORLD_CUP_FINALS, 1)],
        "options": ["Men’s FIFA World Cup final appearances", "Olympic gold medals", "Total population", "International tourist arrivals"],
    })


def main():
    data = snapshots()
    with CHOICE_OVERRIDES_PATH.open(encoding="utf-8", newline="") as f:
        choice_overrides = {
            (row["edition"], int(row["slot"])): [row[f"distractor_{n}"] for n in range(1, 4)]
            for row in csv.DictReader(f, delimiter="\t")
        }
    manifest = json.loads((OUT / "manifest.json").read_text())
    for entry in manifest["editions"]:
        path = OUT / entry["file"]
        payload = json.loads(path.read_text())
        for slot, puzzle in enumerate(payload["questions"], 1):
            code = SOURCE_CODES.get(puzzle.get("answer"))
            if code and puzzle.get("type") != "ranking" and len(puzzle.get("rows", [])) < 10:
                if not fill_from_wdi(puzzle, code, data):
                    raise ValueError(f"Could not extend {entry['id']} {puzzle['answer']} from the cited 2022 WDI snapshot")
            if puzzle.get("answer") == "Daily cups of coffee per person":
                coffee_puzzle(puzzle)
            if puzzle.get("answer") == "Men’s FIFA World Cup titles":
                world_cup_puzzle(puzzle)
            if puzzle.get("answer") == "Number of countries sharing a land border":
                replacement = next((q for p in (OUT / "editions").glob("RF-*.json")
                                    for q in json.loads(p.read_text()).get("questions", [])
                                    if q.get("indicatorCode") == "IT.NET.USER.ZS"), None)
                if not replacement:
                    raise ValueError("No sourced internet-use question was found in the new edition bank")
                replacement = dict(replacement)
                replacement["level"] = puzzle.get("level", "Easy")
                replacement["type"] = puzzle.get("type", "free")
                puzzle.clear(); puzzle.update(replacement)
            override = choice_overrides.get((entry["id"], slot))
            if override:
                puzzle["options"] = [puzzle["answer"], *override]
        path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
    playtest_path = OUT / "editions" / "playtest.json"
    if playtest_path.exists():
        payload = json.loads(playtest_path.read_text())
        for slot, puzzle in enumerate(payload.get("questions", []), 1):
            if puzzle.get("answer") == "Daily cups of coffee per person":
                coffee_puzzle(puzzle)
            if puzzle.get("answer") == "Men’s FIFA World Cup titles":
                world_cup_puzzle(puzzle)
            if puzzle.get("answer") == "Number of countries sharing a land border":
                replacement = next((q for p in (OUT / "editions").glob("RF-*.json")
                                    for q in json.loads(p.read_text()).get("questions", [])
                                    if q.get("indicatorCode") == "IT.NET.USER.ZS"), None)
                if replacement:
                    replacement = dict(replacement); replacement["type"] = "free"
                    puzzle.clear(); puzzle.update(replacement)
            code = SOURCE_CODES.get(puzzle.get("answer"))
            if code and puzzle.get("type") != "ranking" and len(puzzle.get("rows", [])) < 10:
                fill_from_wdi(puzzle, code, data)
            override = choice_overrides.get(("playtest", slot))
            if override:
                puzzle["options"] = [puzzle["answer"], *override]
        playtest_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
    print("Extended short World Bank lists, expanded coffee consumption to 30 sourced countries, and replaced categories with fewer than ten countries.")


if __name__ == "__main__":
    main()
