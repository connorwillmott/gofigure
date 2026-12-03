#!/usr/bin/env python3
"""Verify approved date overrides against their frozen official observations."""
import json,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text())
def figure(value,density=False):
 if not density and abs(value)>=1000:
  for scale,suffix in [(1e12,'T'),(1e9,'B'),(1e6,'M'),(1e3,'K')]:
   if abs(value)>=scale:return f'{value/scale:,.1f}{suffix}'
 return f'{value:,.1f}'
def main():
 overrides=read('content/daily-lineups.json').get('countryDateOverrides',{});observations=0
 for day,override in overrides.items():
  path=Path(override['payload']);p=read(path);s=read(path.with_suffix('.sources.json'));assert p['id']==s['id'] and p['status']=='approved'
  q=p['questions'];active=[q[0],q[1],p['countryGames']['oddOneOut'],q[4],q[3]]
  assert len(s['sources'])==len(active)==5
  for slot,(question,source) in enumerate(zip(active,s['sources']),1):
   assert slot==source['round'] and question['year']==source['year'] and question['indicatorCode']==source['indicatorCode']
   rows=source['rows'];assert len(rows)>=10;observations+=len(rows)
   assert [r['rank'] for r in rows]==list(range(1,len(rows)+1))
   assert len({r['iso2'] for r in rows})==len(rows)
   assert all(rows[i]['value']>=rows[i+1]['value'] for i in range(len(rows)-1))
   for r in rows:
    if source.get('calculation'):
     a,b=r['inputs'];op=source['calculation']['operation'];expected=a/b if op=='divide' else a*b/100 if op=='percentage_of' else a*b
     assert math.isclose(expected,r['value'],rel_tol=1e-12,abs_tol=1e-8)
   density=question['unitFormat']['suffix'].strip() in {'people/km²','%','years','children/woman','kWh/person','US$/person'} or question['indicatorCode'].startswith('CCKP:')
   # Per-person electricity/currency are compacted by the approved formatter.
   if question['unitFormat']['suffix'].strip() in {'kWh/person','US$/person'}:density=False
   lookup={r['iso2']:r for r in rows}
   for flag,name,value,rank in question['rows']:
    iso2=''.join(chr(ord(c)-127397) for c in flag);r=lookup[iso2]
    assert value==figure(r['value'],density),(day,slot,name,value,r['value'])
    assert rank==r['rank']
   if slot<=2:assert question['answer'] in question['options'] and len(set(question['options']))==4
   if slot==3:
    outsider=question['oddOut'];iso2=''.join(chr(ord(c)-127397) for c in outsider['flag']);r=lookup[iso2]
    assert outsider['rank']==r['rank']>5 and outsider['value']==figure(r['value'],density)
   if slot==4:assert question['contextPeriod']==str(question['year']) and len(question['rows'])==4
   if slot==5:
    n=question['boardLimit'];assert 7<=n<=10
    assert [r[3] for r in question['rows'][:n]]==list(range(1,n+1))
    assert figure(rows[n-1]['value'],density)!=figure(rows[n]['value'],density)
    assert len(question['assistData']['countries'])==len(rows)
    for r in rows:
     hint=question['assistData']['countries'][r['iso2']];assert hint['rank']==r['rank'] and hint['continent']==r['continent']
 print(f'Approved Country overrides verified: {len(overrides)} games, {len(overrides)*5} rounds, {observations} source observations.')
if __name__=='__main__':main()
