#!/usr/bin/env python3
"""Append only the reviewed World/Pop subset; preserve all established dates."""
import copy,hashlib,json
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'content/prepared-120-publication'
def read(p):return json.loads(Path(p).read_text())
def write(p,d):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
 baseline=read(BASE/'protected-baseline.json');approval=read(ROOT/'content/daily-lineups.json');popgames=read(ROOT/'content/pop-culture/editions.json');popschedule=read(ROOT/'content/pop-culture/release-schedule.json');records=[]
 # Append to immutable original schedules; repeated execution is idempotent.
 world=read(BASE/'world-current-review.json');last=date.fromisoformat(baseline['calendars']['dist/content/manifest.json']['releaseSchedule'][-1]['date'])
 for i,id in enumerate(world['eligibleOrder'],1):
  day=(last+timedelta(days=i)).isoformat();source=BASE/'games/country'/f'{id.lower()}.json';p=read(source);p['status']='approved';name='content/approved-country-editions/prepared-'+source.name
  existing=next((r for r in approval.get('countryExtensions',[])if r['date']==day),None)
  item={'date':day,'payload':name,'approvedDate':'2026-12-13','approvalBasis':'User authorized prepared120 overlap/currentUI review and publication of the good subset.'}
  if existing:assert existing==item,'World extension date already assigned differently'
  else:approval.setdefault('countryExtensions',[]).append(item)
  write(ROOT/name,p);records.append({'game':'country','edition':id,'date':day,'theme':p['theme'],'source':str(source.relative_to(ROOT)),'approvedSource':name,'publicFile':'dist/content/themes/'+Path(name).name,'sourceSHA256':sha(source),'publishedSHA256':hashlib.sha256((json.dumps(p,ensure_ascii=False,indent=2)+'\n').encode()).hexdigest()})
 write(ROOT/'content/daily-lineups.json',approval)
 pop=read(BASE/'pop-current-review.json');last=date.fromisoformat(baseline['calendars']['dist/pop/schedule.json']['releases'][-1]['date']);byid={p['id']:p for p in popgames};originalCount=len(baseline['calendars']['dist/pop/schedule.json']['releases'])
 for i,id in enumerate(pop['preferredOrder'],1):
  day=(last+timedelta(days=i)).isoformat();source=BASE/'games/pop'/f'{id.lower()}.json';p=read(source);r={'date':day,'edition':id,'theme':p['theme'],'file':f'games/{id.lower()}.json','number':originalCount+i}
  existing=next((x for x in popschedule['releases']if x['date']==day),None)
  if existing:assert existing==r,'Pop extension date already assigned differently'
  else:popschedule['releases'].append(r)
  if id in byid:assert byid[id]==p,'Pop edition id already used differently'
  else:popgames.append(p);byid[id]=p
  records.append({'game':'pop','edition':id,'date':day,'theme':p['theme'],'source':str(source.relative_to(ROOT)),'publicFile':'dist/pop/'+r['file'],'sourceSHA256':sha(source),'publishedSHA256':sha(source)})
 write(ROOT/'content/pop-culture/editions.json',popgames);write(ROOT/'content/pop-culture/release-schedule.json',popschedule)
 write(BASE/'world-pop-release-plan.json',{'status':'approved-future-extensions','approval':'User explicitly requested overlap/currentUI review and publication of good prepared games. Held editions excluded.','entries':records})
 print('Prepared future-only source calendars:14 World +11 Pop; existing dates preserved.')
if __name__=='__main__':main()
