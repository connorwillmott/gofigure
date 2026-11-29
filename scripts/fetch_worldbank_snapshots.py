#!/usr/bin/env python3
"""Fetch public WDI time series for the curated indicator bank (no API key)."""

import csv
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
METRICS = ROOT / "content" / "metrics.tsv"
OUTPUT = ROOT / "work" / "wb-snapshots"
FIRST_YEAR = 2018
LAST_YEAR = 2025
CHUNK_SIZE = 10


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with METRICS.open(encoding="utf-8", newline="") as f:
        codes = [row["code"] for row in csv.DictReader(f, delimiter="\t")]
    codes.extend(["ER.FSH.AQUA.MT", "TX.VAL.TECH.CD"])
    chunks = [codes[i:i + CHUNK_SIZE] for i in range(0, len(codes), CHUNK_SIZE)]
    for number, chunk in enumerate(chunks, 1):
        out = OUTPUT / f"batch-{number:02d}.json"
        url = (
            "https://api.worldbank.org/v2/country/all/indicator/"
            + ";".join(chunk)
            + f"?date={FIRST_YEAR}%3A{LAST_YEAR}&format=json&per_page=30000&source=2"
        )
        result = subprocess.run(
            ["curl", "-fsS", "--max-time", "120", url],
            check=True, capture_output=True, text=True,
        )
        body = json.loads(result.stdout)
        if not isinstance(body, list) or len(body) < 2 or not isinstance(body[1], list):
            raise RuntimeError(f"World Bank returned no observation table for batch {number}")
        if body[0].get("pages", 1) != 1:
            raise RuntimeError(f"Batch {number} paginated; increase per_page before using it")
        out.write_text(json.dumps(body, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"Fetched batch {number}/{len(chunks)} ({len(body[1])} observations)")
    print(f"Snapshots saved under {OUTPUT}")


if __name__ == "__main__":
    main()
