"""Snapshot only factual Pokémon/album fields used for independent verification."""
import concurrent.futures,datetime,json,re,ssl,urllib.request,certifi
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];BASE=ROOT/'content/pop-culture';CACHE=ROOT/'work/pop-source-cache'
def fetch(url):
 with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"GoFigure research source check (no account access)"}),timeout=25,context=ssl.create_default_context(cafile=certifi.where())) as r:return json.load(r)
ids=[1,6,7,25,54,92,95,129,131,143,147]
def pokemon(i):
 d=fetch(f'https://pokeapi.co/api/v2/pokemon/{i}/');return dict(id=i,name=d['name'],heightDecimetres=d['height'],weightHectograms=d['weight'],types=[x['type']['name'] for x in d['types']],baseStats={x['stat']['name']:x['base_stat'] for x in d['stats']},source=f'https://pokeapi.co/api/v2/pokemon/{i}/')
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:creatures=list(pool.map(pokemon,ids))
chain=fetch('https://pokeapi.co/api/v2/evolution-chain/67/')['chain'];ev=[x['species']['name'] for x in chain['evolves_to']]
catalog=fetch('https://pokeapi.co/api/v2/pokemon-species?limit=2000')['results'];names=[r['name'].replace('-',' ').title() for r in catalog]
# Species names are suggestions, not a shortlist of correct answers.
(BASE/'pokemon-names.json').write_text(json.dumps(names,ensure_ascii=False,indent=2)+'\n')
albums={}
for key in ['swift-lover','swift-folklore','swift-reputation','swift-midnights','swift-red','swift-evermore','renaissance','lemonade-tracks']:
 text=(CACHE/(key+'.bin')).read_text()
 for blob in re.findall(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>',text,re.S):
  try:d=json.loads(blob)
  except ValueError:continue
  if d.get('@type')=='MusicAlbum':
   albums[key]=dict(name=d['name'],date=d.get('datePublished'),source=d.get('url'),tracks=[dict(name=t['name'],duration=t.get('duration'),url=t.get('url')) for t in d.get('tracks',[])])
   break
(BASE/'structured-facts.json').write_text(json.dumps(dict(checked=datetime.datetime.now(datetime.timezone.utc).isoformat(),pokemon=creatures,eeveeEvolutions=ev,pokemonCatalogSize=len(names),albums=albums),ensure_ascii=False,indent=2)+'\n')
print('Saved',len(creatures),'Pokémon facts,',len(names),'picker species, Eevee’s complete evolution chain and',len(albums),'licensed album tracklists; no audio, lyrics or artwork downloaded.')
