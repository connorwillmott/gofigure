"""Second editorial pass: familiar clues, fair discrimination and standard five-round flow."""
def revise(games,sources,src,choice,odd,rank,board):
 byid={g['id']:g for g in games}
 # A plausible numerical set, rather than decimals that immediately eliminate IDs/HP.
 g=byid['POP-001']
 g['questions'][0]=choice('What do the numbers show?','Health (base HP)',['Speed (base stat)','Weight in kilograms','National Pokédex number'],['pokeapi'], 'These are the standard forms’ base HP stats: Snorlax 160, Bulbasaur 45, Pikachu 35 and Onix 35. Actual battle HP also depends on level and training. Onix is physically huge, but has a low base HP stat.', [('Snorlax',160),('Bulbasaur',45),('Pikachu',35),('Onix',35)],'Video games · standard forms')
 # No theme-era giveaway in the four choices, and no final board copied from earlier film lists.
 g=byid['POP-002'];g['theme']='Pixar · Big-Screen Stories';g['hook']='Familiar films, a studio exception and an award-winners board.'
 g['questions'][1]['options']=['Ratatouille',"A Bug’s Life",'Monsters, Inc.','The Incredibles']
 g['questions'][1]['detail']='Ratatouille follows Remy, a rat who dreams of cooking in a Paris restaurant.'
 oscars=src('pixar-oscars','https://d23.com/a-to-z/academy-awards/','Disney D23 · Academy Awards','Best Animated Feature wins, separated from shorts, songs and Special Achievement Oscars. Pixar’s first ten winners are 2003–2019 films; Toy Story 4 won at the 2020 ceremony.')
 toy4=src('toy4-oscar','https://thewaltdisneycompany.com/news/toy-story-4-is-best-animated-feature-at-92nd-oscars/','Disney · Toy Story 4 Oscar','Toy Story 4 is the tenth Pixar Best Animated Feature winner; ceremony February 2020, film release 2019.')
 winners=['Finding Nemo','The Incredibles','Ratatouille','WALL-E','Up','Toy Story 3','Brave','Inside Out','Coco','Toy Story 4']
 g['questions'][4]=board('Pixar’s first ten Animated Feature Oscar winners',winners,[oscars,toy4],'The complete first ten Pixar winners of the Best Animated Feature Oscar, from Finding Nemo to Toy Story 4. The films were released in 2003–2019; the last award was presented in 2020. Toy Story’s Special Achievement Oscar is a different award and does not qualify.')
 g['questions'][4]['boardHintNote']='Films released through 2019 · feature films, not shorts'
 g['guessNames']=sorted(set(g['guessNames']+winners+['Cars 3','Finding Dory','The Good Dinosaur','Toy Story 5']))
 # Keep the broad Disney topic coherent while switching from already-shown titles to characters.
 g=byid['POP-003'];g['theme']='Disney · Animated Classics';g['hook']='Songs, familiar eras and the Disney Princess lineup.'
 g['questions'][3]=rank('Rank from oldest to newest',[('The Little Mermaid',1989),('Aladdin',1992),('Hercules',1997),('Tarzan',1999)],'disney-renaissance','First theatrical release years of the animated originals, not their live-action remakes.','Animated originals · first release')
 princess=src('princess-lineup','https://www.disneyplus.com/explore/articles/disney-princess-movies','Disney+ · official Princess lineup','The eight official Princess characters with original animated debuts before 2000: Snow White, Cinderella, Aurora, Ariel, Belle, Jasmine, Pocahontas and Mulan.')
 names=['Snow White','Cinderella','Aurora','Ariel','Belle','Jasmine','Pocahontas','Mulan']
 g['questions'][4]=board('Eight Disney Princesses · films before 2000',names,princess,'The eight characters in Disney’s official Princess lineup whose first animated films opened before 2000. Mulan and Pocahontas count as official lineup members; later debuts such as Tiana and Rapunzel are outside the stated period.')
 g['guessNames']=names+['Tiana','Rapunzel','Merida','Moana','Raya','Anna','Elsa','Megara','Esmeralda','Jane Porter','Alice','Wendy Darling'];g['aliases']={'sleeping beauty':'aurora','briar rose':'aurora','fa mulan':'mulan'}
 # A meaningful rule among five Force users, rather than an obvious creature among robot names.
 g=byid['POP-004'];keys=[]
 for slug in ['luke-skywalker','obi-wan-kenobi','yoda','mace-windu','emperor-palpatine-darth-sidious']:
  keys.append(src('jedi-'+slug,'https://www.starwars.com/databank/'+slug,'Lucasfilm · '+slug.replace('-',' ').title(),'Canonical affiliation: Luke, Obi-Wan, Yoda and Mace are Jedi; Palpatine is the Sith Lord Darth Sidious. No former-Jedi exception is used.'))
 g['questions'][2]=odd('Who isn’t a Jedi?',[(n,'Jedi') for n in ['Luke Skywalker','Obi-Wan Kenobi','Yoda','Mace Windu']],('Emperor Palpatine','Sith'),keys,'Palpatine is the Sith Lord Darth Sidious. Luke, Obi-Wan, Yoda and Mace Windu all become or serve as Jedi.',context='Skywalker Saga · character affiliations')
 g['questions'][0]['options']=['Episode number','Oscar wins','Years between filming and release','Planets visited in the film']
 # Name the film directly; “the first film” was ambiguous next to the MCU theme.
 byid['POP-005']['questions'][0]['prompt']='Who is the villain in The Avengers?'
 byid['POP-005']['questions'][0]['questionNote']='2012 film'
 endgame=src('endgame-runtime','https://d23.com/a-to-z/avengers-endgame-film/','Disney D23 · Avengers: Endgame','Original 2019 theatrical cut: 181 minutes. Later rereleases and bonus presentations are excluded.')
 byid['POP-005']['questions'][3]=rank('Rank from longest to shortest',[('Avengers: Endgame',181),('The Avengers',143),('Iron Man',126),('The Incredible Hulk',112)],[endgame,'avengers','iron-man-runtime','hulk-runtime'],'Endgame runs 181 minutes in its original 2019 theatrical cut, followed by The Avengers at 143, Iron Man at 126 and The Incredible Hulk at 112. Later rereleases and bonus features are excluded.','Original theatrical cuts · minutes')
 # Four students from one house and one plausible exception, plus story order without handing out book titles.
 g=byid['POP-006']
 gryff=src('gryffindor-members','https://www.harrypotter.com/fact-file/magical-miscellany/gryffindor','Wizarding World · Gryffindor','Official alumni include Harry Potter, Hermione Granger, the Weasley children and Neville Longbottom.')
 luna=src('luna-house','https://www.harrypotter.com/fact-file/characters-and-pets/luna-lovegood','Wizarding World · Luna Lovegood','Official character profile identifies Luna as a Ravenclaw student.')
 g['questions'][2]=odd('Who isn’t in Gryffindor?',[(n,'Gryffindor') for n in ['Harry Potter','Ron Weasley','Hermione Granger','Neville Longbottom']],('Luna Lovegood','Ravenclaw'),[gryff,luna],'Luna is a Ravenclaw. She supports her Gryffindor friends, but friendship and membership in Dumbledore’s Army do not change her house.')
 hpstory=src('potter-story-order','https://www.hp-lexicon.org/timeline/master-timeline/the-history-of-the-wizarding-world/','Harry Potter Lexicon · book timeline','Cross-checked against original books and official Wizarding World features: first Quidditch match year 1; Sirius escapes with Buckbeak year 3; Yule Ball year 4; Battle of Hogwarts year 7.')
 yule=src('yule-ball','https://www.harrypotter.com/features/everything-you-need-to-know-about-yule-ball','Wizarding World · Yule Ball','The Yule Ball takes place during Harry’s fourth school year.')
 g['questions'][3]=rank('Put these moments in story order',[("Harry’s first Quidditch match",1),('Sirius escapes on Buckbeak',3),('The Yule Ball',4),('The Battle of Hogwarts',7)],[hpstory,yule],'These moments occur in Harry’s first, third, fourth and seventh school years. The ranking follows events experienced by Harry, not the order of flashbacks or film release dates.','Harry’s story · school year')
 g['questions'][3]['unitFormat']={'prefix':'Year '}
 # All four alternatives have plausible values for these familiar songs; no “13 Grammys” giveaway.
 g=byid['POP-007'];g['questions'][0]=choice('What do the numbers show?','Album track number',['Song length in minutes (rounded)','Highest US chart position','Credited songwriters'],['swift-lover','swift-folklore','swift-reputation','swift-midnights'],'Positions in the original standard albums: Cruel Summer is track 2 on Lover; cardigan is track 2 on folklore; Delicate is track 5 on reputation; Anti-Hero is track 3 on Midnights. Bonus tracks and re-recordings are excluded.',[('Cruel Summer',2),('cardigan',2),('Delicate',5),('Anti-Hero',3)],'Original standard album versions')
 # No genre giveaway in the album-membership question; era knowledge instead of stopwatch memory in ranking.
 g=byid['POP-008'];g['theme']='Beyoncé · Album Eras';g['hook']='Collaborations, album membership and the arc from debut to Renaissance.'
 lemonade=src('lemonade-tracks','https://music.apple.com/us/album/lemonade/1460430561','Apple Music · Lemonade','The original audio program includes Hold Up and Formation. Hold Up is not on Renaissance.')
 g['questions'][2]=odd('Which song isn’t on Renaissance?',[(n,'Renaissance') for n in ['Break My Soul','Cuff It','Alien Superstar','Heated']],('Hold Up','Lemonade'),['renaissance',lemonade],'Hold Up appears on Lemonade (2016). Break My Soul, Cuff It, Alien Superstar and Heated are on Renaissance (2022).')
 g['questions'][3]=rank('Rank from oldest to newest',[('Dangerously in Love',2003),('B’Day',2006),('Lemonade',2016),('Renaissance',2022)],'beyonce-catalog','Original solo-studio-album releases, not anniversary or expanded editions.','Original albums · first release')
 # Familiar song knowledge replaces obscure closing-track trivia; album order beats one-track differences.
 g=byid['POP-009'];sun=src('here-comes-sun','https://www.thebeatles.com/here-comes-sun','The Beatles · Here Comes the Sun','The official song entry credits George Harrison as writer.')
 g['questions'][1]=choice('Who wrote “Here Comes the Sun”?','George Harrison',['John Lennon','Paul McCartney','Ringo Starr'],sun,'George Harrison wrote Here Comes the Sun. It is one of his best-known contributions to the Beatles catalog.')
 hey=src('hey-jude','https://www.thebeatles.com/hey-jude','The Beatles · Hey Jude','Hey Jude was released as a single in 1968, not as a track on the 1969 Abbey Road album.')
 g['questions'][2]=odd('Which song isn’t on Abbey Road?',[(n,'Abbey Road') for n in ['Come Together','Something','Oh! Darling','Octopus’s Garden']],('Hey Jude','1968 single'),['abbey',hey],'Hey Jude was a 1968 single. The other four are tracks on the original Abbey Road album. Greatest-hits compilations and deluxe bonus discs do not redefine the original album.',context='Original album · no bonus tracks')
 g['questions'][3]=rank('Rank from oldest to newest',[('Please Please Me',1963),('Rubber Soul',1965),("Sgt. Pepper’s Lonely Hearts Club Band",1967),('Abbey Road',1969)],'beatles-catalog','Please Please Me opened the Beatles’ album catalog in 1963; Rubber Soul followed in 1965, Sgt. Pepper in 1967 and Abbey Road in 1969.','Original albums · first release')
 # Stay inside the TV stories, not the actors’ biographies.
 g=byid['POP-010'];fguide=src('friends-episodes','https://www.tvmaze.com/shows/431/friends/episodeguide','TVmaze · Friends episode guide','Pilot season 1; Central Perk kiss in The One Where Ross Finds Out season 2; proposal season 6; Phoebe’s wedding season 10. Cross-checked against broadcaster listings.')
 wedding=src('phoebe-wedding','https://www.directv.com/guide/EPISODE/Friends-The-One-With-Phoebes-Wedding-124bb4e7-a779-4d3b-1a2d-65ac895d60a0','DIRECTV / TBS · Phoebe’s Wedding','The One With Phoebe’s Wedding is season 10, episode 12.')
 g['questions'][3]=rank('Put these moments in story order',[('Rachel arrives in her wedding dress',1),('Ross and Rachel kiss at Central Perk',2),('Monica and Chandler get engaged',6),('Phoebe and Mike get married',10)],[fguide,wedding],'Rachel arrives in Season 1. Ross and Rachel kiss at Central Perk in Season 2. Monica and Chandler get engaged in Season 6, and Phoebe marries Mike in Season 10.','Friends · original story order')
 g['questions'][3]['unitFormat']={'prefix':'Season '};g['hook']='A welcoming comfort-TV day, with story order instead of celebrity birthdays.'
 g['editorialNotes']='Deliberately lighter final board for casual viewers. A perfect score still requires the middle-name answer and the full story order. Do not use it as the expert-difficulty benchmark.'
 # An ordinary category board with a complete eight-person set, replacing the bespoke clue-matching activity.
 g=byid['POP-011'];officeplots=src('office-story-order','https://www.peacocktv.com/blog/your-guide-to-the-office-superfan-episodes','Peacock · The Office episode guide','Original US story seasons: stapler/Jell-O pilot 1; Casino Night 2; Niagara wedding 6; Goodbye Michael 7. Episode numbering can vary in split versions; seasons do not.')
 casino=src('office-casino','https://www.youtube.com/watch?v=Zsqr-K9Kats','The Office US · Casino Night clip','Official licensed clip identifies the Season 2 Casino Night kiss.')
 g['questions'][3]=rank('Put these moments in story order',[("Dwight’s stapler is put in Jell-O",1),('Jim kisses Pam on Casino Night',2),('Jim and Pam get married',6),('Michael leaves for Colorado',7)],[officeplots,casino],'Seasons 1, 2, 6 and 7 of the original US series. Episode numbers differ between some split/extended listings, so the reveal uses stable season numbers.','The Office US · original story order')
 g['questions'][3]['unitFormat']={'prefix':'Season '}
 calls=src('traveling-salesmen','https://officeladies.com/transcript-ep-41-traveling-salesmen','Office Ladies · Traveling Salesmen','Firsthand rewatch documents four pairs: Michael/Andy, Jim/Dwight, Phyllis/Karen, Stanley/Ryan. This defines a complete eight-person set, not a subjective popularity board.')
 names=['Michael Scott','Andy Bernard','Jim Halpert','Dwight Schrute','Phyllis Vance','Karen Filippelli','Stanley Hudson','Ryan Howard']
 g['questions'][4]=board('Sales-call partners · “Traveling Salesmen”',names,calls,'In Traveling Salesmen, four pairs go out: Michael and Andy, Jim and Dwight, Phyllis and Karen, Stanley and Ryan. Everyone in those four pairs counts, including manager Michael. Phyllis is known as Phyllis Lapin at this point; either surname is accepted.')
 g['questions'][4]['boardHintNote']='“Traveling Salesmen” · US series'
 g['guessNames']=sorted(set(g['guessNames']+names))
 g['aliases'].update({'andy':'andy bernard','karen':'karen filippelli','ryan':'ryan howard','phyllis':'phyllis vance','phyllis lapin':'phyllis vance'})
 g['hook']='Familiar office roles, big story moments and an eight-person sales-call board.';g['editorialNotes']='No separate character-clue matching round. The final board is a complete set of people in four documented pairs; the episode scope is visible before guessing.'
 # The second question should require Mario Kart knowledge, not just choosing the largest number.
 g=byid['POP-012'];items=src('kart-boo','https://www.nintendo.com/ph/switch/aabp/sp/item/index.html','Nintendo · Mario Kart 8 Deluxe items','Boo makes the player transparent and steals an item from a rival racer.')
 g['questions'][0]['options']=['Super Horn','Green Shell','Red Shell','Fire Flower']
 g['questions'][0]['detail']='The Super Horn’s blast can destroy an incoming blue Spiny Shell in Mario Kart 8 Deluxe. The other listed attack items cannot do this.'
 g['questions'][1]=choice('Which item steals from another racer?','Boo',['Coin','Golden Mushroom','Super Horn'],items,'Boo steals an item from a rival racer and temporarily makes you transparent. This asks about the Boo item, not the playable character King Boo.',context='Mario Kart 8 Deluxe')
 g['questions'][4]['boardClues']=['Mushroom Cup']*4+['Flower Cup']*4
 # Review revisions are independent of daily saves; old revision-one copies remain checkpointed.
 for g in games:
  g['revision']=2
  for q in g['questions']:
   if q['type']=='ranking':q['rankingDirection']='ascending' if q['prompt'].startswith('Rank from oldest') or 'story order' in q['prompt'] else 'descending'
