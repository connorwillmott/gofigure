#!/usr/bin/env python3
"""Turn sourced country theme tables into private, playable review drafts."""

import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "content" / "country-theme-datasets-15.json"
OUTPUT_DIR = ROOT / "content" / "theme-editions"
MANIFEST_PATH = OUTPUT_DIR / "manifest.json"
LOCAL_PREVIEW_DIR = ROOT / "dist" / "theme-review"
LOCAL_DATA_DIR = ROOT / "dist" / "theme-content"
REVIEW_PAGE = ROOT / "tools" / "theme-review" / "index.html"

# Round 3's decoy country deliberately ranges from just outside the top five to
# much farther down the table, so the odd-one-out challenge varies in difficulty.
ODD_DECOY_TARGETS = [38, 32, 42, 18, 46, 25, 34, 40, 14, 48, 29, 7, 45, 21, 50]

# Distractors are candidate interpretations, not asserted country observations.
# All four options share a numerical scale; the country pattern should decide.
MC_DISTRACTORS = {
    "women-around-world-r4": ["Women with a bank account (%)", "Women using the internet (%)", "Women working or seeking work (%)"],
    "healthy-lives-r4": ["Government education spending (% of GDP)", "Military spending (% of GDP)", "Spending on research (% of GDP)"],
    "water-we-use-r5": ["Farmland with irrigation (%)", "Electricity from hydropower (%)", "Water used for farming (% of water taken)"],
    "money-across-borders-r5": ["Spending by foreign tourists (US$)", "Foreign investment (US$)", "Aid received (US$)"],
    "connected-world-r1": ["People with electricity (%)", "Adults with a bank account (%)", "People living in cities (%)"],
    "connected-world-r2": ["Bank accounts per 100 people", "Tourist visits per 100 people per year", "Parcels delivered per 100 people per year"],
    "what-we-eat-r1": ["Meat produced", "Grain harvested", "Milk produced"],
    "what-we-eat-r2": ["Vegetables harvested", "Meat produced", "Milk produced"],
    "age-mix-r1": ["People under 15 (%)", "People living alone (%)", "People born abroad (%)"],
    "age-mix-r2": ["People aged 65+ (%)", "People born abroad (%)", "People living alone (%)"],
    "people-at-work-r1": ["Workers in farming (%)", "Workers in industry (%)", "Workers who are self-employed (%)"],
    "people-at-work-r2": ["People living in cities", "People under 15", "People who have retired"],
    "water-we-use-r1": ["Freshwater used each year", "Water stored in reservoirs", "Rainfall over land each year"],
    "water-we-use-r2": ["People with basic drinking water (%)", "Farmland with irrigation (%)", "Electricity from hydropower (%)"],
    "city-life-r3": ["People born abroad (%)", "People living in the largest city (%)", "People living in slums (% of city residents)"],
    "city-life-r2": ["People with paid jobs", "People under 15", "People living in the largest city"],
    "school-days-r1": ["Adults who finished secondary school (%)", "Young adults in university (%)", "Children enrolled in primary school (%)"],
    "school-days-r2": ["Students in private schools (%)", "Children not in school (%)", "Adults who cannot read and write (%)"],
    "healthy-lives-r1": ["Teen births per 1,000 girls (15–19)", "Road deaths per million people", "Doctors per 100,000 people"],
    "healthy-lives-r2": ["Hospital beds per 1,000 people", "Nurses per 1,000 people", "Dentists per 1,000 people"],
    "nature-counts-r1": ["Protected land (%)", "Land used for farming (%)", "Land covered by desert (%)"],
    "nature-counts-r2": ["Forest cover (%)", "Land used for farming (%)", "Coastal waters protected (%)"],
    "getting-around-r1": ["Train passenger trips", "International tourist visits", "Registered cars"],
    "getting-around-r2": ["Rail cargo carried", "Rail passenger travel", "Road cargo carried"],
    "power-and-fuel-r1": ["People with clean cooking fuels (%)", "People with basic drinking water (%)", "People using the internet (%)"],
    "power-and-fuel-r2": ["Electricity from hydropower (%)", "Electricity from natural gas (%)", "Electricity from nuclear power (%)"],
    "island-nations-r1": ["Airline passenger trips", "People living in cities", "Registered cars"],
    "island-nations-r2": ["Forest area (km²)", "Farmland (km²)", "Protected sea area (km²)"],
    "money-across-borders-r1": ["Imports (US$)", "Household spending (US$)", "Government spending (US$)"],
    "money-across-borders-r2": ["Exports (US$)", "Household spending (US$)", "Government spending (US$)"],
    "women-around-world-r1": ["Women in the workforce (%)", "Women among university students (%)", "Women among business owners (%)"],
    "women-around-world-r2": ["Women who can read and write (%)", "Women with a bank account (%)", "Women using the internet (%)"],
    "weather-report-r5": ["Average temperature (°C)", "Average daily high (°C)", "Average daily low (°C)"],
    "weather-report-r4": ["Sunshine per year (hours)", "Average elevation (meters)", "Snowfall per year (cm)"],
}

ANSWER_OVERRIDES = {
    "connected-world-r1": "People using the internet (%)",
    "connected-world-r2": "Mobile phone connections per 100 people",
    "connected-world-r3": "Home/business internet connections per 100 people",
    "connected-world-r4": "Landlines per 100 people",
    "connected-world-r5": "Adults with a bank or mobile money account (%)",
    "what-we-eat-r1": "Wild fish caught",
    "what-we-eat-r2": "Farmed fish and seafood",
    "what-we-eat-r3": "Grain production",
    "what-we-eat-r4": "Grain harvested per hectare",
    "what-we-eat-r5": "People who don't get enough to eat (% of population)",
    "age-mix-r1": "People aged 65+ (%)",
    "age-mix-r2": "People under 15 (%)",
    "age-mix-r3": "People aged 15–64 (%)",
    "age-mix-r4": "Average births per woman",
    "age-mix-r5": "Life expectancy at birth (years)",
    "people-at-work-r1": "Unemployment (%)",
    "people-at-work-r2": "People working or looking for work",
    "people-at-work-r3": "Farming jobs (% of employed people)",
    "people-at-work-r4": "Industry jobs (% of employed people)",
    "people-at-work-r5": "Service jobs (% of employed people)",
    "water-we-use-r1": "Freshwater renewed each year",
    "water-we-use-r2": "Water used for farming (% of water taken)",
    "water-we-use-r3": "Freshwater taken each year",
    "water-we-use-r4": "Water used compared with available freshwater (%)",
    "water-we-use-r5": "People with basic drinking water (%)",
    "city-life-r1": "People per km²",
    "city-life-r2": "People living in cities",
    "city-life-r3": "People in cities of 1 million+ (%)",
    "city-life-r4": "City population growth (% per year)",
    "city-life-r5": "City residents in the largest city (%)",
    "school-days-r1": "Adults who can read and write (%)",
    "school-days-r2": "Government education spending (% of economy)",
    "school-days-r3": "Primary-age children out of school (%)",
    "school-days-r4": "Years of schooling required by law",
    "school-days-r5": "Primary school students (total)",
    "healthy-lives-r1": "Deaths before age 5 (per 1,000 births)",
    "healthy-lives-r2": "Doctors per 1,000 people",
    "healthy-lives-r3": "Hospital beds per 1,000 people",
    "healthy-lives-r4": "Health spending (% of GDP)",
    "healthy-lives-r5": "Births attended by trained health workers (% of births)",
    "nature-counts-r1": "Land covered by forests (% of land area)",
    "nature-counts-r2": "Land protected for nature (% of land area)",
    "nature-counts-r3": "Mammal species at risk of extinction",
    "nature-counts-r4": "Air pollution from tiny particles (PM2.5)",
    "nature-counts-r5": "Fertilizer used per hectare of arable land",
    "getting-around-r1": "Airline passenger trips",
    "getting-around-r2": "Air cargo carried",
    "getting-around-r3": "Goods moved by rail (weight × distance)",
    "getting-around-r4": "Passenger travel by rail (passengers × distance)",
    "getting-around-r5": "Length of the railway network",
    "power-and-fuel-r1": "People with electricity (%)",
    "power-and-fuel-r2": "Electricity from coal (%)",
    "power-and-fuel-r3": "Renewable energy (% of energy used)",
    "power-and-fuel-r4": "Electricity used per person (kWh)",
    "power-and-fuel-r5": "People able to cook with clean fuels (% of population)",
    "island-nations-r1": "International tourist visits",
    "island-nations-r2": "Land area",
    "island-nations-r3": "Sea waters protected for nature (% of territorial waters)",
    "island-nations-r4": "People living less than 5 meters above sea level (% of population)",
    "island-nations-r5": "Renewable freshwater per person per year",
    "money-across-borders-r1": "Exports (US$)",
    "money-across-borders-r2": "Imports (US$)",
    "money-across-borders-r3": "Exports and imports compared with the economy (% of GDP)",
    "money-across-borders-r4": "Foreign investment into the country (% of GDP)",
    "money-across-borders-r5": "Money received from people abroad (US$)",
    "women-around-world-r1": "Parliament seats held by women (%)",
    "women-around-world-r2": "Women working or seeking work (% of women 15+)",
    "women-around-world-r3": "Unemployment among women (%)",
    "women-around-world-r4": "Women who can read and write (% of women age 15+)",
    "women-around-world-r5": "Girls starting the final year of primary school",
    "weather-report-r1": "Average temperature (°C)",
    "weather-report-r2": "Average daily high (°C)",
    "weather-report-r3": "Average daily low (°C)",
    "weather-report-r4": "Rain and snow per year (mm)",
    "weather-report-r5": "Warmest-to-coolest season difference (°C)",
}

# Player-facing explanations for measures whose technical source names need
# context. These appear in the answer reveal while retaining the cited source.
PLAIN_DETAILS = {
    "connected-world-r1": "Share of people who used the internet, from any device or location.",
    "connected-world-r2": "Counts active mobile connections, not unique people. One person can have more than one connection.",
    "connected-world-r3": "Counts high-speed home and business internet connections on fixed networks, such as cable or fiber. It does not count people online or mobile data.",
    "connected-world-r4": "Counts landline phone connections in homes and businesses, not mobile phones.",
    "connected-world-r5": "Share of people age 15+ with an account at a bank or other financial institution, or with a mobile-money provider.",
    "what-we-eat-r1": "Fish caught in the wild, not raised on farms.",
    "what-we-eat-r2": "Fish and seafood raised on farms; this is production by weight, not exports.",
    "what-we-eat-r3": "Total harvest of cereals such as wheat, maize, rice, and other grains.",
    "what-we-eat-r4": "Grain harvested per hectare of land harvested for grain.",
    "what-we-eat-r5": "Estimated share of people whose food does not provide the minimum daily energy needed.",
    "age-mix-r3": "Share of the population ages 15 through 64.",
    "age-mix-r1": "Share of the population age 65 or older.",
    "age-mix-r2": "Share of the population younger than 15.",
    "age-mix-r4": "Average number of births per woman over her lifetime, based on current birth rates.",
    "age-mix-r5": "Average years a newborn would live if current death rates continued throughout their life.",
    "people-at-work-r1": "Share of people working or actively looking for work who do not have a job.",
    "people-at-work-r2": "Counts people who are working or actively looking for a job.",
    "people-at-work-r3": "Share of employed people whose jobs are in farming.",
    "people-at-work-r4": "Share of employed people whose jobs are in industry, such as manufacturing or construction.",
    "people-at-work-r5": "Share of employed people whose jobs are in services, such as retail, health, or education.",
    "water-we-use-r1": "Amount of freshwater naturally renewed within the country each year.",
    "water-we-use-r2": "Share of all freshwater taken from rivers, lakes, and groundwater that is used by farms.",
    "water-we-use-r3": "Total freshwater taken from rivers, lakes, and groundwater each year; not all of it is consumed.",
    "water-we-use-r4": "Freshwater taken each year compared with renewable freshwater available after reserving water for environmental needs.",
    "water-we-use-r5": "People using an improved drinking-water source with a round trip of 30 minutes or less.",
    "city-life-r3": "Share of the population living in cities with more than one million people.",
    "city-life-r2": "Total number of people living in urban areas, based on each country's national definition.",
    "city-life-r1": "Number of people per square kilometer of land area.",
    "city-life-r4": "Yearly change in the number of people living in cities.",
    "city-life-r5": "Share of city residents who live in the country's most populous city.",
    "school-days-r1": "Share of adults age 15+ who can read and write a short, simple statement about everyday life.",
    "school-days-r2": "Government spending on schools and education, compared with the size of the economy.",
    "school-days-r3": "Share of children of primary-school age who are not enrolled in school.",
    "school-days-r4": "Number of years of education children are legally required to attend.",
    "school-days-r5": "Total students enrolled in primary (elementary) school, in public and private schools. Counts students, not a percentage or a figure per person.",
    "healthy-lives-r1": "Estimated number of children who die before age 5 for every 1,000 live births.",
    "healthy-lives-r2": "Number of medical doctors, including generalists and specialists, for every 1,000 people.",
    "healthy-lives-r3": "Number of hospital beds for every 1,000 people.",
    "healthy-lives-r4": "Current spending on health care by governments, businesses, and people, compared with the size of the economy.",
    "healthy-lives-r5": "Share of births attended by trained health workers.",
    "nature-counts-r3": "Counts vulnerable, endangered, and critically endangered mammal species.",
    "nature-counts-r1": "Share of land area covered by forest.",
    "nature-counts-r2": "Share of land designated as protected for conservation.",
    "nature-counts-r4": "Annual average of tiny airborne particles (PM2.5), measured by weight in a cubic meter of air.",
    "nature-counts-r5": "Amount of fertilizer used for each hectare of arable land (land suitable for growing crops).",
    "getting-around-r1": "Counts passenger trips on airlines registered in each country, including trips abroad. These are not airport arrivals or unique travelers.",
    "getting-around-r2": "Measures cargo weight multiplied by the distance flown (ton-kilometers).",
    "getting-around-r3": "Measures goods weight multiplied by the distance carried by rail (ton-kilometers).",
    "getting-around-r4": "Measures passengers multiplied by the distance traveled by rail (passenger-kilometers).",
    "getting-around-r5": "Total route length of the country's railway lines.",
    "power-and-fuel-r2": "Share of all electricity generated that comes from coal.",
    "power-and-fuel-r1": "Share of people who have access to electricity.",
    "power-and-fuel-r3": "Share of final energy used that comes from renewable sources including wood and other biomass, wind, solar, hydropower, and geothermal power.",
    "power-and-fuel-r4": "Average electricity use per person in a year.",
    "power-and-fuel-r5": "People who can cook with electricity or cleaner fuels rather than wood, charcoal, or coal.",
    "island-nations-r1": "Counts visits by international tourists, not unique travelers.",
    "island-nations-r2": "Total land area; inland water is not included.",
    "island-nations-r3": "Share of a country's territorial sea that is designated as a protected area.",
    "island-nations-r4": "Share of people living in places less than 5 meters above sea level.",
    "island-nations-r5": "Renewable freshwater generated within the country, divided by its population.",
    "money-across-borders-r3": "Exports plus imports of goods and services, compared with the country's economic output.",
    "money-across-borders-r1": "Value of goods and services sold to other countries, in current US dollars.",
    "money-across-borders-r2": "Value of goods and services bought from other countries, in current US dollars.",
    "money-across-borders-r4": "Net foreign direct investment entering the country, compared with its economic output.",
    "money-across-borders-r5": "Personal transfers received from abroad, converted to current US dollars.",
    "women-around-world-r1": "Share of seats in the national parliament held by women.",
    "women-around-world-r2": "Share of women age 15+ who are employed or actively looking for work.",
    "women-around-world-r3": "Share of women in the workforce who are unemployed and actively looking for work.",
    "women-around-world-r4": "Share of women age 15+ who can read and write a short, simple statement.",
    "women-around-world-r5": "Girls entering the last year of primary school, per 100 girls of the expected age. Girls of other ages count too, so this can exceed 100. This measures entry to the final year, not graduation.",
    "weather-report-r1": "Mean annual temperature, averaged over the 1991–2020 climate normal.",
    "weather-report-r2": "Mean daily maximum temperature, averaged over the 1991–2020 climate normal.",
    "weather-report-r3": "Mean daily minimum temperature, averaged over the 1991–2020 climate normal.",
    "weather-report-r4": "Total annual precipitation, including rain and snow, averaged over 1991–2020.",
    "weather-report-r5": "Difference between the warmest and coolest seasonal mean temperatures, averaged over 1991–2020.",
}
FAMILIAR_COUNTRIES = {"USA", "CHN", "IND", "BRA", "JPN", "DEU", "CAN", "GBR", "FRA", "MEX", "NGA", "ZAF", "AUS", "RUS", "TUR", "KOR", "SAU", "ITA", "ESP", "IDN", "PAK", "EGY"}
COUNTRY_NAMES = {
    "CN": "China", "CV": "Cape Verde (Cabo Verde)",
    "CG": "Republic of the Congo (Congo-Brazzaville)",
    "CI": "Ivory Coast (Côte d’Ivoire)", "CD": "DR Congo (Congo-Kinshasa)",
    "PS": "Palestine", "TR": "Turkey (Türkiye)", "CZ": "Czech Republic (Czechia)",
    "NR": "Nauru",
}

UNIT_SUFFIX = {
    "% of population": "%",
    "% of adults": "%",
    "% of labor force": "%",
    "% of employment": "%",
    "% of total withdrawals": "%",
    "% of available freshwater resources": "%",
    "°C": "°C",
    "mm per year": " mm/year",
    "people per km²": " people/km²",
    "people": " people",
    "% of official school-age population": "%",
    "% of GDP": "%",
    "% of primary school-age children": "%",
    "years": " years",
    "% of relevant age group": "%",
    "per 1,000 live births": " per 1,000 births",
    "per 1,000 people": " per 1,000 people",
    "% of births": "%",
    "% of land area": "%",
    "species": " species",
    "µg/m³": " µg/m³",
    "kg per hectare": " kg/ha",
    "passengers": " passengers",
    "million ton-km": " ton-km",
    "million passenger-km": " passenger-km",
    "km": " km",
    "% of electricity output": "%",
    "% of final energy use": "%",
    "kWh per person": " kWh/person",
    "arrivals": " arrivals",
    "km²": " km²",
    "% of territorial waters": "%",
    "% of population living under 5 meters": "%",
    "m³ per person per year": " m³/person/year",
    "current US$": "",
    "% of women ages 15+": "%",
    "% of female labor force": "%",
    "°C difference": "°C",
}

PREFIX_UNIT = {"current US$": "$"}
COMPACT_UNITS = {"people", "metric tons", "km²", "passengers", "arrivals", "current US$"}
def flag(iso2):
    if not iso2 or len(iso2) != 2:
        return ""
    return "".join(chr(127397 + ord(char)) for char in iso2.upper())


def country_name(row):
    return COUNTRY_NAMES.get(row["iso2"], row["country"])


def format_value(dataset, row):
    number = float(row["value"])
    unit = dataset["unit"]
    if unit in {"million ton-km", "million passenger-km"}:
        number *= 1e6
    if (unit in COMPACT_UNITS or unit in {"million ton-km", "million passenger-km"}) and abs(number) >= 1000:
        for scale, suffix in ((1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")):
            if abs(number) >= scale:
                return f"{number / scale:,.1f}{suffix}"
    return f"{number:,.1f}"


def visible_rows(dataset, selected):
    return [[flag(row["iso2"]), country_name(row), format_value(dataset, row), row.get("gameRank", row["rank"])] for row in selected]


def playable_rows(dataset):
    rows = [row for row in dataset["rows"] if row["supportedByCountryPicker"]]
    if dataset["themeId"] == "island-nations":
        rows = [row for row in rows if row.get("isIslandCountry")]
    # Game ranks cover eligible countries, not the broader source table of
    # countries and territories. Original ranks remain in the source snapshot.
    rows = [dict(row, gameRank=index + 1) for index, row in enumerate(rows)]
    return rows


def game_rank(row):
    return row.get("gameRank", row["rank"])


# Five opening clues chosen for recognizable contrasts, not just leaders.
# Extra entries remain sourced and retain their actual global ranks.
MC_CLUE_COUNTRIES = {
    "women-around-world-r4": "ITA BRA IND PAK TCD",
    "healthy-lives-r4": "USA FRA BRA CHN IND",
    "water-we-use-r5": "USA BRA IND NGA TCD",
    "money-across-borders-r5": "IND MEX PAK PHL EGY",
    "connected-world-r1": "ARE KOR USA IND ETH",
    "connected-world-r2": "FJI ARE USA CHN IND",
    "what-we-eat-r1": "CHN IDN PER NOR USA",
    "what-we-eat-r2": "CHN IND VNM NOR EGY",
    "age-mix-r1": "JPN ITA USA IND NER",
    "age-mix-r2": "NER NGA IND USA JPN",
    "people-at-work-r1": "ZAF ESP FRA USA JPN",
    "people-at-work-r2": "CHN IND USA BRA JPN",
    "water-we-use-r1": "BRA RUS CAN IND EGY",
    "water-we-use-r2": "PAK IND EGY USA DEU",
    "city-life-r3": "SGP JPN USA BRA DEU",
    "city-life-r2": "CHN IND BRA USA GBR",
    "school-days-r1": "SAU BRA IND NGA MLI",
    "school-days-r2": "KIR ZAF NZL CHN SGP",
    "healthy-lives-r1": "NGA PAK IND BRA JPN",
    "healthy-lives-r2": "GRC DEU USA JPN NGA",
    "nature-counts-r1": "SUR BRA CAN GBR EGY",
    "nature-counts-r2": "SYC BRA DEU USA IND",
    "getting-around-r1": "USA CHN IRL ARE IND",
    "getting-around-r2": "USA CHN ARE DEU IND",
    "power-and-fuel-r1": "USA BRA IND NGA TCD",
    "power-and-fuel-r2": "ZAF IND CHN USA FRA",
    "island-nations-r1": "GBR JPN IDN ISL MDV",
    "island-nations-r2": "IDN JPN GBR ISL MDV",
    "money-across-borders-r1": "CHN USA DEU JPN IND",
    "money-across-borders-r2": "USA CHN DEU GBR IND",
    "women-around-world-r1": "RWA MEX SWE USA JPN",
    "women-around-world-r2": "MDG SWE USA IND EGY",
    "weather-report-r4": "IDN GBR BRA EGY AUS",
    "weather-report-r5": "RUS CAN USA GBR SGP",
}


def choose_mc_rows(dataset):
    rows = playable_rows(dataset)
    lookup = {row["iso3"]: row for row in rows}
    wanted = MC_CLUE_COUNTRIES[dataset["id"]].split()
    picked = [lookup[code] for code in wanted if code in lookup]
    # Coverage differs by source/year. Fill missing clues with familiar countries
    # from different parts of the ranking, never fabricated observations.
    for target in [1, len(rows)//4, len(rows)//2, 3*len(rows)//4, len(rows)]:
        if len(picked) >= 5:
            break
        unused = [row for row in rows if row not in picked]
        picked.append(min(unused, key=lambda row: abs(game_rank(row)-target) - (10 if row["iso3"] in FAMILIAR_COUNTRIES else 0)))
    opening = sorted(picked, key=game_rank)
    extras = []
    for target in [1, 8, 25, 60, 105]:
        unused = [row for row in rows if row not in opening and row not in extras]
        if unused:
            extras.append(min(unused, key=lambda row: abs(game_rank(row)-target)))
    return opening + sorted(extras, key=game_rank)


def by_theme(datasets):
    grouped = {}
    for dataset in datasets:
        grouped.setdefault(dataset["themeId"], {})[dataset["round"]] = dataset
    return grouped


def metric_puzzle(dataset, label, slot, rows, options=None):
    key = dataset["id"]
    unit = dataset["unit"]
    question_note = dataset.get("interpretationNote")
    if dataset["id"] == "power-and-fuel-r3":
        question_note = "Includes wood and other biomass, as well as wind, solar and hydropower."
    if dataset["id"] == "women-around-world-r5":
        question_note = "Per 100 girls of the expected age; includes other ages, so it can exceed 100."

    if dataset["id"] in ("water-we-use-r4", "money-across-borders-r3", "money-across-borders-r4"):
        question_note = "This compares two amounts, so it can exceed 100%."
    official_name = dataset.get("officialIndicatorName", dataset["title"])
    coverage = dataset.get("coverage", {}).get("islandCountryRows" if dataset["themeId"] == "island-nations" else "gamePickerCountries", dataset.get("coverage", {}).get("countryRows", len(dataset["rows"])))
    plain_description = PLAIN_DETAILS.get(dataset["id"], official_name)
    detail = f"{plain_description} Reported for {coverage} countries. Values are rounded to one decimal place."
    if dataset.get("method"):
        detail += " " + dataset["method"]
    if question_note:
        detail += " " + question_note
    puzzle = {
        "level": ["Easy", "Moderate", "Easy", "Medium", "Expert"][slot - 1],
        "answer": label,
        "aliases": list(dict.fromkeys([label, dataset["title"], official_name])),
        "hot": [], "warm": [],
        "detail": detail,
        "source": dataset["sourceUrl"],
        "sourceApi": dataset["sourceUrl"],
        "attribution": dataset["source"],
        "year": "1991–2020" if dataset["themeId"] == "weather-report" else dataset["referencePeriod"],
        "indicatorCode": dataset["indicatorCode"],
        "metricFamily": dataset["themeId"],
        "unitFormat": {"prefix": PREFIX_UNIT.get(unit, ""), "suffix": UNIT_SUFFIX.get(unit, f" {unit}"), "hideInQuestion": True},
        "rows": visible_rows(dataset, rows),
        "type": "choice" if slot in (1, 2) else "free" if slot in (3, 4) else "ranking",
        "questionNote": question_note,
    }
    if dataset["themeId"] == "weather-report":
        puzzle["questionNote"] = ""
    if dataset["themeId"] == "island-nations":
        puzzle["questionNote"] = "Island and archipelagic countries only."
    puzzle["options"] = options or [label]
    return puzzle


def odd_dataset_payload(dataset, target_rank):
    rows = playable_rows(dataset)
    top_five = rows[:5]
    fifth_display = format_value(dataset, top_five[4])
    decoys = [row for row in rows if 6 <= game_rank(row) <= 50 and format_value(dataset, row) != fifth_display]
    if not decoys:
        raise ValueError(f"{dataset['id']}: no distinct odd-one-out country in ranks 6–50")
    decoy = min(decoys, key=lambda row: abs(game_rank(row) - target_rank))
    puzzle = metric_puzzle(dataset, ANSWER_OVERRIDES.get(dataset["id"], dataset["title"]), 3, rows[:10])
    puzzle["type"] = "odd-one-out"
    # The shared round initializer creates an options array before replacing it
    # with the five-in-list plus odd-out choices.
    puzzle["options"] = [puzzle["answer"]]
    puzzle["oddOut"] = {"flag": flag(decoy["iso2"]), "country": country_name(decoy), "value": format_value(dataset, decoy), "rank": game_rank(decoy)}
    puzzle["rows"] = visible_rows(dataset, top_five)
    return puzzle


def board_hint(dataset, label):
    unit = dataset["unit"]
    special = {
        "connected-world-r5": "Adults age 15+ with a bank or mobile-money account.",
        "what-we-eat-r5": "",
        "women-around-world-r5": "Per 100 girls of the expected age; includes other ages, so it can exceed 100.",
        "school-days-r4": "",
        "school-days-r5": "Total pupils in primary (elementary) school; not per person.",
        "nature-counts-r5": "Kilograms per hectare of land for temporary crops, including land left fallow.",
    }
    if dataset["id"] in special:
        return special[dataset["id"]]
    if "%" in label or "per " in label or "(years)" in label:
        return ""
    if unit.startswith("% of "):
        return f"Share of {unit[5:]} (%)."
    if unit == "current US$":
        return "Total US dollars; not per person."
    if dataset["themeId"] == "weather-report":
        return ""
    return f"Measured in {unit}."


def build_theme(theme_id, datasets, decoy_rank, label_catalog):
    ordered = [datasets[index] for index in range(1, 6)]
    # Use measures with interpretable patterns and compatible choice scales.
    if theme_id == "city-life":
        ordered[0], ordered[2] = ordered[2], ordered[0]
    if theme_id == "weather-report":
        ordered = [datasets[4], datasets[5], datasets[1], datasets[2], datasets[3]]
    if theme_id == "healthy-lives":
        ordered = [datasets[1], datasets[4], datasets[3], datasets[5], datasets[2]]
    if theme_id == "power-and-fuel":
        ordered = [datasets[1], datasets[2], datasets[3], datasets[5], datasets[4]]
    if theme_id == "water-we-use":
        ordered = [datasets[5], datasets[2], datasets[3], datasets[4], datasets[1]]
    if theme_id == "school-days":
        ordered = [datasets[1], datasets[2], datasets[3], datasets[4], datasets[5]]
    if theme_id == "money-across-borders":
        ordered = [datasets[1], datasets[5], datasets[3], datasets[4], datasets[2]]
    if theme_id == "women-around-world":
        ordered = [datasets[2], datasets[4], datasets[5], datasets[3], datasets[1]]
    labels = [ANSWER_OVERRIDES.get(d["id"], d["title"]) for d in ordered]
    questions = []

    # Rounds 1 and 2 show ten deliberately spread-out country examples.
    for slot in (1, 2):
        dataset = ordered[slot - 1]
        distractors = MC_DISTRACTORS[dataset["id"]]
        options = [labels[slot - 1], *distractors]
        puzzle = metric_puzzle(dataset, labels[slot - 1], slot, choose_mc_rows(dataset), options)
        puzzle["clueSample"] = True
        questions.append(puzzle)

    # This legacy slot is not displayed by the current country-game runtime;
    # round 3 is sourced from countryGames.oddOneOut below.
    odd_source = ordered[2]
    placeholder = metric_puzzle(odd_source, labels[2], 3, odd_source["rows"][:10])
    placeholder["type"] = "free"
    questions.append(placeholder)

    # Runtime order is round 4 ranking, then round 5 country board.
    ranking_source = ordered[3]
    ranking_rows = playable_rows(ranking_source)
    rank_targets = [1, 12, 35, 75]
    chosen = []
    used = set()
    selected_values = set()
    used_regions = set()
    for target in rank_targets:
        candidates = [item for item in ranking_rows if item["iso3"] not in used and format_value(ranking_source, item) not in selected_values]
        row = min(candidates, key=lambda item: (
            abs(game_rank(item) - target)
            + (24 if item.get("region") in used_regions and item.get("region") else 0)
            - (5 if item["iso3"] in FAMILIAR_COUNTRIES else 0)
        ))
        chosen.append(row)
        used.add(row["iso3"])
        selected_values.add(format_value(ranking_source, row))
        if row.get("region"):
            used_regions.add(row["region"])
    if theme_id == "school-days":
        # Recognizable countries and four genuinely different legal durations.
        lookup = {row["iso3"]: row for row in ranking_rows}
        chosen = [lookup[code] for code in ("BRA", "FRA", "JPN", "IND")]
    chosen.sort(key=game_rank)
    board_source = ordered[4]
    # Board positions rank the complete eligible country list, not a sample of
    # a broader country-and-territory table. Keep source ranks in the snapshot.
    board_rows = [dict(row, gameRank=index + 1)
                  for index, row in enumerate(playable_rows(board_source))]
    board = metric_puzzle(board_source, labels[4], 5, board_rows[:10])
    board["type"] = "free"
    # Never choose an alphabetical subset of countries tied at the cutoff.
    safe_limits = [n for n in range(7, 11)
                   if len(board_rows) >= n and
                   (len(board_rows) == n or
                    format_value(board_source, board_rows[n - 1]) != format_value(board_source, board_rows[n]))]
    if not safe_limits:
        raise ValueError(f"{theme_id}: no fair top 7–10 cutoff; choose another board metric")
    board["boardLimit"] = safe_limits[-1]
    board["clueSample"] = False
    board["boardHintNote"] = board_hint(board_source, labels[4])
    board["boardScopeNote"] = "Countries with reported data; territories excluded."
    board["detail"] += " Board ranks cover countries with reported data, excluding territories."
    board["rankingScope"] = "island-countries-with-data" if theme_id == "island-nations" else "countries-with-data"
    if theme_id == "island-nations":
        board["boardHintNote"] += " Island countries only."

    questions.append(board)

    ranking = metric_puzzle(ranking_source, labels[3], 4, chosen)
    ranking["type"] = "ranking"
    ranking["rankingTitle"] = labels[3]
    ranking["questionNote"] = ""
    ranking["contextPeriod"] = ranking["year"]
    if ranking_source.get("interpretationNote"):
        ranking["questionNote"] = "This compares two amounts, so it can exceed 100%."
    ranking["order"] = [0, 1, 2, 3]
    questions.append(ranking)

    # Reject ambiguous MC labels, missing country rows, and source/value issues.
    for slot, puzzle in enumerate(questions, 1):
        if len(puzzle["rows"]) < 4:
            raise ValueError(f"{theme_id} round {slot}: too few playable rows")
        if slot <= 2 and (len(puzzle["options"]) != 4 or len(set(puzzle["options"])) != 4):
            raise ValueError(f"{theme_id} round {slot}: choices must be four distinct labels")
        if any(not re.search(r"\.\d", row[2]) for row in puzzle["rows"]):
            raise ValueError(f"{theme_id} round {slot}: all figures must retain one decimal place")

    odd = odd_dataset_payload(ordered[2], decoy_rank)
    return {
        "schemaVersion": 1,
        "revision": 3 if theme_id == "school-days" else 2,
        "id": f"THEME-{theme_id}",
        "themeId": theme_id,
        "theme": ordered[0]["theme"],
        "status": "playable-review-draft",
        "sourceDatasets": [dataset["id"] for dataset in ordered],
        "questions": questions,
        "countryGames": {"oddOneOut": odd},
    }


def load_source_data():
    source = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    overrides = {d["id"]: d for p in (ROOT / "content/theme-source-overrides").glob("*.json")
                 for d in [json.loads(p.read_text(encoding="utf-8"))]}
    known_ids = {d["id"] for d in source["datasets"]}
    if overrides.keys() - known_ids:
        raise ValueError("A source override does not match an existing dataset ID")
    source["datasets"] = [overrides.get(d["id"], d) for d in source["datasets"]]
    config = json.loads((ROOT / "content/country-theme-batch-indicators.json").read_text())
    expected = {f"{theme['id']}-r{slot}": metric["code"]
                for theme in config["themes"] if theme["id"] != "weather-report"
                for slot, metric in enumerate(theme["rounds"], 1)}
    for dataset in source["datasets"]:
        if dataset["id"] in expected and dataset["indicatorCode"] != expected[dataset["id"]]:
            raise ValueError(f"{dataset['id']}: source does not match the configured metric; refresh its snapshot")
    return source


def main():
    source = load_source_data()
    grouped = by_theme(source["datasets"])
    sources_by_id = {dataset["id"]: dataset for dataset in source["datasets"]}
    geography = json.loads((ROOT / "content/board-assist-geography.json").read_text())
    label_catalog = {dataset["id"]: ANSWER_OVERRIDES.get(dataset["id"], dataset["title"]) for dataset in source["datasets"]}
    if source.get("themeCount") != 15 or source.get("datasetCount") != 75 or len(grouped) != 15:
        raise ValueError("Expected the complete 15-theme, 75-dataset source batch")
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    entries = []
    for index, (theme_id, data) in enumerate(grouped.items()):
        if set(data) != {1, 2, 3, 4, 5}:
            raise ValueError(f"{theme_id}: expected five distinct source rounds")
        payload = build_theme(theme_id, data, ODD_DECOY_TARGETS[index], label_catalog)
        base = payload["questions"]
        active_codes = [base[0]["indicatorCode"], base[1]["indicatorCode"], payload["countryGames"]["oddOneOut"]["indicatorCode"], base[4]["indicatorCode"], base[3]["indicatorCode"]]
        if len(set(active_codes)) != 5:
            raise ValueError(f"{theme_id}: active rounds must use five distinct source metrics")
        if any(len(question["options"]) != 4 for question in base[:2]):
            raise ValueError(f"{theme_id}: first two rounds each need four choices")
        if len(base[4]["rows"]) != 4 or len({row[2] for row in base[4]["rows"]}) != 4:
            raise ValueError(f"{theme_id}: ranking needs four distinct values")
        board = base[3]
        if not 7 <= board["boardLimit"] <= 10 or len(board["rows"]) < board["boardLimit"]:
            raise ValueError(f"{theme_id}: board must support seven to ten answers")
        if [row[3] for row in board["rows"]] != list(range(1, len(board["rows"]) + 1)):
            raise ValueError(f"{theme_id}: country board ranks must be consecutive from one")
        full_rows = playable_rows(sources_by_id[payload["sourceDatasets"][4]])
        board["assistData"] = {
            "source": board["source"], "year": board["year"], "geographySource": geography["source"],
            "countries": {row["iso2"]: {"name": country_name(row), "rank": rank,
                                       "continent": geography["continents"][row["iso2"]]}
                          for rank, row in enumerate(full_rows, 1)}
        }
        file = f"{theme_id}.json"
        (OUTPUT_DIR / file).write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        entries.append({"id": payload["id"], "themeId": theme_id, "title": payload["theme"], "file": file, "sourceDatasetIds": payload["sourceDatasets"]})
    manifest = {
        "schemaVersion": 1,
        "status": "private-review-only",
        "description": "Fifteen country-theme drafts. Excluded from the live manifest, release queue, and production schedule.",
        "themes": entries,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # The user's existing preview server serves dist/ as its web root. Keep
    # convenience copies ignored by Git so these drafts cannot ship to Vercel.
    LOCAL_PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    LOCAL_DATA_DIR.mkdir(parents=True, exist_ok=True)
    (LOCAL_PREVIEW_DIR / "index.html").write_text(
        REVIEW_PAGE.read_text(encoding="utf-8")
        .replace("../../dist/", "../")
        .replace("../../content/theme-editions/", "../theme-content/"),
        encoding="utf-8",
    )
    shutil.copy2(ROOT / "dist" / "atlas-route.svg", LOCAL_PREVIEW_DIR / "atlas-route.svg")
    shutil.copy2(MANIFEST_PATH, LOCAL_DATA_DIR / "manifest.json")
    for entry in entries:
        shutil.copy2(OUTPUT_DIR / entry["file"], LOCAL_DATA_DIR / entry["file"])
    print(f"Built {len(entries)} playable country theme drafts in {OUTPUT_DIR.relative_to(ROOT)}")
    print("Local-only preview: /theme-review/?theme=connected-world (not tracked or deployed)")


if __name__ == "__main__":
    main()
