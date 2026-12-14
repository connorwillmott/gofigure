#!/usr/bin/env python3
"""Build/replay thirty MLB dailies from frozen official, team-scoped observations.

Network is deliberately separate: snapshots retain the exact public request and
response digest. Rebuilding/checking never depends on a changing live API.
"""
import argparse, collections, datetime as dt, gzip, hashlib, json, math, pathlib, random, statistics, unicodedata
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE=ROOT/'content/mlb'
OUT=ROOT/'dist/mlb'
START=dt.date(2026,12,6)
METRICS={
 'homeRuns':('Home runs','hitting'), 'doubles':('Doubles','hitting'), 'triples':('Triples','hitting'),
 'stolenBases':('Stolen bases','hitting'), 'baseOnBalls':('Walks','hitting'), 'hits':('Hits','hitting'),
 'runs':('Runs scored','hitting'), 'rbi':('RBIs','hitting'), 'strikeOuts':('Strikeouts','hitting'),
 'totalBases':('Total bases','hitting'), 'avg':('Batting average','hitting'),
 'p_wins':('Wins','pitching'), 'p_losses':('Losses','pitching'), 'p_saves':('Saves','pitching'),
 'p_gamesStarted':('Starts','pitching'), 'p_strikeOuts':('Strikeouts','pitching'),
 'p_inningsPitched':('Innings pitched','pitching'), 'p_era':('ERA','pitching'),
 'p_gamesPlayed':('Pitching appearances','pitching'),
 'p_baseOnBalls':('Walks issued','pitching'), 'p_hits':('Hits allowed','pitching'),
 'p_homeRuns':('Home runs allowed','pitching'), 'p_earnedRuns':('Earned runs allowed','pitching'),
}
# Alternates years, team celebrations, hitting and pitching boards; no adjacent
# theme shares a year. Team-day open boards use that club's stats, not career or
# full-season totals of traded players. The other rounds explicitly name MLB.
DAYS=[
 ('The 2026 season',2026,None,'homeRuns'),
 ('Red Sox, 2004',2004,111,'hits'),
 ('The summer of 2001',2001,None,'baseOnBalls'),
 ('The 2024 season',2024,None,'stolenBases'),
 ('Cubs, 2016',2016,112,'rbi'),
 ('Back to 1990',1990,None,'stolenBases'),
 ('The 2022 season',2022,None,'p_strikeOuts'),
 ('Yankees, 2009',2009,147,'runs'),
 ('Back to 1995',1995,None,'avg'),
 ('The 2018 season',2018,None,'hits'),
 ('Dodgers, 2020',2020,119,'totalBases'),
 ('The summer of 1998',1998,None,'homeRuns'),
 ('The 2025 season',2025,None,'rbi'),
 ('Braves, 2021',2021,144,'homeRuns'),
 ('Astros, 2017',2017,117,'hits'),
 ('The 2023 season',2023,None,'p_saves'),
 ('Giants, 2014',2014,137,'runs'),
 ('Back to 1993',1993,None,'hits'),
 ('The 2016 season',2016,None,'doubles'),
 ('Royals, 2015',2015,118,'hits'),
 ('Back to 2002',2002,None,'p_strikeOuts'),
 ('The 2019 season',2019,None,'runs'),
 ('Phillies, 2008',2008,143,'homeRuns'),
 ('Back to 1984',1984,None,'hits'),
 ('The 2021 season',2021,None,'totalBases'),
 ('Rangers, 2023',2023,140,'rbi'),
 ('Back to 1989',1989,None,'homeRuns'),
 ('White Sox, 2005',2005,145,'hits'),
 ('The 2017 season',2017,None,'avg'),
 ('Back to 1986',1986,None,'p_strikeOuts'),
]
TEAMS={111:'Red Sox',112:'Cubs',147:'Yankees',119:'Dodgers',144:'Braves',117:'Astros',137:'Giants',118:'Royals',143:'Phillies',140:'Rangers',145:'White Sox'}
# An editorial recognition pool, not an eligibility filter: source records still
# determine values and every board member. Favors stars while keeping useful
# middle/lower examples that separate competing statistics.
FAMILIAR='''Aaron Rowand|Juan Uribe|Tadahito Iguchi|Melky Cabrera|Nick Swisher|Shohei Ohtani|Aaron Judge|Juan Soto|Mookie Betts|Freddie Freeman|Bryce Harper|Mike Trout|Ronald Acuña Jr.|José Ramírez|Vladimir Guerrero Jr.|Bobby Witt Jr.|Fernando Tatis Jr.|Manny Machado|Gunnar Henderson|Francisco Lindor|Pete Alonso|Kyle Schwarber|Corey Seager|Marcus Semien|Trea Turner|Paul Goldschmidt|Nolan Arenado|Yordan Alvarez|Rafael Devers|José Altuve|Alex Bregman|Carlos Correa|Carlos Beltrán|Miguel Cabrera|Albert Pujols|David Ortiz|Manny Ramirez|Derek Jeter|Alex Rodriguez|Robinson Canó|Mark Teixeira|Ichiro Suzuki|Ken Griffey Jr.|Barry Bonds|Sammy Sosa|Mark McGwire|Frank Thomas|Jim Thome|Manny Ramírez|Chipper Jones|Andruw Jones|Vladimir Guerrero|Adrián Beltré|Adrian Beltre|Gary Sheffield|Larry Walker|Todd Helton|Craig Biggio|Jeff Bagwell|Mike Piazza|Iván Rodríguez|Ivan Rodriguez|Roberto Alomar|Cal Ripken Jr.|Rickey Henderson|Tony Gwynn|Wade Boggs|Tim Raines|Ryne Sandberg|Ozzie Smith|George Brett|Don Mattingly|Darryl Strawberry|Kirby Puckett|Dale Murphy|Jose Canseco|José Canseco|Ruben Sierra|Rubén Sierra|Cecil Fielder|Prince Fielder|Ryan Howard|Chase Utley|Jimmy Rollins|Dustin Pedroia|Kevin Youkilis|Jacoby Ellsbury|Johnny Damon|Jason Varitek|Jorge Posada|Bernie Williams|Hideki Matsui|Brett Gardner|Anthony Rizzo|Kris Bryant|Javier Báez|Javier Baez|Ben Zobrist|Jason Heyward|Buster Posey|Hunter Pence|Pablo Sandoval|Brandon Crawford|Brandon Belt|Alex Gordon|Eric Hosmer|Lorenzo Cain|Salvador Perez|Salvador Pérez|Alcides Escobar|Michael Brantley|Andrew McCutchen|Joey Votto|Ryan Braun|Christian Yelich|Giancarlo Stanton|Giancarlo Stanton|Josh Donaldson|Edwin Encarnación|Nelson Cruz|José Bautista|Jose Bautista|Troy Tulowitzki|Evan Longoria|Carl Crawford|B.J. Upton|B.J. Upton Jr.|Hanley Ramírez|Hanley Ramirez|Adrian Gonzalez|Adrián González|Matt Kemp|Andre Ethier|Yasiel Puig|Shane Victorino|Jayson Werth|David Wright|Jose Reyes|José Reyes|Carlos Delgado|Carlos González|Justin Morneau|Joe Mauer|Torii Hunter|Jason Giambi|Carlos Lee|Magglio Ordóñez|Magglio Ordonez|Paul Konerko|Jermaine Dye|Scott Podsednik|A.J. Pierzynski|Luis Robert Jr.|Andrew Vaughn|Tim Anderson|Luis Arraez|Luis Arráez|Steven Kwan|Julio Rodríguez|Julio Rodriguez|Cal Raleigh|Ketel Marte|Corbin Carroll|Jazz Chisholm Jr.|Elly De La Cruz|Jarren Duran|Jackson Chourio|Jackson Merrill|Pete Crow-Armstrong|Kyle Tucker|William Contreras|Willson Contreras|Adley Rutschman|Will Smith|J.T. Realmuto|Matt Olson|Austin Riley|Marcell Ozuna|Ozzie Albies|Dansby Swanson|Spencer Torkelson|Riley Greene|Adolis García|Adolis Garcia|Josh Jung|Wyatt Langford|Nathaniel Lowe|Jonah Heim|Josh Hamilton|Michael Young|Ian Kinsler|Adrian Beltre|Mitch Moreland|Josh Reddick|George Springer|Yuli Gurriel|Evan Gattis|Carlos Gomez|Carlos Gómez|Cody Bellinger|Max Muncy|Justin Turner|Joc Pederson|Chris Taylor|A.J. Pollock|Enrique Hernández|Enrique Hernandez|Tommy Edman|Teoscar Hernández|Teoscar Hernandez|Eddie Murray|Andre Dawson|Will Clark|Willie McGee|Keith Hernandez|Gary Carter|Lenny Dykstra|Mookie Wilson|Howard Johnson|Wally Backman|Ray Knight|Darren Daulton|Fred McGriff|Joe Carter|John Olerud|Devon White|Paul Molitor|Dave Winfield|Roberto Alomar|Benito Santiago|Kevin Mitchell|Kevin McReynolds|Bobby Bonilla|Andy Van Slyke|Kirk Gibson|Alan Trammell|Lou Whitaker|Lance Parrish|Chet Lemon|Kirk Gibson|Cecil Cooper|Robin Yount|Dave Parker|Tony Peña|Tony Pena|Eric Davis|Chris Sabo|Barry Larkin|Paul O'Neill|Hal Morris|Billy Hatcher|Rob Dibble|Randy Myers|Norm Charlton|Tom Browning|Randy Johnson|Pedro Martinez|Pedro Martínez|Roger Clemens|Greg Maddux|Tom Glavine|John Smoltz|Curt Schilling|Mike Mussina|Kevin Brown|David Cone|David Wells|Andy Pettitte|Johan Santana|Roy Halladay|CC Sabathia|C.C. Sabathia|Cliff Lee|Roy Oswalt|Jake Peavy|Justin Verlander|Max Scherzer|Clayton Kershaw|Zack Greinke|Madison Bumgarner|Tim Lincecum|Matt Cain|Chris Sale|David Price|Felix Hernandez|Félix Hernández|Jacob deGrom|Gerrit Cole|Stephen Strasburg|Trevor Bauer|Blake Snell|Shane Bieber|Shane McClanahan|Spencer Strider|Corbin Burnes|Zack Wheeler|Aaron Nola|Sonny Gray|Luis Castillo|Framber Valdez|Max Fried|Dylan Cease|Logan Webb|Logan Gilbert|George Kirby|Paul Skenes|Tarik Skubal|Garrett Crochet|Hunter Greene|Yoshinobu Yamamoto|Roki Sasaki|Mariano Rivera|Trevor Hoffman|Billy Wagner|Francisco Rodríguez|Francisco Rodriguez|Jonathan Papelbon|Joe Nathan|Craig Kimbrel|Kenley Jansen|Aroldis Chapman|Josh Hader|Edwin Díaz|Edwin Diaz|Emmanuel Clase|Devin Williams|Ryan Helsley|Félix Bautista|Felix Bautista|Mason Miller|Raisel Iglesias|Robert Suárez|Robert Suarez|Carlos Rodón|Carlos Rodon|Michael Wacha|Nathan Eovaldi|José Berríos|Jose Berrios|Lance Lynn|Jon Lester|John Lackey|Josh Beckett|Derek Lowe|Tim Wakefield|Bronson Arroyo|Keith Foulke|Mike Timlin|Alan Embree|Daisuke Matsuzaka|Hideki Okajima|Matt Garza|Kyle Hendricks|Jake Arrieta|Lance McCullers Jr.|Dallas Keuchel|Charlie Morton|Brad Peacock|Joe Musgrove|Lucas Giolito|Dallas Braden|Mark Buehrle|Mark Mulder|Barry Zito|Tim Hudson|Bartolo Colon|Bartolo Colón|Bret Saberhagen|Dwight Gooden|Ron Darling|Bob Ojeda|Sid Fernandez|Sid Fernández|Jesse Orosco|Roger McDowell|Jack Morris|Dan Petry|Willie Hernandez|Willie Hernández|Dan Quisenberry|Dennis Eckersley|Dave Stewart|Bob Welch|Mike Moore|Dave Stieb|Jimmy Key|Jack McDowell|Jim Abbott|Chuck Finley|Kevin Appier|David Justice|Mo Vaughn|Matt Williams|Shawn Green|Jim Edmonds|Tim Salmon|Garret Anderson|Troy Glaus|Darin Erstad|Adam Kennedy|David Eckstein|Bengie Molina|John Valentin|Trot Nixon|Bill Mueller|Orlando Cabrera|Mark Bellhorn'''
def norm(s):return ''.join(c for c in unicodedata.normalize('NFKD',s.lower())if not unicodedata.combining(c)).replace("'",'').replace('.','').replace('’','')
KNOWN={norm(n)for n in FAMILIAR.split('|')}
FAMILIAR_IDS={'hitting':set(),'pitching':set()}
def familiar(r,group):return r['id']in FAMILIAR_IDS[group]

def read_bank():
 if (SOURCE/'observations.json.gz').exists():return json.loads(gzip.decompress((SOURCE/'observations.json.gz').read_bytes()))
 metadata=json.loads((SOURCE/'sources.json').read_text());metadata['queries']={}
 for f in sorted((SOURCE/'observations').glob('*.json.gz')):metadata['queries'].update(json.loads(gzip.decompress(f.read_bytes())))
 return metadata

def field(metric):return metric.removeprefix('p_')
def number(record,metric):
 v=record['stats'].get(field(metric),'0')
 if metric=='p_inningsPitched':
  whole,_,outs=str(v).partition('.');return int(whole)*3+int(outs or 0)
 try:return float(v)
 except ValueError:return math.inf

def shown(record,metric):
 v=record['stats'].get(field(metric),'0')
 if metric=='p_inningsPitched':return str(v)
 if metric in ('avg',):return f'{float(v):.3f}'[1:]
 if metric=='p_era':return f'{float(v):.2f}'
 return f'{int(float(v)):,}'

def query_key(year,metric,team=None):return f'{METRICS[metric][1]}-{year}'+(f'-team-{team}'if team else '')
def eligible(records,metric,year,for_board=False):
 # Counting-stat boards include all MLB appearances. Rate comparisons require
 # normal full-season qualification (3.1 PA per team game or one IP per game).
 if metric=='avg':return [r for r in records if float(r['stats'].get('plateAppearances',0)) >= (186 if year==2020 else 447 if year==1995 else 502)]
 if metric=='p_era':return [r for r in records if number(r,'p_inningsPitched') >= (60 if year==2020 else 162)*3]
 return [r for r in records if number(r,metric)>0]if for_board else records

def context(year,team=None):return f'{TEAMS[team] if team else "MLB"} · {year} regular season'
def make_question(bank,year,metric,records,kind,team=None):
 key=query_key(year,metric,team);title=METRICS[metric][0]
 q={'type':kind,'answer':title,'rows':[['',r['name'],shown(r,metric)]for r in records], 'year':year,'source':bank['queries'][key]['url'],'attribution':'MLB Stats API','detail':context(year,team),'questionNote':context(year,team),'options':[],
 'sourceQuery':key,'statKey':metric,'playerIds':[r['id']for r in records]}
 if metric=='avg':q['detail']+=' · at least '+('186'if year==2020 else '447'if year==1995 else '502')+' plate appearances'
 if metric=='p_era':q['detail']+=' · at least '+('60'if year==2020 else '162')+' innings'
 if metric=='p_inningsPitched':q['detail']+=' · .1 and .2 mean one and two outs'
 definitions={'totalBases':'A single counts one base, a double two, a triple three and a home run four.', 'rbi':'Runs a hitter brings home, usually with a hit, walk or sacrifice.', 'p_era':'Earned runs allowed per nine innings; lower is better.', 'baseOnBalls':'Times a hitter reaches first base on four balls.', 'p_baseOnBalls':'Batters sent to first base on four balls.', 'p_saves':'Games finished by protecting a lead in a qualifying relief appearance.'}
 if metric in definitions:q['detail']+=' · '+definitions[metric]
 if not team:q['questionNote']=('Pitchers'if METRICS[metric][1]=='pitching'else 'Hitters')+f' · {year} regular season'
 if team:q['detail']+=' · Stats with this club only; other teams are excluded.'
 if team:q['teamsByPlayer']={r['name']:[{'name':TEAMS[team],'logo':f'/mlb/logos/{team}.svg'}]for r in records}
 return q

def pool(bank,year,metric,team=None):return bank['queries'][query_key(year,metric,team)]['records']
def select_mc(bank,year,metric,options,seed,excluded,team=None,count=4):
 rng=random.Random(seed);cohort=eligible(pool(bank,year,metric,team),metric,year)
 candidates=[r for r in cohort if familiar(r,METRICS[metric][1])and number(r,metric)>0 and r['name']not in excluded]
 # Avoid implying a whole season from a cameo and prefer meaningful counts.
 if METRICS[metric][1]=='hitting':candidates=[r for r in candidates if r['stats'].get('plateAppearances',0)>=(100 if year==2020 else 200 if team else 350 if year==1995 else 450)]
 if METRICS[metric][1]=='pitching':candidates=[r for r in candidates if number(r,'p_inningsPitched')>=(20 if year==2020 else 40)*3]
 if len(candidates)<count:candidates=[r for r in cohort if familiar(r,METRICS[metric][1])and number(r,metric)>0]
 cap=65 if metric in ['homeRuns','stolenBases','doubles','baseOnBalls']else 180 if metric in ['hits','rbi','runs','strikeOuts']else 41 if metric=='p_saves'else 35 if metric in ['p_wins','p_gamesStarted','p_losses']else float('inf')
 candidates=[r for r in candidates if number(r,metric)<=cap]
 count=min(count,len(candidates))
 assert count>=3,(year,metric,team,len(candidates))
 best=None
 for _ in range(1200):
  rows=rng.sample(candidates,count);values=[number(r,metric)for r in rows];spread=max(values)-min(values)
  if not spread:continue
  # Different answers must be distinguishable by player patterns, not by an
  # impossible magnitude. Retain actual alternative values for independent audit.
  plausibility=0;contrast=0
  for alt in options:
   av=[number(r,alt)for r in rows]
   med=statistics.median(values);am=statistics.median(av)
   ratio=(am+1)/(med+1)
   plausibility+=max(0,1-abs(math.log(max(.01,ratio)))/2)
   # Reward a different leading player and a different lowest player.
   contrast+=int(av.index(max(av))!=values.index(max(values)))+int(av.index(min(av))!=values.index(min(values)))
   ratios=[(v+1)/(a+1)for v,a in zip(values,av)];contrast+=min(2,math.log(max(ratios)/min(ratios)))
  score=plausibility*3+contrast+min(2,spread/max(1,statistics.mean(values))) - sum(r['name']in excluded for r in rows)*3
  if best is None or score>best[0]:best=(score,rows)
 rows=sorted(best[1],key=lambda r:-number(r,metric));q=make_question(bank,year,metric,rows,'choice',team)
 q['options']=[METRICS[k][0]for k in [metric,*options]]
 assert len(set(q['options']))==4
 q['alternativeStats']={k:[r['stats'].get(field(k),0)for r in rows]for k in options}
 return q

def select_ordered(bank,year,metric,seed,excluded,count):
 rng=random.Random(seed);all_records=eligible(pool(bank,year,metric),metric,year)
 records=[r for r in all_records if familiar(r,METRICS[metric][1])and r['name']not in excluded and r['name']!='Will Smith' and number(r,metric)>0]
 if METRICS[metric][1]=='hitting':records=[r for r in records if r['stats'].get('plateAppearances',0)>=(186 if year==2020 else 400)]
 # Star pitchers with meaningful workload; no position-player relief cameos.
 if metric.startswith('p_'):records=[r for r in records if number(r,'p_inningsPitched') >= (15 if year==2020 else 40)*3]
 best=None
 for _ in range(900):
  sample=sorted(rng.sample(records,count),key=lambda r:-number(r,metric));v=[number(r,metric)for r in sample]
  if len(set(v))!=count:continue
  gaps=[(a-b)/max(1,a)for a,b in zip(v,v[1:])];score=min(gaps)*5+sum(min(.6,g)for g in gaps)
  if metric=='p_era':score-=max(0,max(v)-6)*2
  if best is None or score>best[0]:best=(score,sample)
 assert best,(year,metric,count)
 return best[1]

def build(bank):
 games=[];review=[];team_index=0
 team_records=json.loads((SOURCE/'player-teams.json').read_text());team_logos=json.loads((SOURCE/'team-logo-sources.json').read_text())
 for key,q in bank['queries'].items():
  group=key.split('-')[0]
  for r in q['records']:
   st=r['stats']
   qualifies=st.get('plateAppearances',0)>=400 if group=='hitting' else st.get('strikeOuts',0)>=120 or st.get('saves',0)>=20
   if norm(r['name'])in KNOWN and qualifies:FAMILIAR_IDS[group].add(r['id'])
 # Correct answers vary independently; not just home runs and RBIs.
 low=['homeRuns','stolenBases','doubles','baseOnBalls'];mid=['hits','rbi','runs','strikeOuts'];pitch=['p_wins','p_saves','p_gamesStarted','p_losses']
 for i,(theme,year,team,board_metric)in enumerate(DAYS,1):
  board_pool=eligible(pool(bank,year,board_metric,team),board_metric,year,True)
  board_pool=sorted(board_pool,key=lambda r:(-number(r,board_metric),r['name']))
  # Include every tie at the boundary. Pick the largest complete top 7–10,
  # never a silently truncated tie or sampled sequence of ranks.
  limit=next((n for n in range(7,min(10,len(board_pool))+1)if n==len(board_pool)or number(board_pool[n-1],board_metric)>number(board_pool[n],board_metric)),None)
  assert limit,(theme,board_metric)
  board_rows=board_pool[:limit];board_names={r['name']for r in board_rows};used=set()
  m1={147:'homeRuns',119:'stolenBases',145:'stolenBases'}.get(team,low[(i-1)%4])
  if m1==board_metric:m1=low[i%4]
  o1=[m for m in low if m!=m1]
  # The team-themed first comparison has three familiar hitters. Its board
  # then supplies at least four genuinely new names, with no copy-to-win path.
  q1=select_mc(bank,year,m1,o1,i*11,set(),team,count=3 if team else 4)
  curated={112:['Kris Bryant','Anthony Rizzo','Jason Heyward'],147:['Mark Teixeira','Johnny Damon','Brett Gardner'],119:['Mookie Betts','Cody Bellinger','Corey Seager'],145:['Scott Podsednik','Aaron Rowand','Jermaine Dye']}.get(team)
  if curated:
   lookup={r['name']:r for r in pool(bank,year,m1,team)};rows=sorted([lookup[n]for n in curated],key=lambda r:-number(r,m1));q1=make_question(bank,year,m1,rows,'choice',team);q1['options']=[METRICS[m][0]for m in [m1,*o1]];q1['alternativeStats']={m:[r['stats'][field(m)]for r in rows]for m in o1}
  used.update(r[1]for r in q1['rows'])
  m2=['p_saves','p_wins','p_baseOnBalls','p_gamesStarted','p_losses','p_homeRuns','p_hits','p_earnedRuns','p_saves','p_baseOnBalls','p_gamesStarted'][team_index]if team else mid[(i-1)%4]
  if m2==board_metric:m2=mid[i%4]
  family=['p_saves','p_wins','p_baseOnBalls','p_earnedRuns']if m2=='p_saves'else pitch if m2 in pitch else ['p_baseOnBalls','p_hits','p_strikeOuts','p_earnedRuns']if m2.startswith('p_')and m2!='p_homeRuns'else ['p_homeRuns','p_wins','p_losses','p_saves']if m2=='p_homeRuns'else mid
  o2=[m for m in family if m!=m2]
  q2=select_mc(bank,year,m2,o2,i*13,board_names|used);used.update(r[1]for r in q2['rows'])
  odd_metric={3:'homeRuns',4:'hits',6:'p_wins',7:'stolenBases',10:'homeRuns',12:'stolenBases',13:'p_wins',15:'stolenBases',16:'avg',17:'p_gamesPlayed',19:'homeRuns',21:'stolenBases',22:'p_gamesStarted',24:'doubles',25:'stolenBases',27:'p_wins',28:'homeRuns',30:'hits'}.get(i,['p_strikeOuts','p_inningsPitched','p_era'][i%3])
  if odd_metric==board_metric:odd_metric='p_inningsPitched'
  odd_rows=select_ordered(bank,year,odd_metric,i*17,used|board_names,6)
  q3=make_question(bank,year,odd_metric,odd_rows[:5],'odd-one-out');r=odd_rows[-1]
  if odd_metric in ('p_era','avg'):q3['oddPrompt']='Who had the lowest?'
  q3['oddThreshold']=shown(odd_rows[-2],odd_metric);q3['oddOut']={'country':r['name'],'flag':'','value':shown(r,odd_metric),'rank':6};q3['oddPlayerId']=r['id'];q3['entityPlural']='players'
  used.update(r['name']for r in odd_rows)
  rank_metric=['avg','p_strikeOuts','p_inningsPitched','hits','p_wins','homeRuns'][i%6]
  if team:
   rank_metric=['p_strikeOuts','p_inningsPitched','p_wins','p_gamesPlayed'][team_index%4];team_index+=1
  if rank_metric in (board_metric,odd_metric,m1,m2):rank_metric=next(m for m in (['p_gamesPlayed','p_wins','p_strikeOuts','p_inningsPitched']if team else ['totalBases','p_gamesPlayed','avg','p_wins'])if m not in (board_metric,odd_metric,m1,m2))
  rank_rows=select_ordered(bank,year,rank_metric,i*19,used|board_names,4)
  q4=make_question(bank,year,rank_metric,rank_rows,'ranking');q4['order']=list(range(4));q4['rankingTitle']=METRICS[rank_metric][0]+' · '+str(year)+' regular season'
  # Detail/units remain available without a permanent block of extra text.
  q4['questionNote']='Pitchers'if rank_metric.startswith('p_')else 'Hitters'
  q5=make_question(bank,year,board_metric,board_rows,'country-board',team)
  qualifier=' · qualified hitters'if board_metric=='avg'else ''
  q5['boardTitle']=f'Top {limit} {TEAMS[team]+" "if team else "MLB "}'+('pitchers'if board_metric.startswith('p_')else 'hitters')+f' · {METRICS[board_metric][0].lower()} · {year} regular season'+qualifier
  if len({number(r,board_metric)for r in board_rows})<limit:
   q5['boardHintNote']='Equal ranks mean a tie.'
   q5['detail']+=' · All ties at the cutoff are included; tied players are listed alphabetically.'
  q5['boardLimit']=limit;q5['rows']=[row+[j+1]for j,row in enumerate(q5['rows'])]
  # Display competition ranks when ties occur within the complete cohort.
  for j,r in enumerate(board_rows):q5['rows'][j][3]=1+sum(number(x,board_metric)>number(r,board_metric)for x in board_rows)
  all_names=sorted({r['name']for group in ['hitting','pitching']for r in bank['queries'][f'{group}-{year}']['records']})
  g={'id':f'MLB-{i:03}','revision':1,'theme':theme,'entity':'player','playerCatalog':f'players/{year}.json','questions':[q1,q2,q3,q4,q5],'aliases':{}}
  def text_key(v):
   import re
   return re.sub(r'[^a-z0-9]+',' ',''.join(c for c in unicodedata.normalize('NFKD',v.lower())if not unicodedata.combining(c)).replace("'",'').replace('’','')).strip()
  alias_candidates=collections.defaultdict(set)
  profiles=json.loads((SOURCE/'player-names.json').read_text())['people']
  famous={'big papi','big unit','big hurt','big sexy','mr padre','captain','shotime','boomstick','machine','madbum','king felix','el nino'}
  year_people={r['id']:r['name']for group in ['hitting','pitching']for r in bank['queries'][f'{group}-{year}']['records']}
  for profile in profiles:
   nickname=text_key(profile.get('nickName',''))
   if nickname.removeprefix('the ')in famous and profile['id']in year_people:alias_candidates[nickname.removeprefix('the ')].add(text_key(year_people[profile['id']]))
  for name in all_names:
   key=text_key(name);parts=key.split();bare=' '.join(parts[:-1])if parts[-1]in ['jr','sr','ii','iii','iv']else key
   if bare!=key:alias_candidates[bare].add(key)
   first,*last=name.split()
   if len(first)==2 and first.isupper():alias_candidates[text_key(' '.join(first)+' '+' '.join(last))].add(key)
   compact=text_key(name.replace('.',''))
   if compact!=key:alias_candidates[compact].add(key)
  existing_name_keys={text_key(n)for n in all_names}
  for alias,targets in alias_candidates.items():
   if len(targets)==1 and alias not in existing_name_keys:g['aliases'][alias]=next(iter(targets))
  for question in g['questions']:
   question['teamsByPlayer']={}
   ids=question['playerIds']+([question['oddPlayerId']]if question.get('oddPlayerId')else [])
   for pid in ids:
    proof=team_records[f'{question["sourceQuery"]}:{pid}'];assert proof['year']==year
    question['teamsByPlayer'][proof['name']]=[{'name':t['name'],'logo':team_logos[f'{year}:{t["id"]}']['file']}for t in proof['teams']]
  exposed={row[1]for q in g['questions'][:4]for row in q['rows']}|{q3['oddOut']['country']}
  leakage=sorted(exposed&board_names);assert len(leakage)<=3,(theme,leakage)
  assert len({q['sourceQuery']+':'+q['statKey']for q in g['questions']})==5,(theme,'repeated stat')
  games.append((g,all_names))
  review.append({'edition':g['id'],'theme':theme,'year':year,'rounds':[{'round':n+1,'answer':q['answer'],'scope':q['detail'],'names':[r[1]for r in q['rows']]+([q['oddOut']['country']]if q.get('oddOut')else []),'record':'source-linked'}for n,q in enumerate(g['questions'])],'boardCount':limit,'earlierBoardAnswers':leakage})
 return games,review

def json_text(d):return json.dumps(d,indent=2,ensure_ascii=False)+'\n'
def outputs(bank):
 games,review=build(bank);files={}
 for i,(g,names)in enumerate(games,1):
  files[OUT/f'day-{i}.json']=json_text(g);files[OUT/g['playerCatalog']]=json_text(names)
 schedule={'timeZone':'America/Los_Angeles','startDate':str(START),'status':'approved','releases':[{'date':str(START+dt.timedelta(days=i-1)),'day':i,'id':g['id'],'file':f'day-{i}.json'}for i,(g,_)in enumerate(games,1)]}
 from prepared_sports_publication import extend_schedule, extension_outputs
 files[OUT/'schedule.json']=json_text(extend_schedule('mlb',schedule))
 files.update({path:json_text(value)for path,value in extension_outputs('mlb').items()})
 files[SOURCE/'generated-review.json']=json_text(review)
 return files

def main():
 p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args();bank=read_bank();files=outputs(bank);errors=[]
 for file,text in files.items():
  if a.check:
   if not file.exists()or file.read_text()!=text:errors.append(str(file.relative_to(ROOT)))
  else:file.parent.mkdir(parents=True,exist_ok=True);file.write_text(text)
 if errors:raise SystemExit('MLB generated files differ: '+', '.join(errors))
 from prepared_sports_publication import PLAN
 extra=len(json.loads(PLAN.read_text())['sports']['mlb']['extensions'])if PLAN.exists()else 0
 print(f'MLB: 30 frozen baseline + {extra} reviewed extensions / {(30+extra)*5} rounds; {len(bank["queries"])} baseline official queries; '+('replay verified'if a.check else 'built'))
if __name__=='__main__':main()
