#!/usr/bin/env python3
"""Refresh just School Days replacements; freeze them as draft source overrides."""
import argparse
import json
from pathlib import Path
from fetch_country_theme_datasets import ROOT, WB, fetch, fetch_wdi, get_countries, supported_iso2, used_years


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache-dir', type=Path, help='Directory containing downloaded indicator JSON and gofigure-wdi-indicators.json')
    args = parser.parse_args()
    config = json.loads((ROOT / 'content/country-theme-batch-indicators.json').read_text())
    theme = next(t for t in config['themes'] if t['id'] == 'school-days')
    if args.cache_dir:
        catalog = json.loads((args.cache_dir / 'gofigure-wdi-indicators.json').read_text())[1]
        old = json.loads((ROOT / 'content/country-theme-datasets-15.json').read_text())['datasets']
        countries = {r['iso3']: {'iso2': r['iso2'], 'country': r['country'], 'officialName': r.get('officialCountryName', r['country']), 'region': r.get('region', '')} for d in old for r in d['rows']}
    else:
        catalog = [fetch(f'{WB}/indicator/{theme["rounds"][i]["code"]}?format=json')[1][0] for i in (0, 4)]
        countries = get_countries()
    metadata = {d['id']: d for d in catalog}
    out = ROOT / 'content/theme-source-overrides'
    out.mkdir(exist_ok=True)
    for slot in (1, 5):
        spec = theme['rounds'][slot - 1]
        cached = json.loads((args.cache_dir / f'{spec["code"]}.json').read_text()) if args.cache_dir else None
        dataset = fetch_wdi(theme, slot, spec, metadata, countries, supported_iso2(), used_years(), cached)
        dataset['selectionNote'] = 'Latest common year with data for the seven required large school populations.' if slot == 5 else 'Latest unused year meeting this metric’s coverage requirement.'
        (out / f'{dataset["id"]}.json').write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + '\n')
        print(dataset['id'], dataset['referencePeriod'], dataset['coverage'])


if __name__ == '__main__':
    main()
