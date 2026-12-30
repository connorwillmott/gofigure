"""Reconcile regular-season totals independently with the season-level tables."""

import csv
import gzip
import hashlib
import io
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

from extract import FIELDS, base

folder = Path(sys.argv[1])
data = json.load(gzip.open(base / "stats.json.gz"))
metrics = set(FIELDS) - {"before", "scrimmage_yards", "games"}
team = defaultdict(Counter)
for year in range(2006, 2026):
    key = "stats_player_reg_" + str(year)
    raw = gzip.decompress((folder / (key + ".csv.gz")).read_bytes())
    receipt = json.loads((folder / (key + ".csv.receipt.json")).read_bytes())
    assert hashlib.sha256(raw).hexdigest() == receipt["rawSha256"]
    for row in csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))):
        if year >= 2016:
            team[row["player_id"]].update(
                {k: float(row[k]) for k in metrics if row.get(k) and float(row[k])}
            )
merged = defaultdict(Counter)
from extract import FULL

for code in FULL:
    for pid, values in data["pools"][code].items():
        merged[pid].update({k: v for k, v in values.items() if k in metrics})
checks = 0
for pid in set(merged) | set(team):
    for k in sorted(metrics):
        assert merged[pid][k] == team[pid][k], (pid, k, merged[pid][k], team[pid][k])
        checks += 1
print(checks, "team-summed player stats match 2016–25 season tables, including trades.")
