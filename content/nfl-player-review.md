> Updated MC selections: see [NFL MC balance review](nfl-mc-balance-review.md) for the current upcoming answer/player selection policy. Earlier tables below are retained as review history.

# Original NFL games: revised question bank

Local review only. Nothing pushed or deployed.

Revised 29 questions across 15 upcoming editions. Published days 1 and 2 are preserved byte-for-byte; all 20 new drafts (days 21–40) also remain unchanged. Release dates, scoring, and the five-round game structure are unchanged.

[Open all original games in local review](http://localhost:4173/nfl/review/#originals-group). The desk now shows the proposed mixed release order; revised editions are identified in the table below. Each changed edition has a new save revision, so previous local answers are not reused for changed questions.

## Changes

| Day | Theme | Revised rounds | Reason |
| --- | --- | --- | --- |
| 3 | Draft Night · 2017 | 2, 4 | Simpler rookie WR catches and a ranking of recognizable rookie RBs replace the long-catch threshold and deep rookie TE comparison. |
| 4 | Draft Night · 2018 | 1, 4 | Recognizable 2018 rookie receivers replace an obscure explosive-catch sample and defensive ranking. |
| 5 | Draft Night · 2022 | 4 | Rank Garrett Wilson, Chris Olave, George Pickens and Christian Watson by catches instead of recalling four rookie tight ends. |
| 6 | Super Bowl Champions | 1 | The opener now uses catches by Kupp, Higbee, Van Jefferson and Woods. The earlier champion-season Chiefs correction stays intact. |
| 7 | Special Teams | 2, 5 | Broadened to Special Teams. Punt-return yards replaces the field-goal distance bucket; the final kicking board grows from seven to ten, adding Tucker, Koo and Dicker as additional valid guesses. |
| 8 | Draft Night · 2023 | 3 | Familiar rookie RB rushing totals replace an obscure rookie sack leaderboard. |
| 10 | Draft Night · 2020 | 3 | Recognizable rookie WR catches replace the rookie sack question. |
| 12 | Brady’s Super Bowls | 2 | A Patriots catches question replaces the unrelated comparison of sacks suffered by other quarterbacks. All rounds now connect to Brady championship teams or opponents. |
| 14 | Run the Ball | 1, 2 | LeSean McCoy replaces an obscure backup in the carries sample. First downs on runs replaces another 20-yard-run threshold question, with familiar backs and a clear receiving-versus-rushing role contrast. |
| 15 | Draft Night · 2026 | 1, 2, 3, 4 | Targets, rushing yards, receiving yards and carries replace tiny touchdown counts, solo tackles and a deep rookie TE ranking. The seven draft picks stay unchanged. All performance questions remain explicitly frozen through Week 11. |
| 16 | Draft Night · 2024 | 3 | Prominent rookie receiver yardage replaces solo-tackle recall. |
| 17 | Hall of Famers | 1, 2, 3, 4 | The first four rounds now filter by a verified Hall of Fame eligibility list. No Stokley, Mack, unrelated punt returners or non-inductee WR ranking. The existing official 2024 class board stays unchanged. |
| 18 | ’90s Football | 3, 4 | Official NFL totals repair Faulk rushing yards (1,381) and Warner passing TDs (41). The ranking adds Peyton Manning in place of Jeff George. Raw incomplete snapshots remain untouched and flagged against general reuse. |
| 19 | Draft Night · 2019 | 2, 3, 4 | Murray and Jones replace obscure backup QBs in the interception sample. A recognizable rookie receiver comparison replaces solo tackles, and the ranking uses Jacobs, Montgomery, Sanders and Singletary. |
| 20 | Packers | 1, 2 | Recognizable 2024 Packers catches and yards after the catch replace tiny 2026 scoring totals and the mixed-position fringe-player carries sample. The career-passing board keeps its stated Week 11 2026 cutoff. |

## Sources and safeguards

- Hall of Famers uses a player-ID eligibility list checked against the official Hall of Fame classes through 2026. All first-four-round entries and the fewest-stat outsider are in that list; the 2024 class board remains the official seven inductees.
- The 1999 raw file is still incomplete (247 of 248 games). The affected displayed questions now cite official NFL tables, with explicit correction records and separate regression fixtures for every displayed rushing/ranking value. This repairs these questions; it does not turn the raw snapshot into a complete historical season.
- Unchanged 1999 MC samples use teams unaffected by the missing Rams/Ravens game. Keep the incomplete-source warning for future reuse.
- Other replacements are rebuilt from frozen nflverse season/weekly files, using player IDs for rookie eligibility and team mappings. Both the original and expansion builders use the same question generator and derived-stat calculations.
- Every MC answer and distractor is recomputed for the displayed players. A unique numeric answer does not guarantee an intuitive question; the revisions prioritize familiar names, straightforward stats, and useful role contrasts.
- The builder prepares all files before writing them and refuses to change the recorded hashes of published days 1–2.

Sources: [Hall of Fame classes](https://www.profootballhof.com/hall-of-famers/years), [official 1999 rushing totals](https://www.nfl.com/stats/player-stats/category/rushing/1999/reg/all/rushingyards/desc), [official 1999 passing totals](https://www.nfl.com/stats/player-stats/category/passing/1999/reg/all/passingtouchdowns/desc), [nflverse player snapshots](https://github.com/nflverse/nflverse-data/releases/tag/stats_player).

## Current original schedule

| Day | Theme | Status |
| --- | --- | --- |
| 1 | Draft Night · 2025 | Published; preserved |
| 2 | Draft Night · 2016 | Published; preserved |
| 3 | Draft Night · 2017 | Revised locally |
| 4 | Draft Night · 2018 | Revised locally |
| 5 | Draft Night · 2022 | Revised locally |
| 6 | Super Bowl Champions | Revised locally |
| 7 | Special Teams | Revised locally |
| 8 | Draft Night · 2023 | Revised locally |
| 9 | Throwback to 2018 | Retained after review |
| 10 | Draft Night · 2020 | Revised locally |
| 11 | Draft Night · 2021 | Retained after review |
| 12 | Brady’s Super Bowls | Revised locally |
| 13 | 2026 Season Watch | Retained after review |
| 14 | Run the Ball | Revised locally |
| 15 | Draft Night · 2026 | Revised locally |
| 16 | Draft Night · 2024 | Revised locally |
| 17 | Hall of Famers | Revised locally |
| 18 | ’90s Football | Revised locally |
| 19 | Draft Night · 2019 | Revised locally |
| 20 | Packers | Revised locally |

## Play and inspect each edition

### 1 · Draft Night · 2025

[Play locally](http://localhost:4173/nfl/?review=1&day=1)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Passing interceptions · 2025 | Shedeur Sanders 10; Cam Ward 7; Brady Cook 7; Jaxson Dart 5 |
| 2 | Receiving touchdowns · 2025 | Isaac TeSlaa 6; Tez Johnson 5; Chimere Dike 4; Luther Burden III 2 |
| 3 | Rushing yards · 2025 | Ashton Jeanty 975; TreVeyon Henderson 911; Quinshon Judkins 827; Jacory Croskey-Merritt 805; Kyle Monangai 783; lowest: RJ Harvey 540 |
| 4 | Sacks · 2025 | James Pearce Jr. 10.5; Jalon Walker 5.5; Darius Alexander 3.5; Demetrius Knight Jr. 3 |
| 5 | First seven picks in the 2025 draft · 2025 | Cam Ward 1; Travis Hunter 2; Abdul Carter 3; Will Campbell 4; Mason Graham 5; Ashton Jeanty 6; Armand Membou 7 |

MC options:

- R1: Passing interceptions / Games with a touchdown pass / Passing touchdowns / Runs of 10+ yards
- R2: Receiving touchdowns / Games with 3+ catches / Games with 50+ receiving yards / Catches of 20+ yards

### 2 · Draft Night · 2016

[Play locally](http://localhost:4173/nfl/?review=1&day=2)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Runs of 20+ yards · 2016 | DeAndre Washington 7; Jalen Richard 5; Derrick Henry 1; Kenneth Dixon 1 |
| 2 | Receiving touchdowns · 2016 | Michael Thomas 9; Tyreek Hill 6; Malcolm Mitchell 4; Will Fuller 2 |
| 3 | Solo tackles · 2016 | Deion Jones 70; Vernon Hargreaves III 66; Keanu Neal 65; Daryl Worley 59; Vonn Bell 55; lowest: Jalen Mills 49 |
| 4 | Passing yards · 2016 | Carson Wentz 3,782; Dak Prescott 3,667; Paxton Lynch 497; Jacoby Brissett 400 |
| 5 | First seven picks in the 2016 draft · 2016 | Jared Goff 1; Carson Wentz 2; Joey Bosa 3; Ezekiel Elliott 4; Jalen Ramsey 5; Ronnie Stanley 6; DeForest Buckner 7 |

MC options:

- R1: Runs of 20+ yards / Games with 50+ rushing yards / Rushing touchdowns / Games with 10+ carries
- R2: Receiving touchdowns / Games played / Catches of 20+ yards / Kickoff returns

### 3 · Draft Night · 2017

[Play locally](http://localhost:4173/nfl/?review=1&day=3)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Rushing touchdowns · 2017 | Aaron Jones 4; Marlon Mack 3; Christian McCaffrey 2; Samaje Perine 1 |
| 2 | Receptions · 2017 | Cooper Kupp 62; JuJu Smith-Schuster 58; Trent Taylor 43; Kenny Golladay 28 |
| 3 | Interceptions · 2017 | Marshon Lattimore 5; Marcus Williams 4; Tre'Davious White 4; Justin Evans 3; Malik Hooker 3; lowest: Eddie Jackson 2 |
| 4 | Rushing yards · 2017 | Kareem Hunt 1,327; Leonard Fournette 1,040; Alvin Kamara 728; Christian McCaffrey 435 |
| 5 | First seven picks in the 2017 draft · 2017 | Myles Garrett 1; Mitchell Trubisky 2; Solomon Thomas 3; Leonard Fournette 4; Corey Davis 5; Jamal Adams 6; Mike Williams 7 |

MC options:

- R1: Rushing touchdowns / Games with 10+ carries / Receiving touchdowns / Games with 50+ rushing yards
- R2: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)

### 4 · Draft Night · 2018

[Play locally](http://localhost:4173/nfl/?review=1&day=4)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receptions · 2018 | Calvin Ridley 64; DJ Moore 55; Christian Kirk 43; Courtland Sutton 42 |
| 2 | Passing touchdowns · 2018 | Sam Darnold 17; Josh Rosen 11; Josh Allen 10; Lamar Jackson 6 |
| 3 | Rushing yards · 2018 | Saquon Barkley 1,307; Phillip Lindsay 1,037; Nick Chubb 996; Sony Michel 931; Gus Edwards 718; lowest: Josh Adams 511 |
| 4 | Receiving yards · 2018 | Calvin Ridley 821; DJ Moore 788; Courtland Sutton 704; Christian Kirk 590 |
| 5 | First seven picks in the 2018 draft · 2018 | Baker Mayfield 1; Saquon Barkley 2; Sam Darnold 3; Denzel Ward 4; Bradley Chubb 5; Quenton Nelson 6; Josh Allen 7 |

MC options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Passing touchdowns / Completions of 40+ yards / Times sacked / Runs of 10+ yards

### 5 · Draft Night · 2022

[Play locally](http://localhost:4173/nfl/?review=1&day=5)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Passing interceptions · 2022 | Kenny Pickett 9; Brock Purdy 4; Malik Willis 3; Sam Howell 1 |
| 2 | Receiving touchdowns · 2022 | Christian Watson 7; Chris Olave 4; George Pickens 4; Rashid Shaheed 2 |
| 3 | Rushing yards · 2022 | Kenneth Walker III 1,050; Tyler Allgeier 1,035; Dameon Pierce 939; Isiah Pacheco 830; Brian Robinson 797; lowest: Breece Hall 463 |
| 4 | Receptions · 2022 | Garrett Wilson 83; Chris Olave 72; George Pickens 52; Christian Watson 41 |
| 5 | First seven picks in the 2022 draft · 2022 | Travon Walker 1; Aidan Hutchinson 2; Derek Stingley Jr. 3; Sauce Gardner 4; Kayvon Thibodeaux 5; Ikem Ekwonu 6; Evan Neal 7 |

MC options:

- R1: Passing interceptions / Completions of 40+ yards / Passing touchdowns / Runs of 10+ yards
- R2: Receiving touchdowns / Games with 50+ receiving yards / Catches of 40+ yards / Kickoff returns

### 6 · Super Bowl Champions

[Play locally](http://localhost:4173/nfl/?review=1&day=6)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receptions · 2021 | Cooper Kupp 145; Tyler Higbee 61; Van Jefferson 50; Robert Woods 45 |
| 2 | Catches of 20+ yards · 2020 | Rob Gronkowski 10; Scott Miller 7; Antonio Brown 6; Leonard Fournette 1 |
| 3 | Receiving yards · 2019 | Travis Kelce 1,229; Tyreek Hill 860; Sammy Watkins 673; Mecole Hardman 538; Demarcus Robinson 449; lowest: Byron Pringle 170 |
| 4 | Receiving yards · 2016 | Julian Edelman 1,106; Martellus Bennett 701; Rob Gronkowski 540; Malcolm Mitchell 401 |
| 5 | Super Bowl champions, 2014–2021 · 2021 | Patriots 1; Broncos 2; Eagles 3; Chiefs 4; Buccaneers 5; Rams 6 |

MC options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Catches of 20+ yards / Receiving touchdowns / Games with 3+ catches / Games played

### 7 · Special Teams

[Play locally](http://localhost:4173/nfl/?review=1&day=7)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Extra points made · 2023 | Daniel Carlson 32; Dustin Hopkins 24; Matt Prater 22; Greg Zuerlein 15 |
| 2 | Punt return yards · 2018 | Tarik Cohen 411; Desmond King 318; Tyreek Hill 213; Julian Edelman 154 |
| 3 | Field goals made · 2024 | Chris Boswell 41; Brandon Aubrey 40; Cameron Dicker 39; Jason Sanders 37; Ka'imi Fairbairn 36; lowest: Wil Lutz 31 |
| 4 | Extra points made · 2024 | Jake Bates 64; Justin Tucker 60; Jake Elliott 47; Wil Lutz 46 |
| 5 | 2023 regular season field goals made leaders · 2023 | Brandon Aubrey 36; Cairo Santos 35; Greg Zuerlein 35; Jason Myers 35; Dustin Hopkins 33; Harrison Butker 33; Matt Gay 33; Justin Tucker 32; Younghoe Koo 32; Cameron Dicker 31 |

MC options:

- R1: Extra points made / Field goals made / Field goals made from 40–49 yards / Field goals attempted
- R2: Punt return yards / Kickoff return yards / Receiving yards / Rushing yards

### 8 · Draft Night · 2023

[Play locally](http://localhost:4173/nfl/?review=1&day=8)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Runs of 20+ yards · 2023 | Jahmyr Gibbs 10; Keaton Mitchell 7; Tyjae Spears 3; Emari Demercado 1 |
| 2 | Receiving touchdowns · 2023 | Jordan Addison 10; Puka Nacua 6; Ronnie Bell 3; Marvin Mims Jr. 1 |
| 3 | Rushing yards · 2023 | Bijan Robinson 976; Jahmyr Gibbs 945; De'Von Achane 800; Zach Charbonnet 462; Tyjae Spears 453; lowest: Roschon Johnson 352 |
| 4 | Passing yards · 2023 | C.J. Stroud 4,108; Bryce Young 2,877; Tommy DeVito 1,101; Tyson Bagent 859 |
| 5 | First seven picks in the 2023 draft · 2023 | Bryce Young 1; C.J. Stroud 2; Will Anderson Jr. 3; Anthony Richardson 4; Devon Witherspoon 5; Paris Johnson Jr. 6; Tyree Wilson 7 |

MC options:

- R1: Runs of 20+ yards / Games with 50+ rushing yards / Games with 10+ carries / Games with 3+ catches
- R2: Receiving touchdowns / Games with 50+ receiving yards / Catches of 40+ yards / Kickoff returns

### 9 · Throwback to 2018

[Play locally](http://localhost:4173/nfl/?review=1&day=9)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Passing touchdowns · 2018 | Andy Dalton 21; Ryan Fitzpatrick 17; Marcus Mariota 11; Alex Smith 10 |
| 2 | Receiving touchdowns · 2018 | Tyler Lockett 10; Calvin Ridley 10; Julio Jones 8; Odell Beckham Jr. 6 |
| 3 | Rushing yards · 2018 | Ezekiel Elliott 1,434; Saquon Barkley 1,307; Todd Gurley 1,251; Joe Mixon 1,168; Chris Carson 1,151; lowest: Adrian Peterson 1,042 |
| 4 | Receiving yards · 2018 | George Kittle 1,377; Travis Kelce 1,336; Eric Ebron 750; Rob Gronkowski 682 |
| 5 | 2018 regular season passing yards leaders · 2018 | Ben Roethlisberger 5,129; Patrick Mahomes 5,097; Matt Ryan 4,924; Jared Goff 4,688; Andrew Luck 4,593; Aaron Rodgers 4,442; Tom Brady 4,355 |

MC options:

- R1: Passing touchdowns / Completions of 40+ yards / Runs of 10+ yards / Times sacked
- R2: Receiving touchdowns / Games with 3+ catches / Catches of 20+ yards / Games with 50+ receiving yards

### 10 · Draft Night · 2020

[Play locally](http://localhost:4173/nfl/?review=1&day=10)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Runs of 20+ yards · 2020 | Cam Akers 4; Clyde Edwards-Helaire 3; AJ Dillon 2; D'Andre Swift 1 |
| 2 | Receiving touchdowns · 2020 | Laviska Shenault Jr. 5; CeeDee Lamb 5; Jerry Jeudy 3; Donovan Peoples-Jones 2 |
| 3 | Receptions · 2020 | Justin Jefferson 88; CeeDee Lamb 74; Tee Higgins 67; Chase Claypool 62; Darnell Mooney 61; lowest: Jerry Jeudy 52 |
| 4 | Passing yards · 2020 | Justin Herbert 4,336; Joe Burrow 2,688; Jake Luton 624; Ben DiNucci 219 |
| 5 | First seven picks in the 2020 draft · 2020 | Joe Burrow 1; Chase Young 2; Jeff Okudah 3; Andrew Thomas 4; Tua Tagovailoa 5; Justin Herbert 6; Derrick Brown 7 |

MC options:

- R1: Runs of 20+ yards / Games with 50+ rushing yards / Games with 3+ catches / Rushing touchdowns
- R2: Receiving touchdowns / Games with 50+ receiving yards / Catches of 40+ yards / Kickoff returns

### 11 · Draft Night · 2021

[Play locally](http://localhost:4173/nfl/?review=1&day=11)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receiving touchdowns · 2021 | Pat Freiermuth 7; DeVonta Smith 5; Brevin Jordan 3; Rondale Moore 1 |
| 2 | Passing touchdowns · 2021 | Davis Mills 16; Trevor Lawrence 12; Zach Wilson 9; Justin Fields 7 |
| 3 | Rushing yards · 2021 | Najee Harris 1,200; Elijah Mitchell 963; Javonte Williams 903; Michael Carter 639; Chuba Hubbard 612; lowest: Justin Fields 420 |
| 4 | Receptions · 2021 | Jaylen Waddle 104; Amon-Ra St. Brown 90; Kyle Pitts 68; DeVonta Smith 64 |
| 5 | First seven picks in the 2021 draft · 2021 | Trevor Lawrence 1; Zach Wilson 2; Trey Lance 3; Kyle Pitts 4; Ja'Marr Chase 5; Jaylen Waddle 6; Penei Sewell 7 |

MC options:

- R1: Receiving touchdowns / Catches of 20+ yards / Kickoff returns / Games with 50+ receiving yards
- R2: Passing touchdowns / Times sacked / Passing interceptions / Runs of 10+ yards

### 12 · Brady’s Super Bowls

[Play locally](http://localhost:4173/nfl/?review=1&day=12)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receiving touchdowns · 2016 | Martellus Bennett 7; James White 5; Chris Hogan 4; Julian Edelman 3 |
| 2 | Receptions · 2016 | Julian Edelman 98; James White 60; Chris Hogan 38; Malcolm Mitchell 32 |
| 3 | Receptions · 2020 | Mike Evans 70; Chris Godwin Jr. 65; Antonio Brown 45; Rob Gronkowski 45; Leonard Fournette 36; lowest: Ronald Jones 28 |
| 4 | Receiving yards · 2020 | Mike Evans 1,006; Chris Godwin Jr. 840; Antonio Brown 483; Cameron Brate 282 |
| 5 | Tom Brady’s Super Bowl wins · 2020 | Rams 1; Panthers 2; Eagles 3; Seahawks 4; Falcons 5; Chiefs 6 |

MC options:

- R1: Receiving touchdowns / Kickoff returns / Catches of 20+ yards / Games with 50+ receiving yards
- R2: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)

### 13 · 2026 Season Watch

[Play locally](http://localhost:4173/nfl/?review=1&day=13)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Passing interceptions · 2026 | Daniel Jones 13; Drake Maye 11; Josh Allen 9; Jordan Love 7 |
| 2 | Rushing touchdowns · 2026 | Jonah Coleman 6; Aaron Jones 4; Saquon Barkley 4; Jaylen Warren 2 |
| 3 | Interceptions · 2026 | Xavier McKinney 6; Amani Hooker 5; Alex Anzalone 4; Byron Murphy 4; Jevon Holland 4; lowest: Evan Williams 3 |
| 4 | Receiving yards · 2026 | Trey McBride 689; Brock Bowers 676; Travis Kelce 586; Harold Fannin Jr. 544 |
| 5 | 2026 regular season through week 11 receptions leaders · 2026 | CeeDee Lamb 88; Trey McBride 87; Jaxon Smith-Njigba 79; Amon-Ra St. Brown 70; Puka Nacua 70; Ja'Marr Chase 69; Chris Olave 68 |

MC options:

- R1: Passing interceptions / Runs of 10+ yards / Passing touchdowns / Completions of 40+ yards
- R2: Rushing touchdowns / Games with 3+ catches / Games with 50+ rushing yards / Runs of 20+ yards

### 14 · Run the Ball

[Play locally](http://localhost:4173/nfl/?review=1&day=14)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Carries · 2020 | AJ Dillon 46; James White 35; Tevin Coleman 28; LeSean McCoy 10 |
| 2 | First downs on runs · 2020 | Derrick Henry 98; Dalvin Cook 91; Alvin Kamara 58; James White 6 |
| 3 | Rushing touchdowns · 2024 | Jalen Hurts 14; Josh Allen 12; Anthony Richardson 6; Bryce Young 6; Jayden Daniels 6; lowest: Kyler Murray 5 |
| 4 | Rushing yards · 2024 | Lamar Jackson 915; Jayden Daniels 891; Josh Allen 531; Anthony Richardson 499 |
| 5 | 2020 regular season rushing yards leaders · 2020 | Derrick Henry 2,027; Dalvin Cook 1,557; Jonathan Taylor 1,169; Aaron Jones 1,104; David Montgomery 1,070; James Robinson 1,070; Nick Chubb 1,067 |

MC options:

- R1: Carries / Receptions / First downs on runs / Receiving yards per game (rounded)
- R2: First downs on runs / Carries / Receptions / Receiving targets

### 15 · Draft Night · 2026

[Play locally](http://localhost:4173/nfl/?review=1&day=15)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receiving targets · 2026 | KC Concepcion 63; Denzel Boston 62; Carnell Tate 56; Germie Bernard 55 |
| 2 | Rushing yards · 2026 | Mike Washington Jr. 340; Jonah Coleman 302; Jeremiyah Love 268; Jadarian Price 208 |
| 3 | Receiving yards · 2026 | Denzel Boston 523; Carnell Tate 471; KC Concepcion 458; Antonio Williams 448; Caleb Douglas 397; lowest: Makai Lemon 315 |
| 4 | Carries · 2026 | Mike Washington Jr. 88; Jeremiyah Love 76; Jonah Coleman 71; Jadarian Price 56 |
| 5 | First seven picks in the 2026 draft · 2026 | Fernando Mendoza 1; David Bailey 2; Jeremiyah Love 3; Carnell Tate 4; Arvell Reese 5; Mansoor Delane 6; Sonny Styles 7 |

MC options:

- R1: Receiving targets / Receptions / Catches for a first down / Receiving yards per game (rounded)
- R2: Rushing yards / Receiving yards / Yards after the catch / Yards from scrimmage

### 16 · Draft Night · 2024

[Play locally](http://localhost:4173/nfl/?review=1&day=16)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Catches of 20+ yards · 2024 | Keon Coleman 12; Jalen McMillan 8; Rome Odunze 8; Xavier Worthy 4 |
| 2 | Rushing touchdowns · 2024 | Tyrone Tracy Jr. 5; Ray Davis 3; Braelon Allen 2; Trey Benson 1 |
| 3 | Receiving yards · 2024 | Brian Thomas Jr. 1,282; Malik Nabers 1,204; Ladd McConkey 1,149; Marvin Harrison Jr. 885; Rome Odunze 734; lowest: Xavier Legette 497 |
| 4 | Passing yards · 2024 | Bo Nix 3,775; Jayden Daniels 3,568; Spencer Rattler 1,317; Michael Penix Jr. 775 |
| 5 | First seven picks in the 2024 draft · 2024 | Caleb Williams 1; Jayden Daniels 2; Drake Maye 3; Marvin Harrison Jr. 4; Joe Alt 5; Malik Nabers 6; JC Latham 7 |

MC options:

- R1: Catches of 20+ yards / Games played / Receiving touchdowns / Games with 3+ catches
- R2: Rushing touchdowns / Games with 3+ catches / Games with 50+ rushing yards / Receiving touchdowns

### 17 · Hall of Famers

[Play locally](http://localhost:4173/nfl/?review=1&day=17)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receiving touchdowns · 2004 | Marvin Harrison 15; Terrell Owens 14; Randy Moss 13; Isaac Bruce 6 |
| 2 | Interceptions · 2004 | Ed Reed 9; Troy Polamalu 5; Brian Dawkins 4; Charles Woodson 1 |
| 3 | Receiving yards · 2004 | Isaac Bruce 1,292; Terrell Owens 1,200; Andre Johnson 1,142; Marvin Harrison 1,113; Larry Fitzgerald 780; lowest: Tim Brown 200 |
| 4 | Sacks · 2004 | Dwight Freeney 16; Julius Peppers 11; Jason Taylor 9.5; Michael Strahan 4 |
| 5 | Pro Football Hall of Fame class of 2024 · 2024 | Dwight Freeney 1; Randy Gradishar 2; Devin Hester 3; Andre Johnson 4; Steve McMichael 5; Julius Peppers 6; Patrick Willis 7 |

MC options:

- R1: Receiving touchdowns / Games played / Catches of 20+ yards / Games with 50+ receiving yards
- R2: Interceptions / Passes defended / Sacks / Forced fumbles

### 18 · ’90s Football

[Play locally](http://localhost:4173/nfl/?review=1&day=18)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Passing touchdowns · 1999 | Doug Flutie 19; Troy Aikman 17; Steve McNair 12; Jake Plummer 9 |
| 2 | Receptions · 1999 | Wayne Chrebet 48; Terrence Wilkins 42; David Boston 40; Tim Dwight 32 |
| 3 | Rushing yards · 1999 | Edgerrin James 1,553; Curtis Martin 1,464; Stephen Davis 1,405; Emmitt Smith 1,397; Marshall Faulk 1,381; lowest: Charlie Garner 1,229 |
| 4 | Passing touchdowns · 1999 | Kurt Warner 41; Steve Beuerlein 36; Peyton Manning 26; Brett Favre 22 |
| 5 | Super Bowl MVPs of the 1991–1997 seasons · 1997 | Mark Rypien 1; Troy Aikman 2; Emmitt Smith 3; Steve Young 4; Larry Brown 5; Desmond Howard 6; Terrell Davis 7 |

MC options:

- R1: Passing touchdowns / Times sacked / Runs of 10+ yards / Passing interceptions
- R2: Receptions / Catches of 20+ yards / Catches for a first down / Receiving yards per game (rounded)

### 19 · Draft Night · 2019

[Play locally](http://localhost:4173/nfl/?review=1&day=19)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receiving touchdowns · 2019 | A.J. Brown 8; Marquise Brown 7; Mecole Hardman 6; Deebo Samuel Sr. 3 |
| 2 | Passing interceptions · 2019 | Kyler Murray 12; Daniel Jones 12; Gardner Minshew 6; Drew Lock 3 |
| 3 | Receiving yards · 2019 | A.J. Brown 1,051; Terry McLaurin 919; DK Metcalf 900; Deebo Samuel Sr. 802; Darius Slayton 740; lowest: Marquise Brown 584 |
| 4 | Rushing yards · 2019 | Josh Jacobs 1,150; David Montgomery 889; Miles Sanders 818; Devin Singletary 775 |
| 5 | First seven picks in the 2019 draft · 2019 | Kyler Murray 1; Nick Bosa 2; Quinnen Williams 3; Clelin Ferrell 4; Devin White 5; Daniel Jones 6; Josh Hines-Allen 7 |

MC options:

- R1: Receiving touchdowns / Games with 50+ receiving yards / Catches of 20+ yards / Games with 3+ catches
- R2: Passing interceptions / Passing touchdowns / Times sacked / Runs of 10+ yards

### 20 · Packers

[Play locally](http://localhost:4173/nfl/?review=1&day=20)

| Round | Stat and year | Players and values |
| --- | --- | --- |
| 1 | Receptions · 2024 | Jayden Reed 55; Tucker Kraft 50; Romeo Doubs 46; Josh Jacobs 36 |
| 2 | Yards after the catch · 2024 | Tucker Kraft 456; Josh Jacobs 403; Jayden Reed 380; Christian Watson 149 |
| 3 | Receiving yards · 2024 | Jayden Reed 857; Tucker Kraft 707; Christian Watson 620; Romeo Doubs 601; Dontayvion Wicks 415; lowest: Bo Melton 91 |
| 4 | Rushing yards · 2024 | Josh Jacobs 1,329; Emanuel Wilson 502; Malik Willis 138; Jordan Love 83 |
| 5 | Packers career passing yards · 2026 | Brett Favre 61,655; Aaron Rodgers 59,055; Bart Starr 24,718; Lynn Dickey 21,369; Jordan Love 14,373; Tobin Rote 11,535; Don Majkowski 10,870 |

MC options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Yards after the catch / Receiving yards / Rushing yards / Yards from scrimmage

## Verification and remaining playtest questions

Final results: 34 unit tests passed; 49 browser checks passed, including full five-round phone-width playthroughs of all forty NFL editions, shared Country/NFL flows, give-up/share checks at small-phone and desktop widths, and the expanded review desk. Source checks cover all 200 questions across both batches, including 80 correct MC vectors and 240 distractor vectors. Independent regression fixtures check the Hall eligibility and official 1999 repairs.

Browser playthroughs use the answer keys and Chrome phone/desktop viewports. They verify interaction, scoring, layout overflow, saved progress, complete boards, and sharing; they do not estimate human accuracy or replace native iOS keyboard testing.

Human feedback is still useful for the specialist Special Teams/defense days and fine-grained receiving-count distractors. The dated 2026 Week 11 snapshots are retained explicitly; refreshing them and redistributing draft-heavy dates remain separate editorial work. No release-date changes were made in this pass.
