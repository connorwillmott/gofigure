#!/usr/bin/env python3
"""Fetch full official source tables for the 15 Country theme drafts."""

import argparse
import csv
import json
import re
import sqlite3
import subprocess
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "content/country-theme-batch-indicators.json"
OUTPUT = ROOT / "content/country-theme-datasets-15.json"
WB = "https://api.worldbank.org/v2"
CCKP = "https://cckpapi.worldbank.org/cckp/v1"
ISLANDS = set("ATG BHS BHR BRB BRN CPV COM CUB CYP DMA DOM FJI FSM GRD HTI IDN IRL ISL JAM JPN KIR KNA LCA LKA MHL MDV MLT MUS NRU NZL PLW PNG PHL SGP SLB STP SYC TON TTO TUV VCT VUT WSM MDG GBR TLS".split())
ALIASES = {"Congo, Dem. Rep.":"DR Congo","Congo, Rep.":"Republic of the Congo","Korea, Rep.":"South Korea","Korea, Dem. People's Rep.":"North Korea","Egypt, Arab Rep.":"Egypt","Iran, Islamic Rep.":"Iran","Gambia, The":"The Gambia","Bahamas, The":"Bahamas","Russian Federation":"Russia","Turkiye":"Turkey","Venezuela, RB":"Venezuela","Hong Kong SAR, China":"Hong Kong","Macao SAR, China":"Macao","Slovak Republic":"Slovakia","Micronesia, Fed. Sts.":"Micronesia","Lao PDR":"Laos","Syrian Arab Republic":"Syria","Yemen, Rep.":"Yemen","Kyrgyz Republic":"Kyrgyzstan","Cabo Verde":"Cape Verde","Cote d'Ivoire":"Ivory Coast","Brunei Darussalam":"Brunei","Somalia, Fed. Rep.":"Somalia","Viet Nam":"Vietnam"}
INTERPRETATION_NOTES = {
    "ER.H2O.FWST.ZS": "This is withdrawals divided by renewable freshwater resources after environmental needs are considered; it can exceed 100% when withdrawals are greater than the available amount.",
    "SE.PRM.ENRR": "This is gross enrollment: it counts enrolled students of any age over the official school-age population, so it can exceed 100%.",
    "SE.SEC.CMPT.LO.ZS": "This is a gross intake ratio to the last grade; new entrants are counted regardless of age, so it can exceed 100%.",
    "SE.PRM.CMPT.FE.ZS": "This is a gross intake ratio to the last grade; new entrants are counted regardless of age, so it can exceed 100%.",
    "NE.TRD.GNFS.ZS": "Trade is exports plus imports of goods and services as a share of GDP; an open economy can exceed 100%.",
    "BX.KLT.DINV.WD.GD.ZS": "Net foreign investment inflows are divided by GDP; this ratio can exceed 100% or be negative."
}

def fetch(url):
    out = subprocess.run(["curl","--fail","--silent","--show-error","--location","--max-time","60",url],capture_output=True,text=True,check=True).stdout
    return json.loads(out)

def fmt(value):
    return f"{float(value):,.1f}"

def supported_iso2():
    text=(ROOT/"dist/game.js").read_text(encoding="utf-8")
    match=re.search(r"const countryCodes = `([^`]+)`",text)
    if not match: raise ValueError("Could not read country picker ISO codes")
    return set(match.group(1).split())

def get_countries():
    data=fetch(f"{WB}/country?format=json&per_page=400")[1]
    result={}
    for row in data or []:
        iso3=row.get("id"); iso2=row.get("iso2Code")
        if not (iso3 and len(iso3)==3 and iso3.isalpha() and iso2 and len(iso2)==2): continue
        region=(row.get("region") or {}).get("value","")
        if region=="Aggregates": continue
        official=row["name"]
        result[iso3]={"iso2":iso2,"officialName":official,"country":ALIASES.get(official,official),"region":region}
    return result

def used_years():
    db=sqlite3.connect(ROOT/"content/catalog.sqlite")
    try: return {(str(code),str(year)) for code,year in db.execute("SELECT DISTINCT code,reference_year FROM metric_observations WHERE reference_year IS NOT NULL")}
    except sqlite3.OperationalError: return set()
    finally: db.close()

def fetch_wdi(theme,slot,spec,metadata,countries,game_iso2,used,observations_payload=None):
    code=spec["code"]
    url=f"{WB}/country/all/indicator/{code}?date=2010:2025&format=json&per_page=20000"
    header,observations=observations_payload if observations_payload is not None else fetch(url)
    by_year={}
    for row in observations or []:
        iso3=row.get("countryiso3code")
        if iso3 in countries and row.get("value") is not None:
            by_year.setdefault(str(row["date"]),[]).append(row)
    # Prefer a broadly useful worldwide comparison; fall back to the latest
    # year with the game's minimum ten-country coverage only when necessary.
    required = set(spec.get("requiredCountries", []))
    minimum = spec.get("minimumCountries", 50)
    years=[year for year,rows in by_year.items() if len(rows)>=minimum and (code,year) not in used
           and required <= {r["countryiso3code"] for r in rows}]
    coverage_tier=f"{'broad' if minimum >= 50 else 'targeted'} ({minimum}+ countries)"
    if not years:
        years=[year for year,rows in by_year.items() if len(rows)>=10 and (code,year) not in used
               and required <= {r["countryiso3code"] for r in rows}]
        coverage_tier="limited (10–49 countries)"
    if not years: raise ValueError(f"No unused reference year with ten countries for {code}")
    year=max(years,key=int); raw=by_year[year]
    raw.sort(key=lambda r:(-float(r["value"]),r["countryiso3code"]))
    rows=[]
    for rank,row in enumerate(raw,1):
        iso3=row["countryiso3code"]; c=countries[iso3]
        rows.append({"rank":rank,"iso3":iso3,"iso2":c["iso2"],"country":c["country"],"officialCountryName":c["officialName"],"region":c["region"],"value":row["value"],"displayValue":fmt(row["value"]),"supportedByCountryPicker":c["iso2"] in game_iso2,"isIslandCountry":iso3 in ISLANDS})
    info=metadata[code]
    return {"id":f"{theme['id']}-r{slot}","themeId":theme["id"],"theme":theme["title"],"themeScope":theme.get("countryScope"),"round":slot,"indicatorCode":code,"title":spec["label"],"unit":spec["unit"],"referencePeriod":year,"source":"World Bank World Development Indicators","sourceUrl":f"{WB}/country/all/indicator/{code}?date={year}&format=json&per_page=400","attribution":info.get("sourceOrganization") or "World Bank","officialIndicatorName":info["name"],"sourceNote":info.get("sourceNote", ""),"interpretationNote":INTERPRETATION_NOTES.get(code),"sourceLastUpdated":header.get("lastupdated"),"retrievedOn":date.today().isoformat(),"coverageQuality":coverage_tier,"coverage":{"countryRows":len(rows),"gamePickerCountries":sum(r["supportedByCountryPicker"] for r in rows),"islandCountryRows":sum(r["isIslandCountry"] for r in rows)},"rounding":"Raw value retained; display value uses one decimal place.","rows":rows}

def fetch_climate(var,agg):
    query=f"cru-x0.5_climatology_{var}_climatology_{agg}_1991-2020_mean_historical_cru_ts4.08_mean"
    url=f"{CCKP}/{query}/all_countries?_format=json"
    payload=fetch(url)
    if payload.get("metadata",{}).get("status")!="success": raise ValueError(f"CCKP error for {query}")
    return url,payload.get("data",{})

def climate_datasets(theme,countries,game_iso2):
    sources={}; urls={}
    for var in ("tas","tasmax","tasmin","pr"):
        urls[var],sources[var]=fetch_climate(var,"annual")
    urls["tas-seasonal"],sources["tas-seasonal"]=fetch_climate("tas","seasonal")
    plans=[("tas","annual","Average annual temperature","°C"),("tasmax","annual","Average daily high temperature","°C"),("tasmin","annual","Average daily low temperature","°C"),("pr","annual","Annual precipitation","mm per year"),("tas-seasonal","seasonal-range","Seasonal average temperature range","°C difference")]
    season_keys=("1991-01","1991-04","1991-07","1991-10")
    output=[]
    for slot,(var,agg,label,unit) in enumerate(plans,1):
        rows=[]
        for iso3 in sources[var]:
            if iso3 not in countries: continue
            values=sources[var].get(iso3) or {}
            if var=="tas-seasonal":
                vals=[(sources[var].get(iso3) or {}).get(k) for k in season_keys]
                if any(v is None for v in vals): continue
                value=max(vals)-min(vals)
            else:
                value=next(iter(values.values()),None)
                if value is None: continue
            c=countries[iso3]
            rows.append({"iso3":iso3,"iso2":c["iso2"],"country":c["country"],"officialCountryName":c["officialName"],"region":c["region"],"value":value,"displayValue":fmt(value),"supportedByCountryPicker":c["iso2"] in game_iso2,"isIslandCountry":iso3 in ISLANDS})
        rows.sort(key=lambda r:(-float(r["value"]),r["iso3"]))
        for rank,row in enumerate(rows,1): row["rank"]=rank
        output.append({"id":f"{theme['id']}-r{slot}","themeId":theme["id"],"theme":theme["title"],"round":slot,"indicatorCode":f"CCKP:{var}:{agg}","title":label,"unit":unit,"referencePeriod":"1991–2020 climate normal","source":"World Bank Climate Change Knowledge Portal · observed CRU TS4.08","sourceUrl":urls[var],"sourceUrls":sorted(set(urls.values())),"attribution":"World Bank Climate Change Knowledge Portal; observed climate data from CRU TS4.08, Climatic Research Unit, University of East Anglia. DOI: https://doi.org/10.57966/tw2k-9h36","method":"Difference between the highest and lowest of the four CCKP seasonal mean-temperature values (Dec–Feb, Mar–May, Jun–Aug, Sep–Nov)." if var=="tas-seasonal" else "Country-level observed CRU climatology for the 1991–2020 climate normal.","retrievedOn":date.today().isoformat(),"coverage":{"countryRows":len(rows),"gamePickerCountries":sum(r["supportedByCountryPicker"] for r in rows),"islandCountryRows":sum(r["isIslandCountry"] for r in rows)},"rounding":"Raw source value retained; display value uses one decimal place.","rows":rows})
    return output

def main():
    parser=argparse.ArgumentParser(); parser.add_argument("--output",type=Path,default=OUTPUT); args=parser.parse_args()
    config=json.loads(CONFIG.read_text(encoding="utf-8")); countries=get_countries(); game_iso2=supported_iso2(); used=used_years()
    catalog=fetch(f"{WB}/indicator?source=2&format=json&per_page=20000")[1]
    metadata={row["id"]:row for row in (catalog or [])}
    wdi=[(theme,i,spec) for theme in config["themes"] if theme["id"]!="weather-report" for i,spec in enumerate(theme["rounds"],1)]
    if len(wdi)!=70 or len({spec["code"] for _,_,spec in wdi})!=70: raise SystemExit("Expected 70 unique WDI indicators")
    missing=sorted({spec["code"] for _,_,spec in wdi}-set(metadata))
    if missing: raise SystemExit(f"World Bank catalog did not recognize: {', '.join(missing)}")
    datasets=[]; errors=[]
    for theme,slot,spec in wdi:
        try: datasets.append(fetch_wdi(theme,slot,spec,metadata,countries,game_iso2,used))
        except Exception as exc: errors.append(f"{theme['title']} R{slot} {spec['code']}: {exc}")
    climate=next(t for t in config["themes"] if t["id"]=="weather-report")
    try: datasets.extend(climate_datasets(climate,countries,game_iso2))
    except Exception as exc: errors.append(f"Weather Report: {exc}")
    for d in datasets:
        if d["coverage"]["countryRows"]<10: errors.append(f"{d['id']}: fewer than 10 country rows")
        if d["coverage"]["gamePickerCountries"]<10: errors.append(f"{d['id']}: fewer than 10 current picker countries")
        if d["themeId"]=="island-nations":
            n=d["coverage"]["islandCountryRows"]; d["coverage"]["islandThemeRows"]=n
            if n<10: errors.append(f"{d['id']}: fewer than 10 island country rows")
    output={"schemaVersion":1,"status":"source-verified-drafts","retrievedOn":date.today().isoformat(),"description":"Full official source tables for 15 Country theme drafts. Not approved for the release queue. Raw values and one-decimal display values are both retained.","selectionRules":["WDI: latest unused reference year in 2010–2025 with at least 50 non-aggregate country values when available; if no such year exists, latest unused year with at least ten is retained and flagged limited. All available country rows for the selected year are preserved.","Climate: observed CRU TS4.08 country aggregates for the 1991–2020 normal. Temperature spread is derived from the four seasonal temperature values retained in the source endpoint.","Each dataset records official indicator metadata, attribution, endpoint, data year, unit, country ISO codes, and coverage.","These are source tables, not approved game rounds; samples, distractors, wording, and playability need editorial review."],"themeCount":len(config["themes"]),"datasetCount":len(datasets),"errorCount":len(errors),"errors":errors,"datasets":datasets}
    args.output.parent.mkdir(parents=True,exist_ok=True); args.output.write_text(json.dumps(output,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Saved {len(datasets)} source datasets to {args.output}")
    for d in datasets: print(f"{d['id']}: {d['referencePeriod']} · {d['coverage']['countryRows']} countries, {d['coverage']['gamePickerCountries']} in picker")
    if errors:
        print("REVIEW REQUIRED:"); [print(f"- {e}") for e in errors]
        raise SystemExit(1)

if __name__=="__main__": main()
