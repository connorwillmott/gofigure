#!/usr/bin/env python3
"""Apply the December5 editorial pass to future Country sources, reproducibly."""
import copy,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'content/approved-country-editions'
def read(path):return json.loads(path.read_text())
def save(path,data):
 options={'separators':(',',':')} if path.name.endswith('.sources.json') else {'indent':2}
 path.write_text(json.dumps(data,ensure_ascii=False,**options)+'\n')
def flag(code):return ''.join(chr(127397+ord(c)) for c in code)
def samples(source,items):
 lookup={r['iso2']:r for r in source['rows']}
 return [[flag(code),name,f"{lookup[code]['value']:.1f}",lookup[code]['rank']] for code,name in items]
def main():
 path=BASE/'cities-and-countryside.json';g=read(path);sp=path.with_suffix('.sources.json');sources=read(sp)
 if g['questions'][0]['indicatorCode']=='EN.URB.MCTY.TL.ZS':
  large=copy.deepcopy(g['questions'][0]);urban=copy.deepcopy(g['questions'][4])
  large_source=copy.deepcopy(sources['sources'][0]);urban_source=copy.deepcopy(sources['sources'][3])
  urban.update(type='choice',clueSample=True,options=['People living in cities (%)','People using the internet (%)','Homes with electricity (%)','Land covered by forests (%)'])
  urban.pop('contextPeriod',None);urban.pop('order',None)
  urban['rows']=samples(urban_source,[('SG','Singapore'),('BR','Brazil'),('JP','Japan'),('US','United States'),('IN','India'),('GB','United Kingdom'),('CN','China'),('DE','Germany'),('ZA','South Africa'),('EG','Egypt')])
  large.update(type='ranking',clueSample=False,contextPeriod='2024',order=[0,1,2,3],questionNote='Share of people living in urban areas with at least one million residents.')
  large['rows']=samples(large_source,[('SG','Singapore'),('JP','Japan'),('US','United States'),('DE','Germany')]);large['options']=[large['answer']]
  urban_source['round']=1;large_source['round']=4
  g['questions'][0]=urban;g['questions'][4]=large;sources['sources'][0]=urban_source;sources['sources'][3]=large_source
 g['questions'][4]['options']=[g['questions'][4]['answer']]
 g['revision']=4;save(path,g);save(sp,sources)
 path=BASE/'great-outdoors.json';g=read(path);sp=path.with_suffix('.sources.json');sources=read(sp)
 # The global forest leaders already appeared on November29. Use a different,
 # explicit regional cohort rather than recycling those same five countries.
 source=sources['sources'][2]
 eu={r['iso2'] for r in read(BASE/'european-union.sources.json')['sources'][0]['rows']}
 rows=[r for r in source['rows'] if r['iso2'] in eu]
 rows.sort(key=lambda r:(-r['value'],r['iso2']))
 for rank,row in enumerate(rows,1):row['rank']=rank
 source['rows']=rows;source['scope']='the European Union'
 names={'SE':'Sweden','FI':'Finland','ES':'Spain','FR':'France','DE':'Germany'}
 q=g['countryGames']['oddOneOut']
 def area(value):return f'{value/1000:.1f}K' if value>=1000 else f'{value:.1f}'
 q['rows']=[[flag(r['iso2']),names[r['iso2']],area(r['value']),r['rank']] for r in rows[:5]]
 outsider=next(r for r in rows if r['iso2']=='NL')
 q['oddOut']={'flag':flag('NL'),'country':'Netherlands','value':area(outsider['value']),'rank':outsider['rank']}
 q['sourceScope']='the European Union';q['questionNote']='European Union members only.'
 q['detail']='Forest area among the 27 European Union members, using the same 2024 source year. The top five are Sweden, Finland, Spain, France and Germany. The Netherlands is outside that group. Country values include planted and naturally regenerated forests; territories are excluded.'
 g['revision']=4;save(path,g);save(sp,sources)
 path=BASE/'fruit-bowl.json';g=read(path)
 g['questions'][1]['options']=['Bananas harvested','Mangoes harvested','Oranges harvested','Apples harvested']
 g['revision']=4;save(path,g)
 path=BASE/'island-hopping.json';g=read(path);sp=path.with_suffix('.sources.json');sources=read(sp)
 source=read(ROOT/'content/upcoming-review/sources/island-internet-2024.json');q=g['questions'][0]
 q.update(answer='People using the internet (%)',year='2024',indicatorCode='IT.NET.USER.ZS',sourceMetric='IT.NET.USER.ZS',metricFamily='everyday-life',source=source['source'],attribution='World Bank / ITU',totalMeasure=False,
  options=['People using the internet (%)','People living in cities (%)','Homes with electricity (%)','Land covered by forests (%)'],
  detail='People who used the internet in the past three months, as a share of the whole population. Includes phone and computer use; this counts people, not internet contracts. Island countries with a 2024 observation only; Australia is excluded as a continent. All figures use one decimal place.')
 q['rows']=samples(source,[('IS','Iceland'),('GB','United Kingdom'),('JP','Japan'),('ID','Indonesia'),('PG','Papua New Guinea'),('NZ','New Zealand'),('FJ','Fiji'),('SG','Singapore'),('PH','Philippines'),('LK','Sri Lanka')])
 sources['sources'][0]=source;g['revision']=4;save(path,g);save(sp,sources)
 path=BASE/'rain-or-shine.json';g=read(path);q=g['questions'][1]
 old=q['answer'];new='Summer–winter temperature difference (°C)'
 q['answer']=new;q['options']=[new if x==old else x for x in q['options']]
 q['detail']='Difference between the warmest and coldest three-month seasons, using 1991–2020 averages. This is the seasonal temperature range, not a change caused by global warming and not a single day’s high and low. Country-wide averages; territories are excluded. Values use one decimal place.'
 g['revision']=4;save(path,g)
 print('Country editorial pass applied: five future editions; no past editions changed.')
if __name__=='__main__':main()
