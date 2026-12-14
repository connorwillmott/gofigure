#!/usr/bin/env python3
"""Deterministic publication of independently reviewed current-era sports editions."""
import copy,hashlib,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];PLAN='content/sports-recency/additions.json'
def encoded(value):return (json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
def read_file(name):return json.loads((ROOT/name).read_text())
def digest(value):return hashlib.sha256(encoded(value)).hexdigest()
def admissions(sport,read=read_file):
 if not (ROOT/PLAN).exists():return []
 plan=read(PLAN);assert plan['status']=='reviewed','Sports additions are not approved for integration'
 rows=plan['sports'][sport]
 lock='content/sports-recency/publication-lock.json'
 if (ROOT/lock).exists():
  prefix=read(lock)['additionPrefixes'][sport];assert rows[:len(prefix)]==prefix,'Established sports addition prefix changed'
 reviews={}
 for record in rows:
  review_file=record.get('reviewFile','content/sports-recency/author-review.json');path=(ROOT/review_file).resolve();assert path.is_relative_to(ROOT/'content')and path.suffix=='.json','Sports review path is invalid'
  if review_file not in reviews:reviews[review_file]={x['id']:x for x in read(review_file)['games']}
  byid=reviews[review_file]
  assert re.fullmatch(sport.upper()+r'-\d{3}',record['id']),'Cross-game sports addition'
  source=read(record['source']);assert source['id']==record['id'],'Sports addition source identity differs'
  assert hashlib.sha256((ROOT/record['source']).read_bytes()).hexdigest()==digest(source)==record['sourceSHA256']==byid[record['id']]['sha256'],'Sports addition source hash differs'
  assert byid[record['id']]['sourceReplay']=='pass'and byid[record['id']]['structure']=='pass','Sports addition factual review missing'
  assert source['revision']==1 and [q['type']for q in source['questions']]==['choice','choice','odd-one-out','ranking','country-board']
  assert 7<=source['questions'][4]['boardLimit']==len(source['questions'][4]['rows'])<=10
 return rows
def published(record,read=read_file):
 source=read(record['source']);payload=copy.deepcopy(source);names=payload.pop('guessNames');assert len(names)>500 and len(set(names))==len(names)
 sport=record['id'].split('-')[0].lower();catalog=f'../sports-upcoming/{sport}/players/{record["id"].lower()}-{digest(names)[:20]}.json'
 payload['playerCatalog']=catalog
 if sport=='mlb'and (ROOT/'content/sports-recency/logo-publication.json').exists():
  assets=read('content/sports-recency/logo-publication.json')
  def cached(value):
   if isinstance(value,list):return [cached(item)for item in value]
   if isinstance(value,dict):return {key:assets[item]['file']if key=='logo'and isinstance(item,str)and item in assets else cached(item)for key,item in value.items()}
   return value
  payload=cached(payload)
 return payload,names,catalog
def outputs(sport):
 result={}
 for record in admissions(sport):
  payload,names,catalog=published(record)
  lock=ROOT/'content/sports-recency/publication-lock.json'
  if lock.exists():
   expected=read_file(str(lock.relative_to(ROOT)))['publishedPayloads'].get(record['id'])
   if expected:assert digest(payload)==expected['sha256'],'Previously published sports payload would change'
  file=ROOT/f'dist/{sport}'/record['file'];assert file.resolve().is_relative_to(ROOT/'dist/sports-upcoming'),'Sports addition path escapes its namespace'
  result[file.resolve()]=payload;result[(ROOT/f'dist/{sport}'/catalog).resolve()]=names
 return result
