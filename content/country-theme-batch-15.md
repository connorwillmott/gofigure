# Country theme batch: sourced data for 15 drafts

Status: **source tables collected and validated; 15 playable review drafts are built.** These drafts are not in the release queue or the public daily manifest.

The full tables are in [`country-theme-datasets-15.json`](country-theme-datasets-15.json). It contains 75 datasets (five per theme), with every available country row for the selected period, raw source values, one-decimal display values, ISO codes, source links, official definitions, and coverage counts. Rebuild them with `python3 scripts/fetch_country_theme_datasets.py`.

Playable drafts are in [`theme-editions/`](theme-editions/) with a private review manifest. Build them with `python3 scripts/build_country_theme_games.py`, then play them locally at `/tools/theme-review/?theme=connected-world` (choose any theme from the picker). Round 1–2 clue lists sample countries across high, middle, and lower ranks; round 3 uses a separately ranked country outside the top five; round 4 shows four values selected to remain distinct at one decimal; round 5 is a seven-answer board. Each round's period and measurement basis are shown. Island Nations is scoped and ranked within sovereign island and archipelagic countries. These are review drafts, not approved games.

The importer chooses the latest unused World Bank reference year with at least 50 non-aggregate country rows, retains all rows for that year, and skips indicator-years already used in the existing Country catalog. Every selected WDI dataset currently has at least 50 source rows and 50 rows supported by the game country picker. Climate tables use country-level observed CRU TS4.08 data for the 1991–2020 normal. The seasonal temperature range is derived from the four source seasonal means; its formula is recorded in the dataset.

Raw source values are fetched from the official APIs and checked against official indicator metadata. Values are not hand-entered. Familiar country names are used for the game, while official names and ISO codes remain in each row. Display values have one decimal place; raw precision is retained.

## Dataset inventory

These are five candidate datasets per theme, in intended round order. The playable drafts apply the current game structure to these datasets; source and inventory details below document the underlying full country tables.

### Connected World

1. **People using the internet** — 2023; % of population; 181 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IT.NET.USER.ZS?date=2023&format=json&per_page=400)
   - Official series: Individuals using the Internet (% of population)
2. **Mobile phone subscriptions** — 2023; per 100 people; 172 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IT.CEL.SETS.P2?date=2023&format=json&per_page=400)
   - Official series: Mobile cellular subscriptions (per 100 people)
3. **Fixed broadband subscriptions** — 2023; per 100 people; 169 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IT.NET.BBND.P2?date=2023&format=json&per_page=400)
   - Official series: Fixed broadband subscriptions (per 100 people)
4. **Fixed telephone subscriptions** — 2024; per 100 people; 146 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IT.MLT.MAIN.P2?date=2024&format=json&per_page=400)
   - Official series: Fixed telephone subscriptions (per 100 people)
5. **Adults with a bank or mobile-money account** — 2021; % of adults; 122 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/FX.OWN.TOTL.ZS?date=2021&format=json&per_page=400)
   - Official series: Account ownership at a financial institution or with a mobile-money-service provider (% of population ages 15+)

### What We Eat

1. **Wild fish catch** — 2023; metric tons; 215 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.FSH.CAPT.MT?date=2023&format=json&per_page=400)
   - Official series: Capture fisheries production (metric tons)
2. **Farmed fish and seafood production** — 2024; metric tons; 215 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.FSH.AQUA.MT?date=2024&format=json&per_page=400)
   - Official series: Aquaculture production (metric tons)
3. **Grain production** — 2023; metric tons; 180 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/AG.PRD.CREL.MT?date=2023&format=json&per_page=400)
   - Official series: Cereal production (metric tons)
4. **Grain harvested per hectare** — 2023; kg per hectare; 179 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/AG.YLD.CREL.KG?date=2023&format=json&per_page=400)
   - Official series: Cereal yield (kg per hectare)
5. **People without enough food energy** — 2024; % of population; 165 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SN.ITK.DEFC.ZS?date=2024&format=json&per_page=400)
   - Official series: Prevalence of undernourishment (% of population)

### The Age Mix

1. **People aged 65 or older** — 2024; % of population; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.POP.65UP.TO.ZS?date=2024&format=json&per_page=400)
   - Official series: Population ages 65 and above (% of total population)
2. **People under 15** — 2024; % of population; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.POP.0014.TO.ZS?date=2024&format=json&per_page=400)
   - Official series: Population ages 0-14 (% of total population)
3. **People aged 15 to 64** — 2024; % of population; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.POP.1564.TO.ZS?date=2024&format=json&per_page=400)
   - Official series: Population ages 15-64 (% of total population)
4. **Births per woman** — 2023; births per woman; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.DYN.TFRT.IN?date=2023&format=json&per_page=400)
   - Official series: Fertility rate, total (births per woman)
5. **Life expectancy at birth** — 2023; years; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.DYN.LE00.IN?date=2023&format=json&per_page=400)
   - Official series: Life expectancy at birth, total (years)

### People at Work

1. **Unemployment rate** — 2024; % of labor force; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.UEM.TOTL.ZS?date=2024&format=json&per_page=400)
   - Official series: Unemployment, total (% of total labor force) (modeled ILO estimate)
2. **People in the labor force** — 2024; people; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.TLF.TOTL.IN?date=2024&format=json&per_page=400)
   - Official series: Labor force, total
3. **Workers in farming** — 2024; % of employment; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.AGR.EMPL.ZS?date=2024&format=json&per_page=400)
   - Official series: Employment in agriculture (% of total employment) (modeled ILO estimate)
4. **Workers in industry** — 2024; % of employment; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.IND.EMPL.ZS?date=2024&format=json&per_page=400)
   - Official series: Employment in industry (% of total employment) (modeled ILO estimate)
5. **Workers in services** — 2024; % of employment; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.SRV.EMPL.ZS?date=2024&format=json&per_page=400)
   - Official series: Employment in services (% of total employment) (modeled ILO estimate)

### Water We Use

1. **Renewable freshwater resources** — 2021; billion m³ per year; 183 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.H2O.INTR.K3?date=2021&format=json&per_page=400)
   - Official series: Renewable internal freshwater resources, total (billion cubic meters)
2. **Freshwater withdrawals used for agriculture** — 2022; % of total withdrawals; 178 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.H2O.FWAG.ZS?date=2022&format=json&per_page=400)
   - Official series: Annual freshwater withdrawals, agriculture (% of total freshwater withdrawal)
3. **Freshwater withdrawn each year** — 2021; billion m³ per year; 181 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.H2O.FWTL.K3?date=2021&format=json&per_page=400)
   - Official series: Annual freshwater withdrawals, total (billion cubic meters)
4. **Freshwater withdrawals compared with available resources** — 2021; % of available freshwater resources; 178 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.H2O.FWST.ZS?date=2021&format=json&per_page=400)
   - Official series: Level of water stress: freshwater withdrawal as a proportion of available freshwater resources
   - Interpretation: This is withdrawals divided by renewable freshwater resources after environmental needs are considered; it can exceed 100% when withdrawals are greater than the available amount.
5. **People using at least basic drinking water** — 2023; % of population; 203 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SH.H2O.BASW.ZS?date=2023&format=json&per_page=400)
   - Official series: People using at least basic drinking water services (% of population)

### Weather Report

1. **Average annual temperature** — 1991–2020 climate normal; °C; 215 countries. [World Bank Climate Change Knowledge Portal · observed CRU TS4.08](https://cckpapi.worldbank.org/cckp/v1/cru-x0.5_climatology_tas_climatology_annual_1991-2020_mean_historical_cru_ts4.08_mean/all_countries?_format=json)
   - Method: Country-level observed CRU climatology for the 1991–2020 climate normal.
2. **Average daily high temperature** — 1991–2020 climate normal; °C; 215 countries. [World Bank Climate Change Knowledge Portal · observed CRU TS4.08](https://cckpapi.worldbank.org/cckp/v1/cru-x0.5_climatology_tasmax_climatology_annual_1991-2020_mean_historical_cru_ts4.08_mean/all_countries?_format=json)
   - Method: Country-level observed CRU climatology for the 1991–2020 climate normal.
3. **Average daily low temperature** — 1991–2020 climate normal; °C; 215 countries. [World Bank Climate Change Knowledge Portal · observed CRU TS4.08](https://cckpapi.worldbank.org/cckp/v1/cru-x0.5_climatology_tasmin_climatology_annual_1991-2020_mean_historical_cru_ts4.08_mean/all_countries?_format=json)
   - Method: Country-level observed CRU climatology for the 1991–2020 climate normal.
4. **Annual precipitation** — 1991–2020 climate normal; mm per year; 215 countries. [World Bank Climate Change Knowledge Portal · observed CRU TS4.08](https://cckpapi.worldbank.org/cckp/v1/cru-x0.5_climatology_pr_climatology_annual_1991-2020_mean_historical_cru_ts4.08_mean/all_countries?_format=json)
   - Method: Country-level observed CRU climatology for the 1991–2020 climate normal.
5. **Seasonal average temperature range** — 1991–2020 climate normal; °C difference; 215 countries. [World Bank Climate Change Knowledge Portal · observed CRU TS4.08](https://cckpapi.worldbank.org/cckp/v1/cru-x0.5_climatology_tas_climatology_seasonal_1991-2020_mean_historical_cru_ts4.08_mean/all_countries?_format=json)
   - Method: Difference between the highest and lowest of the four CCKP seasonal mean-temperature values (Dec–Feb, Mar–May, Jun–Aug, Sep–Nov).

### City Life

1. **Population density** — 2023; people per km²; 215 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EN.POP.DNST?date=2023&format=json&per_page=400)
   - Official series: Population density (people per sq. km of land area)
2. **People living in cities** — 2024; people; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.URB.TOTL?date=2024&format=json&per_page=400)
   - Official series: Urban population
3. **Share of people living in cities over one million** — 2024; % of population; 121 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EN.URB.MCTY.TL.ZS?date=2024&format=json&per_page=400)
   - Official series: Population in urban agglomerations of more than 1 million (% of total population)
4. **City population growth** — 2024; % per year; 217 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SP.URB.GROW?date=2024&format=json&per_page=400)
   - Official series: Urban population growth (annual %)
5. **Urban residents in the largest city** — 2024; % of urban population; 153 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EN.URB.LCTY.UR.ZS?date=2024&format=json&per_page=400)
   - Official series: Population in the largest city (% of urban population)

### School Days

1. **Gross primary school enrollment** — 2023; % of official school-age population; 166 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.PRM.ENRR?date=2023&format=json&per_page=400)
   - Official series: School enrollment, primary (% gross)
   - Interpretation: This is gross enrollment: it counts enrolled students of any age over the official school-age population, so it can exceed 100%.
2. **Government spending on education** — 2023; % of GDP; 121 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.XPD.TOTL.GD.ZS?date=2023&format=json&per_page=400)
   - Official series: Government expenditure on education, total (% of GDP)
3. **Primary-age children out of school** — 2024; % of primary school-age children; 120 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.PRM.UNER.ZS?date=2024&format=json&per_page=400)
   - Official series: Children out of school (% of primary school age)
4. **Years of required schooling** — 2024; years; 195 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.COM.DURS?date=2024&format=json&per_page=400)
   - Official series: Compulsory education, duration (years)
5. **Lower-secondary school completion** — 2024; % of relevant age group; 108 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.SEC.CMPT.LO.ZS?date=2024&format=json&per_page=400)
   - Official series: Lower secondary completion rate, total (% of relevant age group)
   - Interpretation: This is a gross intake ratio to the last grade; new entrants are counted regardless of age, so it can exceed 100%.

### Healthy Lives

1. **Deaths before age five** — 2023; per 1,000 live births; 196 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SH.DYN.MORT?date=2023&format=json&per_page=400)
   - Official series: Mortality rate, under-5 (per 1,000 live births)
2. **Doctors** — 2022; per 1,000 people; 125 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SH.MED.PHYS.ZS?date=2022&format=json&per_page=400)
   - Official series: Physicians (per 1,000 people)
3. **Hospital beds** — 2022; per 1,000 people; 111 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SH.MED.BEDS.ZS?date=2022&format=json&per_page=400)
   - Official series: Hospital beds (per 1,000 people)
4. **Health spending** — 2022; % of GDP; 192 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SH.XPD.CHEX.GD.ZS?date=2022&format=json&per_page=400)
   - Official series: Current health expenditure (% of GDP)
5. **Births attended by trained health workers** — 2019; % of births; 86 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SH.STA.BRTC.ZS?date=2019&format=json&per_page=400)
   - Official series: Births attended by skilled health staff (% of total)

### Nature Counts

1. **Land covered by forests** — 2023; % of land area; 213 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/AG.LND.FRST.ZS?date=2023&format=json&per_page=400)
   - Official series: Forest area (% of land area)
2. **Land protected for nature** — 2024; % of land area; 213 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.LND.PTLD.ZS?date=2024&format=json&per_page=400)
   - Official series: Terrestrial protected areas (% of total land area)
3. **Threatened mammal species** — 2022; species; 215 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EN.MAM.THRD.NO?date=2022&format=json&per_page=400)
   - Official series: Mammal species, threatened
4. **Air pollution from fine particles** — 2022; µg/m³; 200 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EN.ATM.PM25.MC.M3?date=2022&format=json&per_page=400)
   - Official series: PM2.5 air pollution, mean annual exposure (micrograms per cubic meter)
5. **Fertilizer used per hectare of arable land** — 2023; kg per hectare; 191 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/AG.CON.FERT.ZS?date=2023&format=json&per_page=400)
   - Official series: Fertilizer consumption (kilograms per hectare of arable land)

### Getting Around

1. **Air passengers carried** — 2022; passengers; 151 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IS.AIR.PSGR?date=2022&format=json&per_page=400)
   - Official series: Air transport, passengers carried
2. **Air freight carried** — 2022; million ton-km; 161 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IS.AIR.GOOD.MT.K1?date=2022&format=json&per_page=400)
   - Official series: Air transport, freight (million ton-km)
3. **Rail freight moved** — 2020; million ton-km; 62 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IS.RRS.GOOD.MT.K6?date=2020&format=json&per_page=400)
   - Official series: Railways, goods transported (million ton-km)
4. **Rail passenger travel** — 2019; million passenger-km; 68 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IS.RRS.PASG.KM?date=2019&format=json&per_page=400)
   - Official series: Railways, passengers carried (million passenger-km)
5. **Length of railway lines** — 2020; km; 66 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/IS.RRS.TOTL.KM?date=2020&format=json&per_page=400)
   - Official series: Rail lines (total route-km)

### Power and Fuel

1. **People with access to electricity** — 2023; % of population; 215 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EG.ELC.ACCS.ZS?date=2023&format=json&per_page=400)
   - Official series: Access to electricity (% of population)
2. **Electricity generated from coal** — 2023; % of electricity output; 87 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EG.ELC.COAL.ZS?date=2023&format=json&per_page=400)
   - Official series: Electricity production from coal sources (% of total)
3. **Energy from renewable sources** — 2021; % of final energy use; 212 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EG.FEC.RNEW.ZS?date=2021&format=json&per_page=400)
   - Official series: Renewable energy consumption (% of total final energy consumption)
4. **Electricity use per person** — 2023; kWh per person; 149 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EG.USE.ELEC.KH.PC?date=2023&format=json&per_page=400)
   - Official series: Electric power consumption (kWh per capita)
5. **People with access to clean cooking fuels** — 2023; % of population; 192 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EG.CFT.ACCS.ZS?date=2023&format=json&per_page=400)
   - Official series: Access to clean fuels and technologies for cooking (% of population)

### Island Nations

Scope: Sovereign island and archipelagic countries only; exclude non-sovereign territories and countries with continental mainland territory. Full source tables are retained; country rows are flagged for sample curation.

1. **International tourist arrivals** — 2019; arrivals; 179 countries; 44 island-country rows. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ST.INT.ARVL?date=2019&format=json&per_page=400)
   - Official series: International tourism, number of arrivals
2. **Land area** — 2023; km²; 215 countries; 46 island-country rows. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/AG.LND.TOTL.K2?date=2023&format=json&per_page=400)
   - Official series: Land area (sq. km)
3. **Territorial waters protected for nature** — 2024; % of territorial waters; 174 countries; 46 island-country rows. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.MRN.PTMR.ZS?date=2024&format=json&per_page=400)
   - Official series: Marine protected areas (% of territorial waters)
4. **Population living under 5 meters elevation** — 2015; % of population; 215 countries; 46 island-country rows. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/EN.POP.EL5M.ZS?date=2015&format=json&per_page=400)
   - Official series: Population living in areas where elevation is below 5 meters (% of total population)
5. **Renewable freshwater per person** — 2021; m³ per person per year; 183 countries; 38 island-country rows. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/ER.H2O.INTR.PC?date=2021&format=json&per_page=400)
   - Official series: Renewable internal freshwater resources per capita (cubic meters)

### Money Across Borders

1. **Exports of goods and services** — 2024; current US$; 171 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/NE.EXP.GNFS.CD?date=2024&format=json&per_page=400)
   - Official series: Exports of goods and services (current US$)
2. **Imports of goods and services** — 2024; current US$; 171 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/NE.IMP.GNFS.CD?date=2024&format=json&per_page=400)
   - Official series: Imports of goods and services (current US$)
3. **Trade compared with the economy** — 2024; % of GDP; 172 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/NE.TRD.GNFS.ZS?date=2024&format=json&per_page=400)
   - Official series: Trade (% of GDP)
   - Interpretation: Trade is exports plus imports of goods and services as a share of GDP; an open economy can exceed 100%.
4. **Foreign investment compared with the economy** — 2024; % of GDP; 194 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/BX.KLT.DINV.WD.GD.ZS?date=2024&format=json&per_page=400)
   - Official series: Foreign direct investment, net inflows (% of GDP)
   - Interpretation: Net foreign investment inflows are divided by GDP; this ratio can exceed 100% or be negative.
5. **Money sent home by workers abroad** — 2024; current US$; 140 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/BX.TRF.PWKR.CD?date=2024&format=json&per_page=400)
   - Official series: Personal transfers, receipts (BoP, current US$)

### Women Around the World

1. **Seats in parliament held by women** — 2024; % of total seats; 183 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SG.GEN.PARL.ZS?date=2024&format=json&per_page=400)
   - Official series: Proportion of seats held by women in national parliaments (%)
2. **Women participating in the labor force** — 2025; % of women ages 15+; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.TLF.CACT.FE.ZS?date=2025&format=json&per_page=400)
   - Official series: Labor force participation rate, female (% of female population ages 15+) (modeled ILO estimate)
3. **Women in the labor force who are unemployed** — 2025; % of female labor force; 182 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SL.UEM.TOTL.FE.ZS?date=2025&format=json&per_page=400)
   - Official series: Unemployment, female (% of female labor force) (modeled ILO estimate)
4. **Women who can read and write** — 2019; % of women ages 15+; 58 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.ADT.LITR.FE.ZS?date=2019&format=json&per_page=400)
   - Official series: Literacy rate, adult female (% of females ages 15 and above)
5. **Girls completing primary school** — 2024; % of relevant age group; 110 countries. [World Bank World Development Indicators](https://api.worldbank.org/v2/country/all/indicator/SE.PRM.CMPT.FE.ZS?date=2024&format=json&per_page=400)
   - Official series: Primary completion rate, female (% of relevant age group)
   - Interpretation: This is a gross intake ratio to the last grade; new entrants are counted regardless of age, so it can exceed 100%.

## Fact-check and editorial notes

- 15 themes × 5 datasets = 75 country-level tables. The 70 WDI tables use distinct indicator codes; none reuses an exact indicator-and-year from the existing Country catalog.
- The Island Nations clue scope has 38–46 sovereign island or archipelagic countries per source table. All source rows remain available, with island membership marked for curation.
- World Bank regional and income-group aggregates are excluded. Every row keeps source country codes, the official name, normalized game name, raw value, display value, and descending value rank.
- Some percentages can exceed 100 for valid reasons: gross school enrollment counts enrolled students regardless of age; school completion here is a gross intake ratio to the last grade; water stress compares withdrawals with renewable resources; trade compares exports plus imports with GDP; and investment inflows are divided by GDP. The dataset records plain-language notes for these cases.
- A high undernourishment value is not a direct measurement of what each person ate. The source definition and note stay attached.
- Every display string uses a consistent single decimal place, including `.0`; the raw value remains unchanged for verification.
- WDI reference years differ by indicator. Show each round’s own year; do not imply the five rounds share one snapshot.
- Source correctness does not guarantee good gameplay. Samples, distractors, wording, difficulty, and round flow still need editorial review.

Climate references: [CCKP download/API instructions](https://climateknowledgeportal.worldbank.org/download-data), [CCKP metadata](https://climateknowledgeportal.worldbank.org/metadata), and [CCKP observed climate data reference](https://doi.org/10.57966/tw2k-9h36). These are observed climate normals, not forecasts.

Nothing in this file is approved or scheduled for publication. Next, turn the datasets into actual question payloads, inspect the country samples and answer options, then playtest locally.
