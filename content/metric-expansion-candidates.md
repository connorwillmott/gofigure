# Country metric expansion: research longlist

Status: research candidates only. Nothing in this file has been added to the production catalog or approved for release.

## What the daily game needs

- Keep the five-round structure. Each edition should feel like a different little subject, not five obscure versions of one topic.
- Favor everyday wording and facts that a player can make a reasonable guess about: age, food, health, climate, school, work, culture, communications, and daily costs.
- Avoid filling the next several days with the same broad family, even when the exact indicators differ.
- For the two “guess the metric” rounds, do not automatically show only the top five countries. A deliberate sample spanning high, middle, and low values can make the metric easier to infer. If the displayed countries are a sample, label them as examples rather than imply that they are the top-ranked countries. Keep genuinely ranked challenges clearly ranked.
- Put the reference year or period in the question itself, in a consistent, visible place. Don’t make players infer whether the numbers are current, historical, or an average over several years. A recurring category can be reused in a different year when the comparison is interesting, accurate, and clearly labeled (for example, “2018 regular season” in Football).
- Before adopting a metric, freeze one reference year or period, verify at least ten usable country values in that same period, check names/units/outliers and rounding, and record the source definition and retrieval date. Distinguish direct reports from estimates. Don’t combine a “latest value” from different years into a pretend single-year comparison.
- For metric-guess rounds, choose a clue-balanced country sample rather than defaulting to the top 10: include a few recognizable high values, some middle-of-the-pack values, and at least one lower value when the distribution allows. The sample should make the metric inferable without making the answer trivial. If rows are sorted by value, call it a “country sample” or “examples,” not “top countries.” The ranking round and country-finding board must keep their true rank/top-country framing.
- Build the calendar as a sequence, not 100 isolated puzzles: rotate broad families and avoid adjacent days with the same topic, data source, and clue pattern. Across a week, mix everyday categories (food, age, weather, travel, school, work, phones/internet) with occasional harder or more serious subjects. Bring back a category only when the year, angle, or game mechanic makes it feel meaningfully different.
- Add source-specific data imports at build/review time. Keep the public game static and serve its already-curated daily JSON; do not make a player session depend on several outside APIs.

The existing bank contains 100 World Bank indicators, but the current approved runway repeats electricity-generation and crop/land themes. The Country difficulty feedback calls for more recognizable subjects as well as more categories.

## Broad-coverage sources and candidates

“Coverage signal” below describes the source’s overall reach or a documented indicator release. It is not a promise that a particular recent year has ten usable values; that still needs a data pull.

The following are additional pools to evaluate beyond the first batch. They are deliberately candidates, not approved rounds; exact-year coverage and definitions still need to be checked before a daily edition is built.

### Water, cities, and getting around

The [UN SDG 6 country data annex](https://www.unwater.org/sites/default/files/2024-08/SDG6_Summary_Brief_Mid-term-status-of-SDG6-global-indicators_2024_EN.pdf) includes country values for several understandable household measures, though available years and coverage differ by measure. The 2026 synthesis notes estimates for safely managed drinking water in 130 countries and safely managed sanitation in 136 countries for its reporting period, so these are promising but require a 10-country same-year slice.

- Share of people with safely managed drinking water (with rural/urban split if useful).
- Share of people with safely managed sanitation.
- Share of homes with a handwashing place with soap and water.
- Share of wastewater safely treated (domestic wastewater is more promising than industrial; the cited 2024 brief says industrial data covered only 22 countries).
- Share of monitored lakes and rivers with good water quality (monitoring coverage varies).
- Freshwater withdrawals compared with available water (water stress; can exceed 100%, so explain the denominator).
- Water-use efficiency: economic value produced per cubic metre of water used (less familiar, perhaps better for an expert board).

The World Bank’s [urban development indicators](https://data.worldbank.org/indicator?tab=all) offer more potential clue sets: share of people living in cities, urban population growth, population of the biggest city, biggest city’s share of urban residents, population density, and people living in low-elevation urban areas. These are not all distinct enough to schedule back-to-back; avoid asking five versions of “how urban is this country?”

UNdata’s [tourism and transport tables](https://data.un.org/Default.aspx) and annual *Statistical Yearbook* table on [tourist arrivals and spending](https://data.un.org/_Docs/SYB/PDFs/SYB67_176_202411_Tourist-Visitors%20Arrival%20and%20Expenditure.pdf) add travel-themed options:

- International tourist arrivals (count; use a year outside the COVID disruption if the puzzle is about normal travel, or make the pandemic-era year the point).
- Tourism spending by visitors (total dollars; distinguish this from arrivals and from domestic tourism).
- Tourism spending per visitor, if the source provides a clean derived comparison.
- International students from abroad (UIS; check same academic year and whether the count is inbound or outbound).

These sound accessible, but arrival counts may mean tourists, visitors, or overnight stays depending on each country’s reporting method. Read the series notes and select one comparable definition before use.

### A much larger energy pool

The UN Statistics Division’s [Energy Statistics database](https://unstats.un.org/unsd/energystats/data/) covers 230+ countries and territories, annually from 1950 onward. Its [Electricity Profiles](https://unstats.un.org/unsd/energystats/pubs/eprofiles/) provide internationally comparable country profiles for 2018–2023 across 200+ countries and areas. It gives a deep source pool, but the upcoming Country schedule already overuses energy, so treat this as future depth rather than an immediate fix.

- Electricity used per person (kWh/person).
- Electricity produced per person.
- Share of electricity from hydropower, wind, solar, or fossil fuels.
- Total electricity use, generation, or installed capacity (gross totals favor large countries; keep separate from per-person measures).
- Energy use per person and energy use per unit of economic output.
- Share of a country’s energy that it imports or produces domestically.
- Coal, oil, natural gas, or renewable energy production/consumption (choose recognizable labels and avoid a same-day cluster of fuel questions).

Use “electricity” and “energy” precisely. A broad energy balance can include fuel used directly for heat and transport; electricity is only one part. A historical edition is easy to label because the UN country series extends back decades, but choose a year with sufficient country coverage.

### Household costs, trade, and money

- Price of a 5 GB mobile data plan, or fixed broadband, from ITU’s 2025 basket definitions. Good everyday puzzle; state whether the price is in US dollars or as a share of monthly income, and don’t mix basket sizes across years.
- Exports of familiar products (coffee, tea, bananas, chocolate/cocoa, flowers, cars, or video games) from UN Comtrade/FAO. Prefer “export value” or “export weight” stated clearly; small island re-export hubs can distort totals, so choose deliberately.
- Share of a familiar product that is imported rather than grown/produced locally, if a consistent FAO/Comtrade balance can be assembled.
- Currency in circulation per person or cashless-payment use from central-bank/IMF sources: interesting, but source definitions and availability need more research before ranking.
- Household spending shares on food, housing, or transport: potentially relatable but household survey years vary; use a shared survey round or don’t compare as if contemporaneous.

The World Bank’s [Global Findex 2025](https://www.worldbank.org/en/publication/globalfindex/download-data) adds a particularly strong, player-friendly snapshot: nationally representative surveys of about 148,000 adults in 141 economies were conducted in 2024. Country indicators are downloadable and include 2024, 2021, 2017, 2014, and 2011, making it easy to build a clearly dated return of a category.

- Share of adults who own a mobile phone or smartphone.
- Share of adults who used digital payments in the last year.
- Share of adults with a bank or mobile-money account.
- Share of adults who saved or borrowed through a financial account.
- Share of adults who could cover expenses after losing their main income source (define the time window and answer choices plainly).
- Gaps in phone ownership or digital payment use by age, gender, rural/urban status, or income. Use a single subgroup contrast as the puzzle rather than overloading one question.

This could make an unusually cohesive “life online” day, but we should avoid turning every round into a percentage. Pair one Findex question with something concrete like phone/data prices, or use the data to choose countries as clues for a different metric. Findex is a survey and adult-level measures are not the same as household internet access.

The [ITU ICT Development Index 2025](https://www.itu.int/itu-d/reports/statistics/idi2025/) provides another useful period snapshot: its country annex lists 2023 values for phone ownership, household internet access, mobile subscriptions, 4G coverage, broadband traffic per subscription, and broadband price as a share of income. It is less current than the 2025 affordability collection, but its measures are clearly dated and offer good question variety. Check which individual columns cover at least ten countries before selecting one.

### Food, beyond farming output

In addition to the FAOSTAT food-balance measures above, test these distinct, plain-language angles:

- Food energy available per person from staple foods versus total food.
- How much of the available food supply is cereals, fruit/vegetables, meat, fish, or dairy.
- Amount of food available per person for selected familiar foods.
- Share of a country’s food supply that is imported (only if the balance definition is clear and values are available for a common year).
- Food lost after harvest / food waste per person: concept is engaging, but country coverage and household-versus-retail definitions need a careful check.
- Fish caught in the wild versus farmed: keep these separate; “aquaculture” alone is too technical for many players.

This family should be rationed: a food edition can be memorable, but multiple rounds all about crop tonnage will feel like the same question.

### More life, health, school, and work clues

WHO sources provide additional, interpretable measures, but a few are based on latest available national data with differing years. The WHO notes this issue explicitly for health-worker density. Use only a single shared period or label the mixed-year nature plainly (preferably skip mixed-year lists).

- Doctors, nurses, dentists, or hospital beds per 10,000 people. They have intuitive meaning, though their latest national reporting years vary.
- Share of births attended by skilled health staff; share of births in health facilities.
- Share of children receiving DTP or measles vaccination (watch for reported/admin values above 100; use vetted WHO/UNICEF estimates and explain if needed).
- Adult tobacco use, alcohol use per adult, or obesity prevalence (modeled estimates, reference year shown).
- Average life expectancy at birth; healthy life expectancy (HALE) adds a meaningful “years in good health” angle but may be harder to explain.
- Average age and share of population aged 0–14, 15–64, or 65+ from one UN WPP edition. Use one age band per question; percentage shares should sum plausibly and round consistently.
- School enrollment, literacy, completion, out-of-school rates, and school internet availability (UIS; only after a same-period country coverage audit).
- Average weekly working hours; youth NEET share; informal work share; share of employment in agriculture, industry, or services (ILO). State the population and age group in everyday language.
- Women’s share of seats in national parliament. It is easy to understand, but the date is a snapshot and changes after elections; show the as-of date or year.

### Culture and days with a different feel

- Feature films produced in a year (WIPO/Omdia, around 104 economies in the cited 2024 dataset; clear reuse terms before use).
- Per-person public spending to protect cultural and natural heritage (UIS, 2024 or latest available; 92 responding countries; not enough for a universal board unless a shared-year slice passes ten countries).
- Researchers per million people, women in research, cultural jobs, and international trade in cultural goods (UIS; validate coverage carefully).
- UNESCO heritage counts: **hold** until republication permission is clear. Heritage-expenditure data are a separate, more promising indicator.
- Book titles, libraries, museums, live performances, music recordings, and sports participation: ideas players would recognize, but this search did not establish a strong, current, comparable global country source for each. Keep them as research leads, not candidate rounds.

### More environment and animal-life clues

- Average temperature and rainfall over a fixed 30-year normal; label “1991–2020 average,” not simply “annual.”
- Tree-cover loss in a specific year or cumulative period; say tree-cover loss, not deforestation.
- Protected land and protected ocean (already in current bank; don’t place both nearby unless the distinction is teaching something).
- Threatened mammals or birds (IUCN; check changing assessments, taxonomic coverage, and reuse terms).
- Share of land that is forest, cropland, or pasture; area under organic farming; crop yields (only use where it adds a new angle rather than repeating agriculture production).
- CO₂ emissions per person, total emissions, or emissions per unit of economic output. Keep these as separate framings; date the year and identify CO₂ versus all greenhouse gases.
- Air pollution exposure (PM2.5); say average exposure per person, not emissions from local factories.
- Freshwater availability per person or water stress, with clear definitions and year.

UN environment and UNdata sources are useful entry points, but each series has its own country coverage. Don’t infer that an agency-wide “230+ countries” statistic applies to each indicator.

## Calendar and question-writing rules

1. **Date every fact.** Use a consistent secondary line such as `2023 · Adult tobacco use` or `1991–2020 average · Rainfall`. Where the year changes the meaning, put it next to the category in the yellow directive or the immediately following subheading.
2. **Re-use topics, not stale framing.** A metric may return in another year (for example, a single-season snapshot) when the player can compare or recognize the new period. Don’t reuse the same broad clue set on adjacent days.
3. **Choose revealing examples intentionally.** A metric-guess sample should show a recognizable high, a couple of middle values, and a lower value. The country set is a teaching device: it can include a country because its value is an especially good clue, not because it ranks first. Keep all values from the same reference year. Use genuine ranked language only for true rankings.
4. **Use the value distribution.** Some metrics cluster tightly; others have a long tail. Pick examples that are distinctive after one-decimal rounding and don’t create accidental ties that make ordering confusing. If the rounded set still overlaps, increase precision consistently or choose different countries.
5. **Design a week for memory.** A seven-day run should have varied subject families and visual rhythms. Use at most one energy-heavy or crop-heavy edition in the first few days; alternate familiar everyday topics with one harder “learn something new” day. Avoid repeated countries and repeated clue patterns when easy to do.
6. **Make the title carry its promise.** “How much electricity does each person use?” is more accessible than “per-capita electricity consumption.” “Share of people age 65+” is a clear measure; “population ageing” is vague. If gross totals are used, say “total” and add the unit. If a rate is used, name the denominator (per person, per 100,000 people, etc.).
7. **Keep samples and rankings distinct.** If showing a selected clue sample, say `Country examples` or `Sample countries`. Don’t use a `Top 10` header, rank numbers, or a top-list reveal. Actual ranking rounds and top-country boards remain genuinely rank ordered.

## New source references checked

- UN-Water, [2024 SDG 6 country table](https://www.unwater.org/sites/default/files/2024-08/SDG6_Summary_Brief_Mid-term-status-of-SDG6-global-indicators_2024_EN.pdf) and [2026 SDG 6 synthesis](https://www.unwater.org/sites/default/files/2026-10/un_sdg6_synthesisreport_on_water_and_sanitation2026_spreads_26Oct2026.pdf).
- World Bank, [urban/development indicator catalog](https://data.worldbank.org/indicator?tab=all).
- UN Statistics Division, [UNdata topic tables](https://data.un.org/Default.aspx), [2024 Statistical Yearbook tourism table](https://data.un.org/_Docs/SYB/PDFs/SYB67_176_202411_Tourist-Visitors%20Arrival%20and%20Expenditure.pdf), [energy database](https://unstats.un.org/unsd/energystats/data/), and [electricity profiles](https://unstats.un.org/unsd/energystats/pubs/eprofiles/).
- UNESCO Institute for Statistics, [2026 cultural-heritage expenditure update](https://www.uis.unesco.org/en/node/264).
- ILOSTAT, [labour indicators](https://ilostat.ilo.org/Data/) and [2026 employment trends tool](https://www.ilo.org/wesodata/).
- WHO, [health-workforce indicator notes](https://www.who.int/data/gho/data/indicators/indicator-details/GHO/dentists-%28per-10-000-population%29).
- World Bank, [Global Findex 2025 data download](https://www.worldbank.org/en/publication/globalfindex/download-data) and [survey report](https://www.worldbank.org/en/publication/globalfindex/report).
- ITU, [2025 ICT Development Index](https://www.itu.int/itu-d/reports/statistics/idi2025/) and [ICT price data](https://www.itu.int/en/ITU-D/Statistics/Pages/ICTprices/default.aspx).

### People, age, and movement

| Candidate | Plain-language game label | Source / coverage signal | Curation note |
|---|---|---|---|
| Median age | Median age | [UN World Population Prospects](https://population.un.org/wpp/) covers 237 countries and areas. | Strong candidate: a familiar concept with a consistent demographic source and country-wide estimates. Select an estimate year, not a projection year. |
| Average age at first birth | Age when women have their first child | WHO/UNICEF/UNFPA and national survey sources; verify a common reference year and coverage. | Interesting but not necessarily annual or equally recent. Define population and sex carefully. |
| Net migration | People moving into or out of a country | UN DESA World Population Prospects. | Use a rate per 1,000 people rather than raw net counts; explain that it is an estimate. |
| Share of people living in the biggest city | Share of urban population in the largest city | World Bank WDI / UN urbanization sources. | Similar to existing city indicators; use only if it gives a distinct, easy clue and a shared year. |
| Refugees and other people needing protection hosted | People under international protection hosted | [UNHCR Data Portal](https://refugeedata.unhcr.org/en/data-finder/) reports official displacement statistics for 197 countries, with data through June 2026. | High-interest, but serious and definition-sensitive. Choose the population category explicitly; don’t collapse refugees, asylum-seekers, and internally displaced people. |
| New asylum applications received | Asylum applications | UNHCR reports this series for 186 countries. | Use a fixed year and country of receipt; highly event-driven, so date every edition. |

### Health and everyday life

WHO’s [Global Health Observatory](https://www.who.int/data/gho/) and [OData API](https://www.who.int/data/gho/info/gho-odata-api) expose many country indicators. Candidate topics include:

- Childhood vaccination: DTP third-dose, measles second-dose, and HPV coverage. WHO/UNICEF estimates cover 195 member states; the 2025 release uses earlier estimates for countries that did not report. Use only a clearly named estimate and audit every percentage for values above 100.
- Tobacco use among adults: WHO’s 2025 trend report gives country estimates for 2023, based on 2,034 national surveys covering 97% of the world’s population. Estimates are modeled for comparability.
- Alcohol consumed per adult per year: litres of pure alcohol per person aged 15+. WHO says data exist for almost all countries, but source inputs differ and estimates include several types of records. Label it as WHO’s estimate, not a direct count of drinks.
- Road deaths per 100,000 people: broad WHO coverage, but the globally comparable reference year is 2021 and some countries’ values are modeled. This is accurate but may feel heavy for an everyday edition.
- Adolescent birth rate: births per 1,000 girls aged 15–19. WHO defines the measure and publishes country estimates; verify same-year coverage before selecting it.
- Adult obesity prevalence: WHO country estimates are available, with 2024 global estimates. Check the exact country-level series, age definition, and estimate year.
- Universal health-service coverage score: WHO’s 0–100 composite index for 2023. Broad global presentation, but less intuitive than a single service measure; explain what the score combines.
- Maternal deaths per 100,000 births; TB incidence; malaria incidence; unmet need for family planning; and children receiving basic health services. These are candidates for themed editions, subject to year/coverage and sensitivity review.

### Food people can relate to

[FAOSTAT](https://www.fao.org/faostat/) covers more than 245 countries and territories overall. The 2010–2023 Food Balance release has comparable supply-utilization data for 178 countries. It opens a useful door beyond crop tonnage:

- Daily food energy available per person (kcal/person/day).
- Protein available per person per day (grams).
- Fat available per person per day (grams).
- Food supply per person per year (kg), for selected familiar groups such as rice, wheat, meat, fruit, or fish.
- A country’s share of food supply coming from imports, if a stable, clearly defined FAO series is available.

Use “available” or “food supply,” not “what people eat”: supply accounts are not individual dietary-intake surveys. The 2023 endpoint is the latest broad release found in this search, so date it and check for a newer release before publication.

### Climate and nature

- Average annual temperature (1991–2020 normal) and average annual precipitation/rainfall (1991–2020 normal): [World Bank Climate Change Knowledge Portal](https://climateknowledgeportal.worldbank.org/). It provides observed CRU data on a 0.5° grid and national aggregation. This is a very understandable pair; use the same 30-year normal rather than a noisy single year.
- Tree-cover loss by year: [Global Forest Watch](https://www.globalforestwatch.org/). Country dashboards include 2001–2025 and an API is available. Call it “tree-cover loss,” not simply deforestation: the measure can include plantations and other disturbances, and methods change over time.
- Threatened species by country, optionally limited to mammals or birds: [IUCN Red List summary statistics](https://nrl.iucnredlist.org/resources/summary-statistics) include country tables and update with each Red List version. This can be a memorable board, but counts depend on which species have been assessed, how distributions are recorded, and data-use terms.
- Annual protected-area coverage and marine protection are already represented in the bank; use new nature indicators only when they add a clearly different clue.
- Municipal waste recycling and generation are tempting but not ready: [UNEP says reliable global waste data are limited](https://sdgs.unep.org/article/2a6-proportion-municipal-waste-msw-collected-and-managed-controlled-facilities-out-total), especially where reporting is not validated.

### Work and income

[ILOSTAT](https://ilostat.ilo.org/data/bulk/) supplies downloadable country tables; its modelled-estimate series combine national data with estimates to improve international coverage. Candidate questions:

- Average weekly hours actually worked per employed person.
- Share of young people not in work, education, or training (NEET).
- Share of jobs that are informal.
- Share of workers who are self-employed.
- Share of national income going to workers (labour income share).
- Gender gap in employment or earnings.
- Youth unemployment, distinct from the total unemployment rate already in the bank.

The modeled files flag reported versus imputed values. For survey-based series such as informal work and earnings, data years and country coverage vary; don’t mix “latest available” years as if they were a single global snapshot.

### Education, science, and culture

The [UNESCO Institute for Statistics Data Browser](https://databrowser.uis.unesco.org/) offers an API and bulk downloads. Its current browser spans education, science, culture, and technology, but individual series have very different coverage.

- Children of primary-school age out of school: UIS reports this indicator for 219 countries and territories over its historical database, but recent country-year observations are uneven. Check the common-year data before use.
- Upper-secondary completion rate, learning assessment results, and school internet access: promising and easy to understand, but their country/year completeness differs. Avoid assuming the global headline statistic means every country has a same-year value.
- International students as a share of tertiary enrollment: interesting and distinctive; check definitional consistency and the latest shared academic year.
- Researchers per million inhabitants and women researchers: good science/gender topics, but the November 2026 R&D update added or refreshed data for 43 countries, so first check the full underlying year’s coverage.
- National feature films produced: WIPO’s 2026 Global Innovation Index reports a 2024 dataset for 104 economies. It is an excellent culture candidate; verify the underlying Omdia/WIPO reuse terms and provide a clear definition of a feature film before using it.
- Cinema attendance per person and cultural employment: worth checking in UIS culture tables, but available series may be older or patchy.

### Connectivity, prices, and technology

- Monthly cost of a 5 GB mobile-data plan as a share of income: [ITU](https://www.itu.int/en/ITU-D/Statistics/Pages/ICTprices/default.aspx) has 2025 price data for about 200 economies; the current 5 GB basket definition began in 2025. Don’t compare it directly with the earlier 2 GB basket series.
- Cost of fixed broadband, in dollars or as a share of income: ITU price baskets, same 2025 caution.
- Population covered by 4G/5G networks, active mobile broadband subscriptions, and international bandwidth: ITU/DataHub has about 200 economies overall; validate per-indicator coverage. Some are too close to existing internet and phone metrics to add without a distinct angle.
- Trademarks, patents, and industrial designs filed by people or offices in a country: WIPO has current statistics, but filing counts are concentrated in a few economies and require careful distinction between applicants’ country of residence and filing-office country. They may be better as a niche day than routine filler.

### Optional serious editions

- Child labour, birth registration, child marriage, and girls’ first birth: [UNICEF Data](https://data.unicef.org/) has public, downloadable indicators. Most rely on national surveys and the latest survey year differs by country; use only if a substantial set shares one period. These are important topics, but I would reserve them for a deliberately framed edition rather than mix them casually into lighter daily games.
- Intentional homicide rate: [UNODC’s data portal](https://data.unodc.org/) defines the measure and combines criminal-justice and public-health sources. Reporting quality differs; homicide data can be underreported and is a serious subject.

## Topics to hold back

- Gini/poverty rankings: the World Bank Poverty and Inequality Platform has wide economy coverage, but the latest household survey year varies substantially by country. A “latest available” list can compare unlike years; only use a clearly shared survey year or a documented comparable estimate.
- UNESCO World Heritage property counts: engaging, but UNESCO’s World Heritage Centre says republication requires prior written authorization. Do not use until permission is clear.
- SIPRI military-spending data: broad and useful, but SIPRI says commercial use must be licensed. Do not publish until terms are cleared.
- Waste statistics: current global country reporting is not reliable enough for a clean worldwide ranking.

## First extraction batch to evaluate

1. Median age (UN DESA).
2. Food energy available per person (FAO).
3. Cost of 5 GB of mobile data (ITU).
4. Average annual temperature or rainfall normal (World Bank CCKP).
5. A WHO health indicator with one shared, valid country-year (start with vaccine coverage or tobacco prevalence).
6. Weekly hours worked or youth NEET (ILO).
7. Feature films produced per country (WIPO/Omdia), pending reuse terms.

For every extraction, record the source version/date, reference year, country count, units, country-name mapping, any imputation/model flag, and rights. Then play the five-question edition and review the country samples for clue value and difficulty before approving it.
