> Updated MC selections: see [NFL MC balance review](nfl-mc-balance-review.md) for the current upcoming answer/player selection policy. Earlier tables below are retained as review history.

# 20 new NFL daily games

Review drafts · NFL-021 through NFL-040 · 100 new rounds · Not deployed or approved for public release.

## Play locally

[Open the NFL draft review desk](http://localhost:4173/nfl/review/). It lists all 20 themes and opens each game in the existing NFL interface. The selector is localhost-only. New drafts use a separate review calendar and player list; the public calendar, original editions, and live player suggestions remain unchanged.

## What changed

- Added nine team spotlights and eleven broader football themes. No additional Draft Night editions.
- Kept the shared game engine, five rounds and 15-point scoring. Added configurable ranking samples and safe top 7–10 board cutoffs to the existing data builder, rather than a second game implementation.
- Handpicked all 40 MC clue sets. The new batch has only two receiving-touchdown MC answers, compared with twelve in the original twenty games. No one correct-stat label occurs more than six times.
- Team spotlight final boards use clearly labeled 2016–2025 franchise receiving totals, giving players familiar names from several seasons. Rams 2017 stays within its named season.
- Most boards contain seven answers; the defensive interceptions and return-specialist boards contain ten, and the touchdown board contains eight. Cutoffs include every player tied at the final value. Five guesses still earn up to five points.
- Selected recognizable ranking lineups instead of automatically including low-production bench players. All four values in each ranking are distinct.

## Source checks and limits

All 100 new rounds are built from frozen nflverse player and weekly files. The source archive stores each full eligible leaderboard with player IDs, exact values, metric, scope, period, citation and input-file hashes. Derived stats are explicit: yards from scrimmage is rushing plus receiving yards; total touchdowns is rushing plus receiving TDs, excluding passes thrown.

Coverage checks require all 32 teams and the full expected number of regular-season games: 256 in 2004/2016–2020, 272 from 2021 onward except the legitimate 271-game 2022 season. All comparisons in the new batch use completed seasons, not an aging 2026 partial-season snapshot.

The 1999 file failed this check (247 of 248 games, with the Rams and Ravens each short one). It is excluded from the new batch. A planned 1999 Rams draft was replaced with Rams 2017; no unavailable pre-2006 target/YAC fields are used. The affected earlier 90s questions are now repaired locally using cited official NFL records; the raw incomplete snapshot remains excluded from this new batch.

External spot-checks also found three small differences between the 2004 play-by-play snapshot and official NFL season totals. Documented corrections supply Trent Green 4,591 passing yards, Brett Favre 4,088 passing yards, and Javon Walker 1,382 receiving yards. The affected questions include official source links. Raw snapshots remain intact; corrections are versioned separately.

Sources: [nflverse player data](https://github.com/nflverse/nflverse-data/releases/tag/stats_player), [official Trent Green totals](https://www.nfl.com/players/trent-green/stats/career), [official Brett Favre totals](https://www.nfl.com/players/brett-favre/stats/career), [official Javon Walker totals](https://www.nfl.com/players/javon-walker/stats/career). Source replay and weekly-sum agreement do not independently verify every historical NFL record; the automated playthroughs use the answer keys and do not measure human difficulty.

## Themes

| Day | Theme | Final board |
| --- | --- | --- |
| 21 | Dual-Threat QBs | Top 7 QBs · Rushing yards · 2022 regular season |
| 22 | Eagles | Top 7 Philadelphia Eagles · Receiving yards · 2016–2025 regular seasons |
| 23 | Tight End Takeover | Top 7 TEs · Receiving yards · 2023 regular season |
| 24 | Rams · 2017 | Top 7 Los Angeles Rams · Yards from scrimmage · 2017 regular season |
| 25 | Backfield Receivers | Top 7 RBs · Receptions · 2019 regular season |
| 26 | Lions | Top 7 Detroit Lions · Receiving yards · 2016–2025 regular seasons |
| 27 | Defensive Playmakers | Top 10 players · Interceptions · 2022 regular season |
| 28 | Cowboys | Top 7 Dallas Cowboys · Receiving yards · 2016–2025 regular seasons |
| 29 | Catching Everything | Top 7 WRs · Receptions · 2017 regular season |
| 30 | Ravens | Top 7 Baltimore Ravens · Receiving yards · 2016–2025 regular seasons |
| 31 | Return Specialists | Top 10 players · Kickoff return yards · 2019 regular season |
| 32 | Chargers | Top 7 Los Angeles Chargers · Receiving yards · 2016–2025 regular seasons |
| 33 | The 2004 Passing Boom | Top 7 players · Receiving yards · 2004 regular season |
| 34 | Dolphins | Top 7 Miami Dolphins · Receiving yards · 2016–2025 regular seasons |
| 35 | Touchdown Machines | Top 8 players · Total touchdowns · 2024 regular season |
| 36 | 49ers | Top 7 San Francisco 49ers · Receiving yards · 2016–2025 regular seasons |
| 37 | Pass Rush | Top 7 players · Sacks · 2024 regular season |
| 38 | Bills | Top 7 Buffalo Bills · Receiving yards · 2016–2025 regular seasons |
| 39 | Open-Field Playmakers | Top 7 players · Yards after the catch · 2023 regular season |
| 40 | Workhorses | Top 7 players · Yards from scrimmage · 2024 regular season |

## Round-by-round review

### 21 · Dual-Threat QBs

Contrast mobile quarterbacks with pocket passers; use recognizable QBs rather than tiny-count rookie samples.

[Play this draft](http://localhost:4173/nfl/?review=1&day=21)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Rushing yards · 2023 | Patrick Mahomes 389; Dak Prescott 242; Baker Mayfield 163; Brock Purdy 144 |
| 2 | Rushing touchdowns · 2023 | Josh Allen 15; Jalen Hurts 15; Lamar Jackson 5; Dak Prescott 2 |
| 3 | Passing yards · 2022 | Patrick Mahomes 5,250; Justin Herbert 4,739; Tom Brady 4,694; Kirk Cousins 4,547; Joe Burrow 4,475; lowest contender: Geno Smith 4,282 |
| 4 | Carries · 2019 | Lamar Jackson 176; Josh Allen 109; Kyler Murray 93; Russell Wilson 75 |
| 5 | 2022 regular season rushing yards leaders · 2022 | Justin Fields 1,143; Lamar Jackson 764; Josh Allen 762; Jalen Hurts 760; Daniel Jones 708; Marcus Mariota 438; Kyler Murray 418 |

Multiple-choice options:

- R1: Rushing yards / Completed passes / Pass attempts / Passing first downs
- R2: Rushing touchdowns / Passing interceptions / Passing touchdowns / Runs of 20+ yards

### 22 · Eagles

Season-specific teammates supply role clues; the final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=22)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receptions · 2022 | DeVonta Smith 95; A.J. Brown 88; Dallas Goedert 55; Kenny Gainwell 23 |
| 2 | Rushing touchdowns · 2022 | Jalen Hurts 13; Miles Sanders 11; Kenny Gainwell 4; Boston Scott 3 |
| 3 | Receiving yards · 2022 | A.J. Brown 1,496; DeVonta Smith 1,196; Dallas Goedert 702; Quez Watkins 354; Kenny Gainwell 169; lowest contender: Grant Calcaterra 81 |
| 4 | Rushing yards · 2022 | Miles Sanders 1,269; Jalen Hurts 760; Kenny Gainwell 240; Boston Scott 217 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | A.J. Brown 5,034; DeVonta Smith 5,019; Dallas Goedert 4,676; Zach Ertz 4,243; Alshon Jeffery 2,237; Nelson Agholor 2,232; Quez Watkins 1,249 |

Multiple-choice options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Rushing touchdowns / Receiving touchdowns / Games played / Runs of 20+ yards

### 23 · Tight End Takeover

Bowers/McBride volume versus Kittle/Andrews scoring creates a useful role contrast. A full tight-end board avoids obscure rookie-only groups.

[Play this draft](http://localhost:4173/nfl/?review=1&day=23)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receptions · 2024 | Brock Bowers 112; Trey McBride 111; George Kittle 78; Mark Andrews 55 |
| 2 | Receiving touchdowns · 2023 | Sam LaPorta 10; George Kittle 6; Travis Kelce 5; Evan Engram 4 |
| 3 | Receiving yards · 2021 | Mark Andrews 1,361; Travis Kelce 1,125; Kyle Pitts 1,026; George Kittle 910; Dallas Goedert 830; lowest contender: Mike Gesicki 780 |
| 4 | Receiving targets · 2022 | Travis Kelce 152; T.J. Hockenson 129; Mark Andrews 113; George Kittle 86 |
| 5 | 2023 regular season receiving yards leaders · 2023 | George Kittle 1,020; Travis Kelce 984; Evan Engram 963; T.J. Hockenson 960; Sam LaPorta 889; David Njoku 882; Trey McBride 825 |

Multiple-choice options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Receiving touchdowns / Games played / Catches of 20+ yards / Rushing yards

### 24 · Rams · 2017

Recognizable 2017 Rams with Gurley as the rushing/receiving contrast and Austin as the unusual receiver who ran the ball. All five rounds use the same completed season.

[Play this draft](http://localhost:4173/nfl/?review=1&day=24)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receptions · 2017 | Todd Gurley 64; Cooper Kupp 62; Robert Woods 56; Sammy Watkins 39 |
| 2 | Rushing yards · 2017 | Todd Gurley 1,305; Tavon Austin 270; Malcolm Brown 246; Lance Dunbar 51 |
| 3 | Receiving yards · 2017 | Cooper Kupp 869; Todd Gurley 788; Robert Woods 781; Sammy Watkins 593; Tyler Higbee 295; lowest contender: Mike Thomas 93 |
| 4 | Catches for a first down · 2017 | Cooper Kupp 42; Robert Woods 36; Sammy Watkins 33; Todd Gurley 32 |
| 5 | 2017 regular season yards from scrimmage leaders · 2017 | Todd Gurley 2,093; Cooper Kupp 869; Robert Woods 793; Sammy Watkins 593; Tavon Austin 317; Malcolm Brown 299; Tyler Higbee 295 |

Multiple-choice options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Rushing yards / Receiving yards / Yards after the catch / Yards from scrimmage

### 25 · Backfield Receivers

Pass-catching backs versus rushing specialists make the numbers interpretable without remembering exact totals.

[Play this draft](http://localhost:4173/nfl/?review=1&day=25)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receptions · 2017 | Alvin Kamara 81; Christian McCaffrey 80; Todd Gurley 64; Derrick Henry 11 |
| 2 | Receiving yards · 2023 | Breece Hall 591; Christian McCaffrey 564; James Cook 445; Derrick Henry 214 |
| 3 | Receiving yards · 2024 | De'Von Achane 592; Alvin Kamara 543; Jahmyr Gibbs 517; Breece Hall 483; Bijan Robinson 431; lowest contender: Rachaad White 393 |
| 4 | Receiving targets · 2022 | Austin Ekeler 127; Christian McCaffrey 108; Alvin Kamara 77; Saquon Barkley 76 |
| 5 | 2019 regular season receptions leaders · 2019 | Christian McCaffrey 116; Austin Ekeler 92; Alvin Kamara 81; Tarik Cohen 79; Leonard Fournette 76; James White 72; Le'Veon Bell 66 |

Multiple-choice options:

- R1: Receptions / Receiving targets / Carries / Catches for a first down
- R2: Receiving yards / Rushing yards / Yards after the catch / Yards from scrimmage

### 26 · Lions

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=26)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Yards from scrimmage · 2023 | Jahmyr Gibbs 1,261; David Montgomery 1,132; Sam LaPorta 893; Jameson Williams 383 |
| 2 | Receiving targets · 2023 | Sam LaPorta 120; Josh Reynolds 64; Kalif Raymond 44; Jameson Williams 42 |
| 3 | Receiving yards · 2023 | Amon-Ra St. Brown 1,515; Sam LaPorta 889; Josh Reynolds 608; Kalif Raymond 489; Jameson Williams 354; lowest contender: Brock Wright 91 |
| 4 | Rushing yards · 2023 | David Montgomery 1,015; Jahmyr Gibbs 945; Craig Reynolds 179; Jameson Williams 29 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | Amon-Ra St. Brown 6,252; Marvin Jones 4,331; Kenny Golladay 3,068; Golden Tate 2,597; Jameson Williams 2,513; Kalif Raymond 2,185; Sam LaPorta 2,104 |

Multiple-choice options:

- R1: Yards from scrimmage / Receiving yards / Rushing yards / Yards after the catch
- R2: Receiving targets / Receptions / Catches for a first down / Receiving yards per game (rounded)

### 27 · Defensive Playmakers

Use well-known defenders and clear defensive counting stats. Defensive backs versus pass rushers give a genuine clue.

[Play this draft](http://localhost:4173/nfl/?review=1&day=27)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Interceptions · 2024 | Kerby Joseph 9; Xavier McKinney 8; Pat Surtain II 4; Sauce Gardner 1 |
| 2 | Forced fumbles · 2023 | Khalil Mack 5; T.J. Watt 4; Jessie Bates 3; Micah Parsons 1 |
| 3 | Passes defended · 2022 | Sauce Gardner 20; Jalen Ramsey 18; James Bradberry 17; Darious Williams 16; Riq Woolen 16; lowest contender: Martin Emerson 15 |
| 4 | Solo tackles · 2021 | Denzel Perryman 94; De'Vondre Campbell 88; Devin White 81; Bobby Wagner 78 |
| 5 | 2022 regular season interceptions leaders · 2022 | C.J. Gardner-Johnson 6; Justin Simmons 6; Minkah Fitzpatrick 6; Riq Woolen 6; DaRon Bland 5; Harrison Smith 5; Jaire Alexander 5; Jalen Pitre 5; Patrick Peterson 5; Tashaun Gipson 5 |

Multiple-choice options:

- R1: Interceptions / Sacks / Forced fumbles / Defensive touchdowns
- R2: Forced fumbles / Interceptions / Sacks / Defensive touchdowns

### 28 · Cowboys

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=28)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receiving yards · 2016 | Cole Beasley 833; Dez Bryant 796; Jason Witten 673; Terrance Williams 594 |
| 2 | Carries · 2016 | Alfred Morris 69; Darren McFadden 24; Lucky Whitehead 10; Lance Dunbar 9 |
| 3 | Receptions · 2016 | Cole Beasley 75; Jason Witten 69; Dez Bryant 50; Terrance Williams 44; Ezekiel Elliott 32; lowest contender: Geoff Swaim 6 |
| 4 | Rushing yards · 2016 | Ezekiel Elliott 1,631; Dak Prescott 282; Alfred Morris 243; Darren McFadden 87 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | CeeDee Lamb 7,416; Amari Cooper 3,893; Michael Gallup 3,744; Ezekiel Elliott 2,405; Dalton Schultz 2,122; Jake Ferguson 2,029; Cole Beasley 1,819 |

Multiple-choice options:

- R1: Receiving yards / Rushing yards / Yards after the catch / Yards from scrimmage
- R2: Carries / Receptions / Receiving targets / First downs on runs

### 29 · Catching Everything

Possession receivers and deep threats trade places; avoid another receiving-touchdown answer.

[Play this draft](http://localhost:4173/nfl/?review=1&day=29)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receptions · 2021 | Cooper Kupp 145; Tyreek Hill 111; Diontae Johnson 107; Mike Evans 74 |
| 2 | Receiving targets · 2024 | Malik Nabers 170; Jaxon Smith-Njigba 137; George Pickens 103; DeVonta Smith 89 |
| 3 | Receptions · 2023 | CeeDee Lamb 135; Amon-Ra St. Brown 119; Tyreek Hill 119; Michael Pittman 109; Keenan Allen 108; lowest contender: Puka Nacua 105 |
| 4 | Receiving yards · 2022 | Justin Jefferson 1,809; Tyreek Hill 1,710; Stefon Diggs 1,429; CeeDee Lamb 1,359 |
| 5 | 2017 regular season receptions leaders · 2017 | Jarvis Landry 112; Larry Fitzgerald 109; Michael Thomas 104; Keenan Allen 102; Antonio Brown 101; DeAndre Hopkins 96; Golden Tate 92 |

Multiple-choice options:

- R1: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)
- R2: Receiving targets / Receptions / Catches for a first down / Receiving yards per game (rounded)

### 30 · Ravens

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=30)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receiving targets · 2019 | Mark Andrews 98; Marquise Brown 71; Willie Snead 46; Mark Ingram 29 |
| 2 | Total touchdowns · 2019 | Mark Ingram 15; Lamar Jackson 7; Gus Edwards 2; Justice Hill 2 |
| 3 | Receiving yards · 2019 | Mark Andrews 852; Marquise Brown 584; Hayden Hurst 349; Willie Snead 339; Nick Boyle 321; lowest contender: Miles Boykin 198 |
| 4 | Rushing yards · 2019 | Lamar Jackson 1,206; Mark Ingram 1,018; Gus Edwards 711; Justice Hill 225 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | Mark Andrews 5,952; Zay Flowers 3,128; Marquise Brown 2,361; Rashod Bateman 2,147; Mike Wallace 1,765; Isaiah Likely 1,568; Willie Snead 1,422 |

Multiple-choice options:

- R1: Receiving targets / Receptions / Catches for a first down / Receiving yards per game (rounded)
- R2: Total touchdowns / Rushing touchdowns / Receiving touchdowns / Games played

### 31 · Return Specialists

Separate punts and kickoffs in plain language. Include familiar offensive players who also returned kicks; keep the final board broad enough to offer several recognizable answers.

[Play this draft](http://localhost:4173/nfl/?review=1&day=31)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Punt returns · 2016 | Tyreek Hill 39; Tyler Lockett 29; Devin Hester 25; Antonio Brown 15 |
| 2 | Kickoff return yards · 2023 | Keisean Nixon 782; Braxton Berrios 441; Rashid Shaheed 384; Devin Duvernay 174 |
| 3 | Punt return yards · 2024 | Kalif Raymond 413; Marvin Mims Jr. 408; Marcus Jones 386; Brandon Codrington 313; Jaelon Darden 309; lowest contender: Jacob Cowing 245 |
| 4 | Kickoff returns · 2017 | Andre Roberts 38; Tyler Lockett 37; Trevor Davis 31; Brandon Tate 28 |
| 5 | 2019 regular season kickoff return yards leaders · 2019 | Cordarrelle Patterson 825; Steven Sims 819; Mecole Hardman 704; Andre Roberts 664; Deonte Harty 644; Brandon Wilson 625; Jakeem Grant 578; Cody Latimer 570; Pharoh Cooper 561; Brandon Bolden 515 |

Multiple-choice options:

- R1: Punt returns / Kickoff returns / Receptions / Catches for a first down
- R2: Kickoff return yards / Punt return yards / Receiving yards / Rushing yards

### 32 · Chargers

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=32)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Yards after the catch · 2020 | Austin Ekeler 473; Keenan Allen 437; Hunter Henry 226; Mike Williams 162 |
| 2 | Total touchdowns · 2020 | Justin Herbert 5; Kalen Ballage 3; Austin Ekeler 3; Joshua Kelley 2 |
| 3 | Receiving yards · 2020 | Keenan Allen 992; Mike Williams 756; Hunter Henry 613; Jalen Guyton 511; Austin Ekeler 403; lowest contender: Donald Parham 159 |
| 4 | Rushing yards · 2020 | Austin Ekeler 530; Joshua Kelley 354; Justin Jackson 270; Justin Herbert 234 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | Keenan Allen 8,753; Mike Williams 4,806; Austin Ekeler 3,884; Tyrell Williams 2,440; Hunter Henry 2,322; Josh Palmer 2,287; Ladd McConkey 1,938 |

Multiple-choice options:

- R1: Yards after the catch / Receiving yards / Rushing yards / Yards from scrimmage
- R2: Total touchdowns / Rushing touchdowns / Receiving touchdowns / Games played

### 33 · The 2004 Passing Boom

A single completed season with iconic quarterbacks. The receiver board belongs to the same passing-era theme.

[Play this draft](http://localhost:4173/nfl/?review=1&day=33)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Completed passes · 2004 | Daunte Culpepper 379; Peyton Manning 336; Donovan McNabb 300; Mike Vick 181 |
| 2 | Passing interceptions · 2004 | Jake Plummer 20; Brett Favre 17; Peyton Manning 10; Donovan McNabb 8 |
| 3 | Passing yards · 2004 | Daunte Culpepper 4,717; Trent Green 4,591; Peyton Manning 4,557; Jake Plummer 4,089; Brett Favre 4,088; lowest contender: Donovan McNabb 3,875 |
| 4 | Passing touchdowns · 2004 | Peyton Manning 49; Daunte Culpepper 39; Jake Delhomme 29; Tom Brady 28 |
| 5 | 2004 regular season receiving yards leaders · 2004 | Muhsin Muhammad 1,405; Joe Horn 1,399; Javon Walker 1,382; Torry Holt 1,372; Isaac Bruce 1,292; Chad Johnson 1,274; Tony Gonzalez 1,258 |

Multiple-choice options:

- R1: Completed passes / Pass attempts / Rushing yards / Passing first downs
- R2: Passing interceptions / Passing touchdowns / Times sacked / Runs of 10+ yards

### 34 · Dolphins

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=34)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Receiving yards · 2023 | Tyreek Hill 1,799; Jaylen Waddle 1,014; De'Von Achane 197; Raheem Mostert 175 |
| 2 | First downs on runs · 2023 | Raheem Mostert 59; De'Von Achane 30; Jeff Wilson 8; Salvon Ahmed 3 |
| 3 | Receptions · 2023 | Tyreek Hill 119; Jaylen Waddle 72; Durham Smythe 35; Braxton Berrios 27; De'Von Achane 27; lowest contender: Salvon Ahmed 16 |
| 4 | Rushing yards · 2023 | Raheem Mostert 1,012; De'Von Achane 800; Jeff Wilson 188; Tua Tagovailoa 74 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | Jaylen Waddle 5,039; Tyreek Hill 4,733; DeVante Parker 4,233; Mike Gesicki 2,617; Kenny Stills 2,126; Jarvis Landry 2,123; De'Von Achane 1,277 |

Multiple-choice options:

- R1: Receiving yards / Rushing yards / Yards after the catch / Yards from scrimmage
- R2: First downs on runs / Carries / Receptions / Receiving targets

### 35 · Touchdown Machines

Total touchdowns means rushing plus receiving, excluding passes thrown. Dual-role players like Samuel make the combined stat distinguishable.

[Play this draft](http://localhost:4173/nfl/?review=1&day=35)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Total touchdowns · 2020 | Alvin Kamara 21; Derrick Henry 17; Aaron Jones 11; Austin Ekeler 3 |
| 2 | Receiving touchdowns · 2021 | Cooper Kupp 16; Tyreek Hill 9; Diontae Johnson 8; Deebo Samuel Sr. 6 |
| 3 | Rushing touchdowns · 2023 | Raheem Mostert 18; Christian McCaffrey 14; David Montgomery 13; Gus Edwards 13; Derrick Henry 12; lowest contender: Joe Mixon 9 |
| 4 | Receiving touchdowns · 2024 | Ja'Marr Chase 17; Terry McLaurin 13; Amon-Ra St. Brown 12; Mike Evans 11 |
| 5 | 2024 regular season total touchdowns leaders · 2024 | Jahmyr Gibbs 20; Derrick Henry 18; James Cook 18; Ja'Marr Chase 17; Josh Jacobs 16; Kyren Williams 16; Bijan Robinson 15; Saquon Barkley 15 |

Multiple-choice options:

- R1: Total touchdowns / Rushing touchdowns / Receiving touchdowns / Games played
- R2: Receiving touchdowns / Total touchdowns / Games played / Catches of 20+ yards

### 36 · 49ers

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=36)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Catches for a first down · 2019 | George Kittle 53; Deebo Samuel Sr. 32; Kendrick Bourne 23; Kyle Juszczyk 11 |
| 2 | Rushing touchdowns · 2019 | Raheem Mostert 8; Tevin Coleman 6; Jeff Wilson 4; Matt Breida 1 |
| 3 | Receiving yards · 2019 | George Kittle 1,053; Deebo Samuel Sr. 802; Emmanuel Sanders 502; Kendrick Bourne 358; Kyle Juszczyk 239; lowest contender: Tevin Coleman 180 |
| 4 | Rushing yards · 2019 | Raheem Mostert 772; Matt Breida 623; Tevin Coleman 544; Deebo Samuel Sr. 159 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | George Kittle 8,008; Deebo Samuel Sr. 4,792; Brandon Aiyuk 4,305; Jauan Jennings 2,581; Kendrick Bourne 2,320; Kyle Juszczyk 2,108; Christian McCaffrey 2,098 |

Multiple-choice options:

- R1: Catches for a first down / Receptions / Receiving targets / Receiving yards per game (rounded)
- R2: Rushing touchdowns / Receiving touchdowns / Games played / Runs of 20+ yards

### 37 · Pass Rush

Recognizable pass rushers, with Lawson versus the sack leaders as a real contrast. These defensive categories still need fan playtesting because they are close.

[Play this draft](http://localhost:4173/nfl/?review=1&day=37)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Sacks · 2018 | J.J. Watt 16; Chandler Jones 13; DeForest Buckner 12; Justin Houston 9 |
| 2 | Quarterback hits · 2020 | T.J. Watt 41; Carl Lawson 32; Aaron Donald 28; Myles Garrett 18 |
| 3 | Sacks · 2023 | T.J. Watt 19; Josh Hines-Allen 17.5; Trey Hendrickson 17.5; Khalil Mack 17; Danielle Hunter 16.5; lowest contender: Myles Garrett 14 |
| 4 | Tackles for loss · 2019 | Shaquil Barrett 18; Aaron Donald 17; Danielle Hunter 15; Brandon Graham 14 |
| 5 | 2024 regular season sacks leaders · 2024 | Trey Hendrickson 17.5; Myles Garrett 14; Nik Bonitto 13.5; Kyle Van Noy 12.5; Danielle Hunter 12; Jonathan Greenard 12; Micah Parsons 12 |

Multiple-choice options:

- R1: Sacks / Quarterback hits / Tackles for loss / Solo tackles
- R2: Quarterback hits / Sacks / Tackles for loss / Solo tackles

### 38 · Bills

Use a handpicked season-specific role contrast for each multiple-choice stat. The final board spans ten complete seasons to include familiar franchise names.

[Play this draft](http://localhost:4173/nfl/?review=1&day=38)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Yards from scrimmage · 2024 | James Cook 1,267; Khalil Shakir 825; Keon Coleman 565; Dalton Kincaid 448 |
| 2 | Rushing touchdowns · 2024 | James Cook 16; Josh Allen 12; Ray Davis 3; Ty Johnson 1 |
| 3 | Receiving yards · 2024 | Khalil Shakir 821; Keon Coleman 556; Dalton Kincaid 448; Mack Hollins 378; Dawson Knox 311; lowest contender: James Cook 258 |
| 4 | Rushing yards · 2024 | James Cook 1,009; Josh Allen 531; Ray Davis 442; Ty Johnson 213 |
| 5 | 2016–2025 regular seasons receiving yards leaders · 2016–2025 | Stefon Diggs 5,372; Gabe Davis 2,859; Dawson Knox 2,694; Cole Beasley 2,456; Khalil Shakir 2,312; Dalton Kincaid 1,692; John Brown 1,560 |

Multiple-choice options:

- R1: Yards from scrimmage / Receiving yards / Rushing yards / Yards after the catch
- R2: Rushing touchdowns / Receiving touchdowns / Games played / Runs of 20+ yards

### 39 · Open-Field Playmakers

Explain yards after the catch once in the context: yards gained after catching the ball. Contrast open-field runners and deeper targets.

[Play this draft](http://localhost:4173/nfl/?review=1&day=39)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | Yards after the catch · 2018 | Julio Jones 448; DJ Moore 421; Jarvis Landry 274; Tyler Lockett 213 |
| 2 | Receptions · 2020 | Darren Waller 107; Travis Kelce 105; Mark Andrews 58; Rob Gronkowski 45 |
| 3 | Yards after the catch · 2020 | Davante Adams 597; Cooper Kupp 525; DeAndre Hopkins 519; Robbie Chosen 497; Robert Woods 494; lowest contender: Justin Jefferson 453 |
| 4 | Yards after the catch · 2021 | Austin Ekeler 627; D'Andre Swift 502; Alvin Kamara 437; Christian McCaffrey 258 |
| 5 | 2023 regular season yards after the catch leaders · 2023 | CeeDee Lamb 680; Amon-Ra St. Brown 668; Rashee Rice 654; Tyreek Hill 652; Breece Hall 649; Puka Nacua 639; Rachaad White 611 |

Multiple-choice options:

- R1: Yards after the catch / Receiving yards / Rushing yards / Yards from scrimmage
- R2: Receptions / Receiving targets / Catches for a first down / Receiving yards per game (rounded)

### 40 · Workhorses

Workload and all-purpose offensive production; avoid tiny counts and give receiving backs credit through rushing plus receiving yards.

[Play this draft](http://localhost:4173/nfl/?review=1&day=40)

| Round | Stat and period | Players / task |
| --- | --- | --- |
| 1 | First downs on runs · 2024 | Derrick Henry 94; Alvin Kamara 52; Najee Harris 50; James Cook 48 |
| 2 | Receiving targets · 2019 | Michael Thomas 185; Julio Jones 157; Tyler Lockett 110; Mike Williams 90 |
| 3 | Rushing yards · 2017 | Kareem Hunt 1,327; Todd Gurley 1,305; Le'Veon Bell 1,291; LeSean McCoy 1,138; Mark Ingram 1,124; lowest contender: Leonard Fournette 1,040 |
| 4 | Yards from scrimmage · 2021 | Jonathan Taylor 2,171; Najee Harris 1,667; Nick Chubb 1,433; Dalvin Cook 1,383 |
| 5 | 2024 regular season yards from scrimmage leaders · 2024 | Saquon Barkley 2,283; Derrick Henry 2,114; Jahmyr Gibbs 1,929; Bijan Robinson 1,887; Ja'Marr Chase 1,740; Josh Jacobs 1,671; Jonathan Taylor 1,567 |

Multiple-choice options:

- R1: First downs on runs / Carries / Receptions / Receiving targets
- R2: Receiving targets / Receptions / Catches for a first down / Receiving yards per game (rounded)

## Editorial watch points

- Return Specialists and Pass Rush are intentionally more specialist than the team days. The expanded return board and team-logo clues help, but these still need human difficulty feedback.
- Receiving-count alternatives (catches, targets and first downs) remain fairly close in some rounds. Familiar-player contrasts make them more reasoned than tiny anonymous counts; this is a playtest judgment, not something a unique-answer check can prove.
- Team boards cover 2016–2025, not franchise history. Their headers say so explicitly. Do not rename them all-time leaders.
- Some familiar players and individual stat values recur in different rounds/scopes. The duplicate check prevents an identical period/metric/scope definition; it does not claim every single player-value pair is new.
- New draft dates in the review calendar are provisional continuation dates for testing scorecards. None are public release assignments; approval should precede promotion.

## Verification

The source audit checks 100 rounds, 40 correct MC vectors and 120 distractor vectors, no duplicate period/metric/scope against the original twenty games, no repeated source table within this batch, complete 7–10 boards with fair tie cutoffs, and source/player-picker/team-clue agreement. Final results: 49 browser checks passed (all 40 NFL editions, shared Country/NFL flows, small-phone/desktop give-up and share flows, and the twenty-link draft desk); 30 unit tests passed. New draft board screenshots were visually inspected at phone width. These are Chrome viewport checks, not native iPhone/Safari keyboard tests.

Rebuild: python3 scripts/build_football_expansion.py ../nfl-pilot-data

Audit: python3 scripts/audit_football_expansion.py ../nfl-pilot-data
