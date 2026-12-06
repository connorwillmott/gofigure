#!/usr/bin/env python3
"""Independent structure, source-record replay and production-isolation checks."""
import argparse,hashlib,json,re,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];BASE=ROOT/'content/pop-culture'
def read(p):return json.loads(p.read_text())
def key(t):
 t=''.join(c for c in unicodedata.normalize('NFKD',t.lower()) if not unicodedata.combining(c)).replace('’','').replace("'",'')
 return re.sub(r'^(the |most )','',re.sub(r'[^a-z0-9]+',' ',t).strip())
def num(s):
 if ':' in s:
  m,se=s.split(':');return int(m)*60+int(se)
 return float(s.replace(',',''))
def audit(protected_path=None):
 games=read(BASE/'editions.json');sources=read(BASE/'sources.json');facts=read(BASE/'structured-facts.json');assert len(games)==13;shapes=[]
 for g in games:
  assert len(g['questions'])==5;assert [q['type'] for q in g['questions']]==['choice','choice','odd-one-out','ranking','country-board'];catalog={key(n) for n in g['guessNames']}
  for alias,target in g['aliases'].items():assert target in catalog,(g['id'],alias,target)
  for q in g['questions']:
   assert q['detail'] and q['sourceKeys'] and all(k in sources for k in q['sourceKeys']);assert q['source']==sources[q['sourceKeys'][0]]['url']
  for q in g['questions'][:2]:assert len(q['options'])==len(set(q['options']))==4 and q['options'].count(q['answer'])==1
  odd=g['questions'][2];assert odd['oddRule'] and len(odd['rows'])==4 and odd['oddOut']['country'] not in [r[1] for r in odd['rows']]
  rank=g['questions'][3];assert len(rank['rows'])==4 and len(set(r[1] for r in rank['rows']))==4;values=[num(r[2]) for r in rank['rows']];assert len(set(values))==4
  ascending=rank.get('rankingDirection')=='ascending';assert values==sorted(values,reverse=not ascending),(g['id'],values)
  board=g['questions'][4];assert 6<=len(board['rows'])==board['boardLimit']<=10;assert len(set(key(r[1]) for r in board['rows']))==board['boardLimit'];assert all(key(r[1]) in catalog for r in board['rows']);assert len(catalog)>board['boardLimit']
  assert not board['boardClues'] or len(board['boardClues'])==board['boardLimit'];shapes.append(dict(id=g['id'],rounds=5,board=board['boardLimit'],ranking=rank['rankingTitle'],sourceKeys=sorted(set(k for q in g['questions'] for k in q['sourceKeys']))))
 # Replay the numerical and rule-based Pokémon facts from separately fetched records.
 pokemon={p['name']:p for p in facts['pokemon']};p=games[0]
 for r in p['questions'][0]['rows']:assert pokemon[r[1].lower()]['baseStats']['hp']==num(r[2])
 assert any(pokemon[r[1].lower()]['baseStats']['speed']!=num(r[2]) for r in p['questions'][0]['rows'])
 assert any(pokemon[r[1].lower()]['weightHectograms']/10!=num(r[2]) for r in p['questions'][0]['rows'])
 assert any(pokemon[r[1].lower()]['id']!=num(r[2]) for r in p['questions'][0]['rows'])
 for r in p['questions'][3]['rows']:assert pokemon[r[1].lower()]['heightDecimetres']/10==num(r[2])
 for r in p['questions'][2]['rows']:assert 'water' in pokemon[r[1].lower()]['types']
 assert 'water' not in pokemon['dratini']['types'];assert {key(r[1]) for r in p['questions'][4]['rows']}==set(facts['eeveeEvolutions'])
 # Licensed album metadata verifies edition-specific counts, memberships and durations.
 albums=facts['albums'];byname={key(a['name']):a for a in albums.values()}
 song_positions={key(t['name']).split(' feat ')[0]:i for a in [albums[k] for k in ['swift-lover','swift-folklore','swift-reputation','swift-midnights']] for i,t in enumerate(a['tracks'],1)}
 for r in games[6]['questions'][0]['rows']:assert song_positions[key(r[1])]==int(r[2])
 folklore={key(t['name']).split(' feat ')[0] for t in albums['swift-folklore']['tracks']};assert all(key(r[1]) in folklore for r in games[6]['questions'][2]['rows']);assert 'willow' not in folklore and 'willow' in {key(t['name']) for t in albums['swift-evermore']['tracks']}
 renaissance={key(t['name']):t for t in albums['renaissance']['tracks']};assert all(key(r[1]) in renaissance for r in games[7]['questions'][2]['rows']);assert key('Hold Up') not in renaissance and key('Hold Up') in {key(t['name']) for t in albums['lemonade-tracks']['tracks']}
 # Independent curated source-year records, not derived from the displayed order.
 expected_beyonce={name:record['year'] for name,record in read(BASE/'upcoming-source-facts.json')['beyonceFilmReleases'].items()}
 for r in games[7]['questions'][3]['rows']:assert expected_beyonce[r[1]]==num(r[2])
 assert not games[10]['questions'][4]['boardClues']
 assert {r[1] for r in games[10]['questions'][4]['rows']}=={'Jim Halpert','Dwight Schrute','Stanley Hudson','Phyllis Vance','Angela Martin','Oscar Martinez','Kevin Malone','Pam Beesly'}
 assert {r[1] for r in games[2]['questions'][4]['rows']}=={'Snow White','Cinderella','Aurora','Ariel','Belle','Jasmine','Pocahontas','Mulan'}
 # Scheduled content and entry-page bytes captured before this work remain identical.
 protected=read(Path(protected_path)) if protected_path else {}
 for file,digest in protected.items():assert hashlib.sha256((ROOT/file).read_bytes()).hexdigest()==digest,file
 result=dict(status='pass',editions=len(games),rounds=sum(len(g['questions']) for g in games),sourceRecords=len(sources),structuredPokemonRecords=len(facts['pokemon']),pickerSpecies=facts['pokemonCatalogSize'],licensedAlbums=len(albums),protectedFilesChecked=len(protected),checks=shapes,limits='Structure and source-record replay are automated. Literary/story facts and non-API source comparisons are documented editorial checks; link reachability alone is not fact verification. No human-player difficulty claim.')
 (BASE/'audit-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print({k:v for k,v in result.items() if k!='checks'})
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--protected-hashes');args=parser.parse_args();audit(args.protected_hashes)
