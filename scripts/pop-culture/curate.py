"""Research-backed Pop Culture prototypes. No public release schedule is created."""
import json,re,sys,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];BASE=ROOT/'content/pop-culture'
CHECKED='2026-12-03';GAMES=[];SOURCES={}
def src(key,url,label,note):
 SOURCES[key]=dict(url=url,label=label,checked=CHECKED,verification=note);return key
def rows(items):return [['',name,str(value)] for name,value in items]
def question(kind,answer,source,detail,**kw):
 keys=source if isinstance(source,list) else [source]
 return dict(type=kind,answer=answer,year='Checked December 2026',source=SOURCES[keys[0]]['url'],attribution=SOURCES[keys[0]]['label'],additionalSources=[dict(url=SOURCES[k]['url'],label=SOURCES[k]['label']) for k in keys[1:]],sourceKeys=keys,detail=detail,rows=[],options=[],**kw)
def choice(prompt,answer,alternatives,source,detail,figures=None,context=''):
 q=question('choice',answer,source,detail,prompt=prompt,questionNote=context);q['options']=[answer,*alternatives];q['rows']=rows(figures or []);q['hideRows']=not figures;return q
def odd(prompt,common,exception,source,detail,context=''):
 q=question('odd-one-out',exception[0],source,detail,prompt=prompt,questionNote=context,oddRule=True)
 q['rows']=rows(common);q['oddOut']=dict(flag='',country=exception[0],value=exception[1]);return q
def rank(prompt,items,source,detail,context):
 q=question('ranking',context,source,detail,prompt=prompt,rankingTitle=context,questionNote='');q['rows']=rows(items);q['order']=list(range(4));return q
def board(title,answers,source,detail,clues=None):
 q=question('country-board',title,source,detail,boardTitle=title,boardLimit=len(answers),unrankedBoard=True,hideBoardValues=True)
 q['rows']=rows([(n,'') for n in answers]);q['boardClues']=clues or [];return q
def game(theme,area,hook,questions,catalog,aliases=None,notes=''):
 id=f'POP-{len(GAMES)+1:03}'
 GAMES.append(dict(id=id,revision=1,theme=theme,area=area,hook=hook,entity='answer',entities='answers',questions=questions,guessNames=sorted(set(catalog)),aliases=aliases or {},editorialNotes=notes))
# Each bibliography entry describes the precise facts checked, not a generic source homepage.
pokedex=src('pokedex','https://www.pokemon.com/us/pokedex/0143','The Pokémon Company · Pokédex','Standard-form heights, weights and video-game types. Do not confuse TCG energy types, Mega forms or Gigantamax entries with standard forms.')
pokeapi=src('pokeapi','https://pokeapi.co/api/v2/pokemon/143/','PokéAPI · standard-form records','Structured corroboration of Snorlax weight 4600 hectograms, height 21 decimetres, Normal type. Related species records saved with the source checks.')
eevee=src('eevee','https://www.pokemon.com/uk/pokemon-news/which-eevee-evolution-from-the-eevee-collection-should-you-bring-home','The Pokémon Company · Eevee evolutions','January 2026 official article explicitly describes all eight evolutions; Eevee itself is excluded.')
evolve=src('pikachu-stone','https://bulbapedia.bulbagarden.net/wiki/Pikachu_(Pok%C3%A9mon)','Bulbapedia · Pikachu','Pikachu evolves into Raichu with a Thunder Stone in the main-series games; the partner Pikachu exception is excluded by question scope.')
game('Pokémon · Familiar Faces','Games','Big creatures, familiar faces and a type-based exception.',[
 choice('What do the numbers show?','Weight in pounds',['Height in inches','National Pokédex number','Base HP'],[pokedex,pokeapi],'Standard forms only. Snorlax weighs 1,014.1 lb; Charizard 199.5; Pikachu 13.2; Gastly 0.2. These are Pokédex weights, not trading-card HP.',[('Snorlax','1,014.1'),('Charizard','199.5'),('Pikachu','13.2'),('Gastly','0.2')],'Standard-form Pokédex figures'),
 choice('What evolves Pikachu into Raichu?','Thunder Stone',['Fire Stone','Moon Stone','Leaf Stone'],evolve,'In the main-series games, ordinary Pikachu evolves when a Thunder Stone is used. Partner Pikachu is not included.',context='Main-series games · ordinary Pikachu'),
 odd('Which isn’t a Water-type?',[('Squirtle','Water'),('Psyduck','Water'),('Magikarp','Water'),('Lapras','Water / Ice')],('Dratini','Dragon'),[pokedex,pokeapi],'Dratini is a Dragon-type Pokémon. Lapras is both Water and Ice; having a second type does not disqualify it. These are standard-form video-game types.',context='Standard forms · video-game types'),
 rank('Rank from tallest to shortest',[('Onix','8.8'),('Charizard','1.7'),('Bulbasaur','0.7'),('Pikachu','0.4')],[pokedex,pokeapi],'Standard-form Pokédex heights in metres. These are the listed Pokédex figures, rather than sizes inferred from artwork.','Pokédex height · metres'),
 board('Eevee’s eight evolutions',['Vaporeon','Jolteon','Flareon','Espeon','Umbreon','Leafeon','Glaceon','Sylveon'],eevee,'All eight named evolutions as confirmed by The Pokémon Company in January 2026. Eevee is the starting Pokémon, so it is not one of its own evolutions.')
],['Eevee','Pikachu','Raichu','Onix','Bulbasaur','Charizard','Dratini','Snorlax','Gastly','Squirtle','Psyduck','Magikarp','Lapras','Mewtwo','Mew','Dragonite','Gengar','Vaporeon','Jolteon','Flareon','Espeon','Umbreon','Leafeon','Glaceon','Sylveon','Lucario','Chikorita'],notes='Strong opener. Standard forms are explicit; do not use card-game types. The picker will be expanded with the full species catalog.')
pixar=src('pixar','https://www.pixar.com/feature-films/','Pixar · feature-film catalog','Complete first ten theatrical feature films: 1995–2009. Excludes shorts and direct-to-video titles.')
pixarstory=src('pixar-story','https://www.pixar.com/our-story','Pixar · studio history','Release chronology and character/story context for early features.')
pixarruntime=[]
for slug in ['toy-story','monsters-inc','finding-nemo','the-incredibles']:
 pixarruntime.append(src('runtime-'+slug,'https://movies.disney.com/'+slug,'Disney · '+slug.replace('-',' ').title(),'Official film page: full listed runtime, including credits; no fan edits or credit-excluded measurements.'))
rat=src('ratatouille','https://www.pixar.com/ratatouille','Pixar · Ratatouille','Paris setting and Remy’s story.')
shrek=src('shrek','https://www.dreamworks.com/movies/shrek','DreamWorks · Shrek','Shrek is a DreamWorks Animation feature, not Pixar.')
pixar10=['Toy Story',"A Bug’s Life",'Toy Story 2','Monsters, Inc.','Finding Nemo','The Incredibles','Cars','Ratatouille','WALL-E','Up']
game('Pixar · The Early Years','Movies','A welcoming opening edition, with a complete ten-film final board.',[
 choice('What do the numbers show?','Runtime in minutes',['Production budget in millions of dollars','Worldwide box office in millions of dollars','Days in the opening theatrical run'],pixarruntime,'Official Disney-listed full runtimes, including credits: 81, 92, 100 and 115 minutes. These are not budget or box-office figures.',[('Toy Story','81'),('Monsters, Inc.','92'),('Finding Nemo','100'),('The Incredibles','115')],'Original films · full runtimes'),
 choice('Which Pixar film is set mainly in Paris?','Ratatouille',['Coco','Luca','Soul'],rat,'Remy’s cooking story takes place in Paris. The alternatives are also Pixar films, so the studio theme cannot eliminate them.'),
 odd('Which wasn’t made by Pixar?',[(n,'Pixar') for n in ['Cars','Finding Nemo','Monsters, Inc.','Ratatouille']],('Shrek','DreamWorks'),[pixar,shrek],'Shrek was made by DreamWorks Animation. The other four were made by Pixar.'),
 rank('Rank from oldest to newest',[("A Bug’s Life",1998),('The Incredibles',2004),('WALL-E',2008),('Up',2009)],[pixar,pixarstory],'First theatrical release years, not sequel dates or streaming arrival dates.','First release · 1998–2009'),
 board('Pixar’s first ten feature films · through 2009',pixar10,pixar,'The complete first ten Pixar theatrical features, ending with Up in 2009. Shorts are excluded.')
],pixar10+['Coco','Luca','Soul','Brave','Inside Out','Shrek','Toy Story 3','Cars 2','Onward','Elemental'],{'bugs life':"a bug s life",'monsters inc':'monsters inc','wall e':'wall e','the incredibles':'the incredibles'})
disney=src('disney-renaissance','https://www.disneyplus.com/explore/articles/disney-animated-movies','Disney+ · animated film release order','1989–1999 full ten-film sequence. The Rescuers Down Under is included, despite not being a musical.')
disneysong=src('hercules','https://movies.disney.com/hercules','Disney · Hercules','Go the Distance is from Hercules, released in 1997.')
disneyfilms=['The Little Mermaid','The Rescuers Down Under','Beauty and the Beast','Aladdin','The Lion King','Pocahontas','The Hunchback of Notre Dame','Hercules','Mulan','Tarzan']
game('Disney · The Renaissance','Movies','The 1989–1999 animated classics, without an edition-dependent soundtrack-count puzzle.',[
 choice('Who sings “A Whole New World” with Aladdin?','Jasmine',['Belle','Ariel','Pocahontas'],src('aladdin','https://movies.disney.com/aladdin','Disney · Aladdin','The 1992 animated film, not the live-action remake.'),'Jasmine joins Aladdin on the magic-carpet ride in the 1992 animated film.'),
 choice('Which film features “Go the Distance”?','Hercules',['Tarzan','Mulan','The Hunchback of Notre Dame'],disneysong,'Go the Distance is Hercules’s song. All four choices belong to this same Disney era.'),
 odd('Which came out after the 1990s?',[(n,str(y)) for n,y in [('The Little Mermaid',1989),('Aladdin',1992),('The Lion King',1994),('Mulan',1998)]],('Tangled','2010'),disney,'Tangled arrived in 2010; the other four had already opened by 1998. These are the animated originals, not the later remakes.'),
 rank('Rank from newest to oldest',[('Tarzan',1999),('Hercules',1997),('Aladdin',1992),('The Little Mermaid',1989)],disney,'First theatrical release years of the animated films.','Animated originals · release year'),
 board('Ten Disney animated features · 1989–1999',disneyfilms,disney,'Every Walt Disney Animation Studios feature released from 1989 through 1999, inclusive. Includes The Rescuers Down Under; excludes Pixar and DisneyToon productions.')
],disneyfilms+['Tangled','Frozen','Moana','Lilo & Stitch','The Emperor’s New Groove','Snow White and the Seven Dwarfs','Cinderella','The Jungle Book'],{'little mermaid':'the little mermaid','lion king':'the lion king','hunchback':'the hunchback of notre dame','rescuers down under':'the rescuers down under'})
starwars=src('star-wars-films','https://www.starwars.com/news/star-wars-movies-and-series-guide','Lucasfilm · film viewing guide','All nine numbered Skywalker Saga features and first release years. Excludes standalone films and TV.')
dagobah=src('dagobah','https://www.starwars.com/databank/dagobah','Lucasfilm · Dagobah','Luke trains with Yoda on Dagobah in The Empire Strikes Back.')
droids=src('star-wars-droids','https://www.starwars.com/databank','Lucasfilm · Databank','R2-D2, C-3PO, BB-8 and K-2SO are droids; Chewbacca is a Wookiee. Individual entries are linked in the research notes.')
saga=['The Phantom Menace','Attack of the Clones','Revenge of the Sith','A New Hope','The Empire Strikes Back','Return of the Jedi','The Force Awakens','The Last Jedi','The Rise of Skywalker']
game('Star Wars · The Skywalker Saga','Movies','Episodes, droids and the nine-film saga. No disputed power rankings.',[
 choice('What do the numbers show?','Episode number',['Oscar wins','Years between filming and release','Named planets visited'],starwars,'These are the Roman-numeral episode numbers converted to ordinary numbers. First release order differs from story order.',[('The Phantom Menace',1),('A New Hope',4),('The Empire Strikes Back',5),('The Force Awakens',7)],'Skywalker Saga films'),
 choice('Where does Luke train with Yoda?','Dagobah',['Hoth','Tatooine','Endor'],dagobah,'Luke travels to Dagobah to find Yoda in The Empire Strikes Back. Each alternative is also a familiar Star Wars world.'),
 odd('Which isn’t a droid?',[(n,'Droid') for n in ['R2-D2','C-3PO','BB-8','K-2SO']],('Chewbacca','Wookiee'),droids,'Chewbacca is a Wookiee, a living species. The other four are droids.'),
 rank('Rank from oldest to newest',[('A New Hope',1977),('The Phantom Menace',1999),('The Force Awakens',2015),('The Rise of Skywalker',2019)],starwars,'Order by first theatrical release, not by the timeline within the story.','First theatrical release'),
 board('The nine Skywalker Saga film titles',saga,starwars,'All numbered Episodes I–IX. Rogue One and Solo are standalone films and are not part of this nine-title set.')
],saga+['Rogue One','Solo','The Mandalorian','Andor','The Clone Wars'],{'star wars':'a new hope','episode 1':'the phantom menace','episode i':'the phantom menace','episode 2':'attack of the clones','episode ii':'attack of the clones','episode 3':'revenge of the sith','episode iii':'revenge of the sith','episode 4':'a new hope','episode iv':'a new hope','episode 5':'the empire strikes back','episode v':'the empire strikes back','episode 6':'return of the jedi','episode vi':'return of the jedi','episode 7':'the force awakens','episode vii':'the force awakens','episode 8':'the last jedi','episode viii':'the last jedi','episode 9':'the rise of skywalker','episode ix':'the rise of skywalker','empire strikes back':'the empire strikes back','rise of skywalker':'the rise of skywalker'})
marvel=src('marvel-order','https://www.disneyplus.com/explore/articles/marvel-movies-in-order','Disney+ · MCU release order','First six MCU releases and years: Iron Man, Incredible Hulk, Iron Man 2, Thor, Captain America, Avengers.')
avengers=src('avengers','https://d23.com/a-to-z/avengers-marvels-the-film/','Disney D23 · The Avengers','2012 film: 143 minutes and the six members of the assembled team, distinct from the original comics roster.')
space=src('space-stone','https://www.marvel.com/items/tesseract','Marvel · Tesseract','The Tesseract houses the Space Stone in the MCU.')
mcuphase=['Iron Man','The Incredible Hulk','Iron Man 2','Thor','Captain America: The First Avenger','The Avengers']
game('Marvel · Avengers Assemble','Movies','The films leading to the first Avengers team.',[
 choice('Who is the first film’s main villain?','Loki',['Ultron','Thanos','Red Skull'],avengers,'Loki leads the threat in The Avengers (2012). Ultron and Thanos headline later team films.',context='The Avengers · 2012'),
 choice('Which Infinity Stone is inside the Tesseract?','Space Stone',['Mind Stone','Time Stone','Power Stone'],space,'The blue cube contains the Space Stone. The Mind Stone is associated with Loki’s scepter, not the cube.'),
 odd('Which film isn’t in MCU Phase One?',[(n,'Phase One') for n in ['Iron Man','The Incredible Hulk','Thor','Captain America: The First Avenger']],('Guardians of the Galaxy','Phase Two'),marvel,'Guardians of the Galaxy opened in 2014 during Phase Two. Phase One ends with The Avengers in 2012.'),
 rank('Rank from oldest to newest',[('Iron Man',2008),('Iron Man 2',2010),('Thor',2011),('The Avengers',2012)],marvel,'First theatrical release year, not the internal chronology of the MCU.','Phase One · first release'),
 board('The six Avengers in the 2012 film',['Iron Man','Captain America','Thor','Hulk','Black Widow','Hawkeye'],avengers,'The six heroes assembled in The Avengers (2012), not the original comic-book founders. Civilian names are also accepted.')
],['Iron Man','Captain America','Thor','Hulk','Black Widow','Hawkeye','Nick Fury','Loki','Spider-Man','Black Panther','Scarlet Witch','Vision','Ant-Man','Wasp','Captain Marvel','Doctor Strange'],{'tony stark':'iron man','steve rogers':'captain america','bruce banner':'hulk','the hulk':'hulk','natasha romanoff':'black widow','natasha romanova':'black widow','clint barton':'hawkeye'})
hp=src('potter-books','https://www.harrypotter.com/discover/books','Wizarding World · books','The seven original novels are listed separately from the playscript and companion books.')
hpdates=src('potter-guide','https://www.bloomsbury.com/media/arvfptly/discussion-guide-7.pdf','Bloomsbury · original series guide','Original UK series 1997–2007. Individual book publication years checked against publisher records.')
platform=src('platform','https://www.harrypotter.com/writing-by-jk-rowling/platform-nine-and-three-quarters','J.K. Rowling · Platform Nine and Three-Quarters','Author’s original account of the platform number.')
houses=src('houses','https://www.harrypotter.com/fact-file/locations/hogwarts','Wizarding World · Hogwarts','The four houses: Gryffindor, Hufflepuff, Ravenclaw, Slytherin. Durmstrang is a separate school.')
books=['Philosopher’s Stone','Chamber of Secrets','Prisoner of Azkaban','Goblet of Fire','Order of the Phoenix','Half-Blood Prince','Deathly Hallows']
game('Harry Potter · The Seven Books','Books','A book edition with no disputed page counts or film-only details.',[
 choice('Which platform does the Hogwarts Express leave from?','9¾',['7½','10½','13⅓'],platform,'The Hogwarts Express departs from Platform Nine and Three-Quarters at King’s Cross.'),
 choice('What is the name of Hagrid’s three-headed dog?','Fluffy',['Fang','Norbert','Aragog'],src('fluffy','https://www.harrypotter.com/fact-file/creatures/fluffy','Wizarding World · Fluffy','Three-headed dog guarding the trapdoor in Philosopher’s Stone.'),'Fluffy is the three-headed dog. Fang is Hagrid’s boarhound, Norbert is a dragon and Aragog is an Acromantula.'),
 odd('Which isn’t a Hogwarts house?',[(n,'Hogwarts house') for n in ['Gryffindor','Hufflepuff','Ravenclaw','Slytherin']],('Durmstrang','Another school'),houses,'Durmstrang is another wizarding school, not one of Hogwarts’s four houses.'),
 rank('Rank from oldest to newest',[('Philosopher’s Stone',1997),('Prisoner of Azkaban',1999),('Goblet of Fire',2000),('Deathly Hallows',2007)],[hp,hpdates],'First UK publication years of the novels. The American title Sorcerer’s Stone is accepted for the first book.','First UK publication'),
 board('The seven original Harry Potter novels',books,hp,'The original seven novels. The Cursed Child is a playscript; Fantastic Beasts and the companion books are outside this set. Both regional first-book titles and titles with Harry Potter and the… are accepted.')
],books+['The Cursed Child','Fantastic Beasts and Where to Find Them','Quidditch Through the Ages','The Tales of Beedle the Bard'],{'sorcerer s stone':'philosopher s stone','the sorcerer s stone':'philosopher s stone','the philosopher s stone':'philosopher s stone',**{'harry potter and the '+re.sub(r'[^a-z0-9]+',' ',n.lower()).strip():re.sub(r'[^a-z0-9]+',' ',n.lower()).strip() for n in books},'harry potter and the sorcerer s stone':'philosopher s stone'})
# Music counts are frozen to named editions; no streaming popularity or live award totals.
lover=src('swift-lover','https://music.apple.com/us/album/lover/1468058165','Apple Music · Lover','Original 2019 album, 18 audio tracks.')
folk=src('swift-folklore','https://music.apple.com/us/album/folklore/1524801260','Apple Music · folklore','Original 16-track edition, released July 24 2020. Standard tracklist contains cardigan, august, betty and exile.')
rep=src('swift-reputation','https://music.apple.com/us/album/reputation/1440933849','Apple Music · reputation','Original 15-track edition, first released November 10 2017.')
mid=src('swift-midnights','https://music.apple.com/us/album/midnights/1645937249','Apple Music · Midnights','Original 13-track edition, October 21 2022. Not the 3am or deluxe editions.')
swift=src('swift-catalog','https://music.apple.com/us/artist/taylor-swift/159260351','Apple Music · Taylor Swift catalog','Original album dates and track membership. Re-recordings and deluxe reissues are not new original albums for this board.')
red=src('swift-red','https://music.apple.com/us/album/red/1440935340','Apple Music · Red','All Too Well appears on the original Red, released October 22 2012.')
ever=src('swift-evermore','https://music.apple.com/us/album/evermore/1544268281','Apple Music · evermore','December 11 2020 standard album; willow opens this album, not folklore.')
swift9=['Taylor Swift','Fearless','Speak Now','Red','1989','reputation','Lover','folklore','evermore']
game('Taylor Swift · Album Eras','Music','Album counts with an explicit edition, plus a folklore exception.',[
 choice('What do the numbers show?','Songs on the standard album',['Weeks at No. 1 in the US','Grammy nominations for the album','Age when recording began'],[lover,folk,rep,mid],'Track counts for the original standard audio editions. Bonus songs, music videos and later reissues are excluded.',[('Lover',18),('folklore',16),('reputation',15),('Midnights',13)],'Original standard albums · 2017–2022'),
 choice('Which album first included “All Too Well”?','Red',['Fearless','Speak Now','folklore'],red,'All Too Well was on the original Red in 2012, before the ten-minute re-recording appeared in 2021.'),
 odd('Which song isn’t on folklore?',[(n,'folklore') for n in ['cardigan','august','betty','exile']],('willow','evermore'),[folk,ever],'willow opens evermore. The other four songs appear on folklore’s original standard tracklist.'),
 rank('Rank from oldest to newest',[('Fearless',2008),('Red',2012),('reputation',2017),('Midnights',2022)],[swift,red,rep,mid],'First release of each original album, not the later Taylor’s Version re-recordings.','Original albums · first release'),
 board('Nine original studio albums · through 2020',swift9,[swift,ever],'All nine original studio albums released by the end of 2020. Taylor’s Version releases, live albums and later albums are excluded.')
],swift9+['Midnights','The Tortured Poets Department','The Life of a Showgirl','Beautiful Eyes','Sounds of the Season','Fearless (Taylor’s Version)','Red (Taylor’s Version)'],{'debut':'taylor swift','self titled':'taylor swift'},'Do not silently replace standard-album counts with streaming deluxe counts.')
bey=src('beyonce-catalog','https://music.apple.com/us/artist/beyonc%C3%A9/1419227','Apple Music · Beyoncé catalog','Solo studio album chronology, including the seven original albums through Renaissance in 2022.')
renaissance=src('renaissance','https://music.apple.com/us/album/renaissance/1630005298','Apple Music · RENAISSANCE','16-track 2022 standard album. BREAK MY SOUL, CUFF IT, ALIEN SUPERSTAR and HEATED are present.')
lemon=src('formation','https://music.apple.com/us/song/1460432163','Apple Music · Formation','Formation is on Lemonade.')
carters=src('carters','https://music.apple.com/us/album/everything-is-love/1400124394','Apple Music · THE CARTERS','Everything Is Love is the joint Beyoncé/JAY-Z album credited to THE CARTERS in 2018.')
texas=src('texas-hold-em','https://www.rcarecords.co.uk/artists/beyonce','RCA · Beyoncé','Cowboy Carter follows Renaissance; TEXAS HOLD ’EM belongs to the 2024 country-era album, not the 2022 Renaissance set.')
bey7=['Dangerously in Love','B’Day','I Am… Sasha Fierce','4','Beyoncé','Lemonade','Renaissance']
game('Beyoncé · Before Cowboy Carter','Music','A clearly dated seven-album board, with a Renaissance song test.',[
 choice('Which album includes “Formation”?','Lemonade',['Renaissance','Beyoncé','4'],lemon,'Formation is on Lemonade (2016). All four choices are Beyoncé solo studio albums.'),
 choice('Which album did Beyoncé and JAY-Z release as THE CARTERS?','Everything Is Love',['Watch the Throne','Dangerously in Love','4:44'],carters,'Everything Is Love is their joint 2018 album. Watch the Throne is JAY-Z and Kanye West; 4:44 is a JAY-Z solo album.'),
 odd('Which song isn’t on Renaissance?',[(n,'Renaissance') for n in ['Break My Soul','Cuff It','Alien Superstar','Heated']],('Texas Hold ’Em','Cowboy Carter'),[renaissance,texas],'Texas Hold ’Em belongs to Cowboy Carter (2024). The other four are on Renaissance (2022).'),
 rank('Rank from newest to oldest',[('Renaissance',2022),('Lemonade',2016),('B’Day',2006),('Dangerously in Love',2003)],bey,'First releases of the original solo studio albums, not anniversary or deluxe editions.','Original solo albums · first release'),
 board('Seven solo studio albums · through 2022',bey7,[bey,renaissance],'All seven original solo studio albums through Renaissance in 2022. Excludes Destiny’s Child, THE CARTERS, live albums and soundtracks such as The Gift.')
],bey7+['Cowboy Carter','Everything Is Love','The Gift','Homecoming','Destiny Fulfilled','Survivor','4:44','Watch the Throne'],{'b day':'b day','bday':'b day','i am sasha fierce':'i am sasha fierce','self titled':'beyonce'},'All audio stays off the page; only factual titles and dates are used.')
beatles=src('beatles-catalog','https://www.thebeatles.com/albums','The Beatles · official album catalog','Use the official standardized studio catalog. The 1966–1970 set includes the 1967 Magical Mystery Tour album, not only its UK EP.')
revolver=src('revolver','https://www.thebeatles.com/revolver','The Beatles · Revolver','1966 original album; 14 songs in the standard program.')
pepper=src('pepper','https://www.thebeatles.com/sgt-peppers-lonely-hearts-club-band','The Beatles · Sgt. Pepper track listing','13 tracks, including the reprise as its own track.')
abbey=src('abbey','https://www.thebeatles.com/abbey-road','The Beatles · Abbey Road','Released September 26 1969. Standard album contains 17 listed songs, including Her Majesty.')
beatlessong=src('yellow-song','https://www.thebeatles.com/yellow-submarine-0','The Beatles · Yellow Submarine','Ringo Starr’s lead vocal; Revolver’s complete 14-song listing is also provided.')
beatles7=['Revolver','Sgt. Pepper’s Lonely Hearts Club Band','Magical Mystery Tour','The Beatles','Yellow Submarine','Abbey Road','Let It Be']
game('The Beatles · Studio Years','Music','Familiar members and album milestones, with no chart-territory trick.',[
 choice('Who sings lead on “Yellow Submarine”?','Ringo Starr',['John Lennon','Paul McCartney','George Harrison'],beatlessong,'Ringo Starr sings lead on the original Beatles recording of Yellow Submarine.'),
 choice('Which album ends with “Tomorrow Never Knows”?','Revolver',['Rubber Soul','Abbey Road','Let It Be'],[revolver,beatlessong],'Tomorrow Never Knows is the final track of the standard Revolver album.'),
 odd('Which wasn’t a member of the Beatles?',[(n,'Band member') for n in ['John Lennon','Paul McCartney','George Harrison','Ringo Starr']],('George Martin','Producer'),beatles,'George Martin produced the band’s records. He was not one of the four performing members, even though he is often called a fifth Beatle.'),
 rank('Rank from oldest to newest',[('Please Please Me',1963),('Rubber Soul',1965),('Sgt. Pepper’s Lonely Hearts Club Band',1967),('Abbey Road',1969)],beatles,'Original album release years. Recording order is not substituted for release order.','Original albums · first release'),
 board('Seven studio albums · 1966–1970',beatles7,beatles,'The complete 1966–1970 studio-album set in the band’s standardized official catalog, including the 1967 Magical Mystery Tour album. Yellow Submarine Songtrack (1999) is a different release.')
],beatles7+['Please Please Me','With the Beatles','A Hard Day’s Night','Beatles for Sale','Help!','Rubber Soul','Past Masters','1','Love','Yellow Submarine Songtrack'],{'white album':'the beatles','the white album':'the beatles','sgt pepper':'sgt pepper s lonely hearts club band','sergeant pepper':'sgt pepper s lonely hearts club band','sgt peppers':'sgt pepper s lonely hearts club band'},'Use the official worldwide catalog; do not call this a UK-only LP list.')
friends=src('friends','https://www.tbs.com/shows/friends','TBS · Friends','Licensed broadcaster’s premise identifies all six central friends by name.')
guitar=src('phoebe-guitar','https://www.youtube.com/watch?v=xLNJfAYgvkw','TBS · Phoebe teaches Joey guitar','Official licensed show clip; Phoebe’s instrument is an acoustic guitar.')
muriel=src('muriel','https://www.youtube.com/watch?v=XwFy5CUePwU','TBS · Friends middle names','Official licensed clip includes the spoken reveal of Chandler’s middle name Muriel; do not use unspoken draft-script middle names.')
friendsbirth=[]
for name in ['lisa-kudrow','courteney-cox','matt-leblanc','matthew-perry']:
 friendsbirth.append(src('birth-'+name,'https://www.biography.com/actors/'+name,'Biography · '+name.replace('-',' ').title(),'Birth year independently corroborated with encyclopedia/IMDb/AP reporting.'))
six=['Rachel Green','Monica Geller','Phoebe Buffay','Joey Tribbiani','Chandler Bing','Ross Geller']
game('Friends · Central Perk','TV','A deliberately easy comfort-TV edition.',[
 choice('Which instrument does Phoebe play?','Guitar',['Piano','Violin','Drums'],guitar,'Phoebe sings and plays acoustic guitar, including when she teaches Joey in Season 5.'),
 choice('What is Chandler’s middle name?','Muriel',['Michael','Marcel','Matthew'],muriel,'Muriel is explicitly revealed in the show. Matthew is the actor’s first name; Marcel is Ross’s monkey.'),
 odd('Which isn’t one of the six main friends?',[(n,'Main friend') for n in ['Rachel Green','Monica Geller','Phoebe Buffay','Joey Tribbiani']],('Gunther','Central Perk manager'),friends,'Gunther is a recurring Central Perk character. The central six are Rachel, Monica, Phoebe, Joey, Chandler and Ross.'),
 rank('Rank from oldest to youngest',[('Lisa Kudrow',1963),('Courteney Cox',1964),('Matt LeBlanc',1967),('Matthew Perry',1969)],friendsbirth,'Order the actors by birth year, not the fictional characters’ inconsistent ages. Values shown after submission are birth years.','Actors · birth year'),
 board('The six main Friends characters',six,friends,'The six central characters listed by the licensed broadcaster. First names are accepted; the actors’ names are not required.')
],six+['Gunther','Janice','Richard Burke','Mike Hannigan','Emily Waltham','Carol Willick','Susan Bunch','Marcel'],{n.split()[0].lower():re.sub(r'[^a-z0-9]+',' ',n.lower()).strip() for n in six},'Intentionally beginner-friendly; do not add apartment-number retcons or fictional birthday inconsistencies.')
office=src('office','https://www.peacocktv.com/stream-tv/the-office/characters','Peacock · The Office characters','Official character/cast guide. US version only.')
beets=src('beets','https://officeladies.com/transcript-ep-009-office-olympics','Office Ladies · Office Olympics','Jenna Fischer and Angela Kinsey confirm Dwight’s working beet farm and the show-bible reference.')
sabre=src('sabre','https://officeladies.com/transcript-ep-152-sabre','Office Ladies · Sabre','First-hand cast rewatch for the Sabre acquisition storyline; exact transcript URL checked before release.')
wallace=src('wallace','https://www.advisorengine.com/action-magazine/articles/15-questions-with-actor-andy-buckley','Andy Buckley interview','Actor identifies his character David Wallace as Dunder Mifflin’s CFO; corporate role differs from the Scranton branch staff.')
officebirth=[src('birth-steve','https://goldenglobes.com/person/steve-carell/','Golden Globes · Steve Carell','Born August 16 1962.'),src('birth-rainn','https://www.tvinsider.com/people/rainn-wilson/','TV Insider · Rainn Wilson','Born January 20 1966.'),src('birth-jenna','https://snapshot.apple.com/us/person/6621224663','Apple · Jenna Fischer','Born March 7 1974.'),src('birth-john','https://en.wikipedia.org/wiki/John_Krasinski','John Krasinski · corroborated biography','Born October 20 1979; corroborated by contemporaneous reporting.')]
office7=['Michael Scott','Dwight Schrute','Jim Halpert','Pam Beesly','Stanley Hudson','Angela Martin','Kevin Malone']
game('The Office · Scranton','TV','Paper-company trivia and a final board with seven specific character clues.',[
 choice('What does Dwight grow on his farm?','Beets',['Carrots','Potatoes','Corn'],beets,'Schrute Farms is a working beet farm. The source is the cast’s firsthand rewatch commentary.'),
 choice('Which company buys Dunder Mifflin in Season 6?','Sabre',['Staples','Prince Family Paper','Michael Scott Paper Company'],sabre,'Sabre purchases Dunder Mifflin during Season 6. All alternatives are companies referenced in the show.'),
 odd('Who works at corporate, not the Scranton branch?',[(n,'Scranton branch') for n in ['Michael Scott','Dwight Schrute','Jim Halpert','Pam Beesly']],('David Wallace','Corporate CFO'),[office,wallace],'David Wallace is the corporate CFO when introduced. The other four work at the Scranton branch. This is not a claim about every character’s job throughout all nine seasons.',context='Roles when introduced · US series'),
 rank('Rank from oldest to youngest',[('Steve Carell',1962),('Rainn Wilson',1966),('Jenna Fischer',1974),('John Krasinski',1979)],officebirth,'Order the actors by birth year, not Michael, Dwight, Pam and Jim’s fictional ages.','Actors · birth year'),
 board('Identify seven characters from their clues',office7,[office,beets], 'This is a clue board, not an arbitrary top-seven list of employees. Each hidden slot has one specific clue. Name any five of the seven matching characters.', ['World’s Best Boss mug','Beet farmer','Pam’s prank-loving partner','Receptionist turned salesperson','Crossword-loving salesman','Head of accounting','Spills a pot of chili'])
],office7+['Ryan Howard','Kelly Kapoor','Phyllis Vance','Toby Flenderson','Oscar Martinez','Darryl Philbin','Andy Bernard','Erin Hannon','Meredith Palmer','Creed Bratton','David Wallace','Jan Levinson'],{**{n.split()[0].lower():re.sub(r'[^a-z0-9]+',' ',n.lower()).strip() for n in office7},'pam beasley':'pam beesly','pam halpert':'pam beesly'},'The clue board explicitly identifies the selected seven; any unlisted employee is not automatically claimed to be outside an undefined top seven.')
kart=src('kart-courses','https://www.nintendo.com/ph/switch/aabp/course/index.html','Nintendo · Mario Kart 8 Deluxe courses','Official base-game course list by cup, including all eight Mushroom/Flower courses and four Star Cup courses.')
kartitems=src('kart-items','https://www.nintendo.com/jp/ichikara/aabpa/02_en.html','Nintendo · Mario Kart 8 Deluxe basics','200cc is the highest engine class; Super Horn can destroy a Spiny Shell. Rules for MK8 Deluxe, not Mario Kart World.')
karthistory=src('kart-history','https://www.nintendo.com/en-gb/News/2022/August/A-look-back-at-30-years-of-Mario-Kart-2258153.html','Nintendo · Mario Kart history','Original Japanese Super Mario Kart 1992; Double Dash 2003; Wii 2008; Deluxe 2017. First-release years, not regional arrival dates.')
courses=['Mario Kart Stadium','Water Park','Sweet Sweet Canyon','Thwomp Ruins','Mario Circuit','Toad Harbor','Twisted Mansion','Shy Guy Falls']
game('Mario Kart · On the Starting Grid','Games','A precise Mario Kart 8 Deluxe edition; no DLC unlock-count trap.',[
 choice('Which item can blast away a blue Spiny Shell?','Super Horn',['Coin','Green Shell','Banana'],kartitems,'The Super Horn’s blast can destroy an incoming Spiny Shell in Mario Kart 8 Deluxe. The other listed items cannot.'),
 choice('Which engine class is fastest?','200cc',['150cc','100cc','50cc'],kartitems,'200cc is faster than 150cc, 100cc and 50cc. Mirror is not a faster engine class.',context='Mario Kart 8 Deluxe'),
 odd('Which course isn’t in the Star Cup?',[(n,'Star Cup') for n in ['Sunshine Airport','Dolphin Shoals','Electrodrome','Mount Wario']],('Sweet Sweet Canyon','Mushroom Cup'),kart,'Sweet Sweet Canyon is in the Mushroom Cup. The other four make up the entire Star Cup.',context='Mario Kart 8 Deluxe · base game'),
 rank('Rank from oldest to newest',[('Super Mario Kart',1992),('Mario Kart: Double Dash!!',2003),('Mario Kart Wii',2008),('Mario Kart 8 Deluxe',2017)],karthistory,'First release years. The original Wii U Mario Kart 8 (2014) is not the Switch Deluxe release (2017).','Games · first release'),
 board('Eight courses · Mushroom and Flower Cups',courses,kart,'The complete eight-course set from these two base-game cups. Retro Mario Circuit variants from other cups are distinct courses and do not count.')
],courses+['Sunshine Airport','Dolphin Shoals','Electrodrome','Mount Wario','Cloudtop Cruise','Bone-Dry Dunes','Bowser’s Castle','Rainbow Road','Moo Moo Meadows','Toad’s Turnpike','N64 Rainbow Road','Excitebike Arena','GCN Baby Park','Big Blue','Mute City','Yoshi Valley'],{'toad harbour':'toad harbor'},'No character-count question: that number changed with Booster Course Pass content.')
# Research refinements: replace broken/deep links and diversify ranking mechanics.
SOURCES['fluffy']['url']='https://www.harrypotter.com/fact-file/characters-and-pets/fluffy-fact-file'
SOURCES['sabre']['url']='https://officeladies.com/transcript-ep-121-the-manager-and-the-salesman'
SOURCES['sabre']['label']='Office Ladies · The Manager and the Salesman'
SOURCES['sabre']['verification']='Cast rewatch of the introduction of Sabre’s Jo Bennett after the acquisition; no guessed transcript URL.'
SOURCES['kart-history']['url']='https://www.nintendo.com/jp/character/mario/en/history/index.html'
SOURCES['friends']['url']='https://dejavu.tbs.com/shows/friends'
SOURCES['space-stone']['url']='https://consumercare.hasbro.com/en-us/product/marvel-legends-tesseract-electronic-role-play-accessory-with-light-fx-marvel-studios-loki-roleplay-item-and-figure/0D42F678-702E-4874-857A-DA7D3D7F30E9'
SOURCES['space-stone']['label']='Hasbro · licensed Marvel Tesseract'
# Disney’s generic movie pages currently disagree with the original-release runtimes.
# Cite the explicit original-film D23 records instead; never silently mix versions.
SOURCES['runtime-toy-story']['url']='https://d23.com/a-to-z/toy-story-film/'
SOURCES['runtime-monsters-inc']['url']='https://d23.com/a-to-z/monsters-inc/'
SOURCES['runtime-finding-nemo']['url']='https://d23.com/a-to-z/finding-nemo-film/finding-nemo/'
SOURCES['runtime-the-incredibles']['url']='https://catalog.afi.com/Catalog/moviedetails/54376'
for k in pixarruntime:SOURCES[k]['label']='Original-film record · '+k.removeprefix('runtime-').replace('-',' ').title();SOURCES[k]['verification']='Original theatrical running time, including credits. Do not substitute current streaming-page metadata.'
q=GAMES[1]['questions'][0];q['detail']='Original theatrical running times in the cited D23/AFI records: 81, 92, 100 and 115 minutes. Current streaming-page metadata can differ, so it is not mixed into this set.';q['questionNote']='Original theatrical versions'
ships=[]
for key,url,name,value in [('destroyer','imperial-star-destroyer','Imperial Star Destroyer','1,600.0'),('falcon','Millennium-Falcon','Millennium Falcon','34.8'),('xwing','x-wing-Starfighter','X-wing Starfighter','13.4'),('tie','tie-fighter','TIE Fighter','9.0')]:
 ships.append(src('ship-'+key,'https://www.starwars.com/databank/'+url,'Lucasfilm · '+name,'Current Databank length in metres, displayed to one decimal. Falcon raw 34.75; TIE raw 8.99. Do not use old role-playing-game figures or mix X-wing variants.'))
GAMES[3]['questions'][3]=rank('Rank from longest to shortest',[('Imperial Star Destroyer','1,600.0'),('Millennium Falcon','34.8'),('X-wing Starfighter','13.4'),('TIE Fighter','9.0')],ships,'Current official Databank lengths in metres, rounded to one decimal. The X-wing profile is 13.4 m; old game references and other X-wing variants have different figures.','Spacecraft length · metres')
films=[src('iron-man-runtime','https://catalog.afi.com/Film/55497-IRON-MAN','AFI · Iron Man','Original film running time: 126 minutes.'),src('thor-runtime','https://sede.mcu.gob.es/CatalogoICAA/es-es/Peliculas/Detalle?Pelicula=237310&q=true','Spanish film register · Thor','Official classification record: 115 minutes.'),src('hulk-runtime','https://catalog.afi.com/Catalog/moviedetails/64673','AFI · The Incredible Hulk','Original film running time: 112 minutes.')]
GAMES[4]['questions'][3]=rank('Rank from longest to shortest',[('The Avengers',143),('Iron Man',126),('Thor',115),('The Incredible Hulk',112)],[avengers,*films],'Full original-film running times, including credits. Avengers is the longest of this set.','Original films · runtime in minutes')
GAMES[7]['questions'][3]=rank('Rank from longest to shortest',[("Virgo’s Groove",'6:08'),('Break My Soul','4:38'),('Cuff It','3:45'),('Energy','1:56')],renaissance,'Original Renaissance album recordings, not remixes, live versions or music videos. Durations are minutes:seconds in the licensed Apple Music metadata.','Renaissance · song length')
lettracks=src('let-it-be-tracks','https://usastore.thebeatles.com/products/let-it-be-cd','The Beatles · standard Let It Be CD','Official store lists the 12-track standard program, not the super deluxe session discs.')
GAMES[8]['questions'][3]=rank('Rank from most tracks to fewest',[('Abbey Road',17),('Revolver',14),("Sgt. Pepper’s Lonely Hearts Club Band",13),('Let It Be',12)],[abbey,revolver,pepper,lettracks],'Standard original album programs. Her Majesty counts on Abbey Road, and Sgt. Pepper’s reprise is its own track. No deluxe bonus recordings.','Standard albums · track count')
SOURCES['texas-hold-em']['url']='https://music.apple.com/us/album/texas-hold-em/1738370746'
SOURCES['texas-hold-em']['label']='Apple Music · Cowboy Carter'
SOURCES['texas-hold-em']['verification']='Licensed full Cowboy Carter tracklist includes Texas Hold ’Em.'
martin=src('george-martin','https://www.televisionacademy.com/bios/george-martin','Television Academy · George Martin','Producer and arranger for the Beatles, not a band member.')
GAMES[8]['questions'][2]['sourceKeys']=[beatles,martin]
droidkeys=[]
for slug in ['r2-d2','c-3po','bb-8','k-2so','chewbacca']:
 droidkeys.append(src('databank-'+slug,'https://www.starwars.com/databank/'+slug,'Lucasfilm · '+slug.upper(),'Individual canonical character entry; droids versus Wookiee classification.'))
GAMES[3]['questions'][2]['sourceKeys']=droidkeys
# Build the suggestion catalog from the complete English species endpoint, with
# familiar curated spellings kept alongside the machine-readable labels.
if (BASE/'pokemon-names.json').exists():GAMES[0]['guessNames']=sorted(set(GAMES[0]['guessNames']+json.loads((BASE/'pokemon-names.json').read_text())))
GAMES[3]['aliases'].update({'anh':'a new hope','esb':'the empire strikes back','rotj':'return of the jedi','tfa':'the force awakens','tlj':'the last jedi','tros':'the rise of skywalker'})
GAMES[4]['aliases'].update({'ironman':'iron man','blackwidow':'black widow','cap':'captain america'})
SOURCES['databank-k-2so']['url']='https://www.starwars.com/databank/k-2so-kay-tuesso'
SOURCES['swift-red']['verification']='Original 2012 Red tracklist contains All Too Well. Platform metadata has a January 1 placeholder date; only the release year is used.'
# Dedicated release records support all four Mario Kart years; the history
# hub alone loads part of its timeline in JavaScript.
kartdates=[src('kart-original','https://www.nintendo.co.jp/clvs/manuals/common/pdf/CLV-P-SAAFE.pdf','Nintendo · Super Mario Kart manual','Original game copyright 1992; release year independently checked against Nintendo’s documented series chronology.'),src('kart-double-dash','https://www.nintendo.com/jp/character/mario/en/history/kart_double_dash/index.html','Nintendo · Double Dash history','First Japanese release November 7 2003.'),src('kart-wii','https://www.nintendo.com/en-gb/Games/Wii/Mario-Kart-Wii-281848.html','Nintendo · Mario Kart Wii','2008 regional release record; all first-release territories are in 2008.'),src('kart-deluxe','https://www.nintendo.com/jp/character/mario/en/history/kart8_dx/index.html','Nintendo · Mario Kart 8 Deluxe history','First release April 28 2017; distinct from Wii U’s 2014 original.')]
GAMES[11]['questions'][3]['sourceKeys']=kartdates
chili=src('office-chili','https://officeladies.com/transcript-ep-102-casual-friday-with-brian-baumgartner','Office Ladies · Kevin’s chili','Firsthand cast/actor discussion of Kevin’s chili spill in Casual Friday.')
GAMES[10]['questions'][4]['sourceKeys'].append(chili)
from editorial_pass import revise
revise(GAMES,SOURCES,src,choice,odd,rank,board)
from upcoming_pass import revise as revise_upcoming
revise_upcoming(GAMES,SOURCES,src,choice,odd,rank,board)
# Keep citations consistent after URL repairs.
for g in GAMES:
 for q in g['questions']:
  keys=q['sourceKeys'];q['source']=SOURCES[keys[0]]['url'];q['attribution']=SOURCES[keys[0]]['label'];q['additionalSources']=[dict(url=SOURCES[k]['url'],label=SOURCES[k]['label']) for k in keys[1:]]
# Use the shared browser normalization contract for canonical alias targets.
def normalize(value):
 value=''.join(c for c in unicodedata.normalize('NFKD',value.lower()) if not unicodedata.combining(c)).replace('’','').replace("'",'')
 return re.sub(r'^(the |most )','',re.sub(r'[^a-z0-9]+',' ',value).strip())
for g in GAMES:
 compact={normalize(n).replace(' ',''):normalize(n) for n in g['guessNames']}
 aliases={}
 for alias,target in g['aliases'].items():
  normalized=normalize(target);resolved=compact.get(normalized.replace(' ',''),normalized);aliases[normalize(alias)]=resolved
 g['aliases']=aliases
for name in books:GAMES[5]['aliases'][normalize('Harry Potter and the '+name)]=normalize(name)
for name in ['Sorcerer’s Stone','The Sorcerer’s Stone','Harry Potter and the Sorcerer’s Stone']:GAMES[5]['aliases'][normalize(name)]=normalize(books[0])
BASE.mkdir(exist_ok=True)
(BASE/'editions.json').write_text(json.dumps(GAMES,ensure_ascii=False,indent=2)+'\n');(BASE/'sources.json').write_text(json.dumps(SOURCES,ensure_ascii=False,indent=2)+'\n')
print('Curated',len(GAMES),'editions,',sum(len(g['questions']) for g in GAMES),'rounds,',len(SOURCES),'source records.')
