(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureLeaderboard=api;})(typeof globalThis==='undefined'?this:globalThis,function(){
 function build({people,releases,results,game='all',start,end}){
  if(!['all','country','pop','history','nature','nfl','mlb'].includes(game)||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)throw Error('Invalid filter');
  const eligible=new Map();
  for(const r of releases)if(r.date>=start&&r.date<=end&&(game==='all'||r.game===game)){
   if(eligible.has(r.id)||!Number.isInteger(r.maximum)||r.maximum<1)throw Error('Invalid releases');eligible.set(r.id,r);
  }
  const byDay=new Map();for(const r of eligible.values()){const d=byDay.get(r.date)||{possible:0,available:0};d.possible+=r.maximum;d.available++;byDay.set(r.date,d);}
  const perUserDay=new Map();
  const possible=[...byDay.values()].reduce((n,d)=>n+(game==='all'?Math.min(60,d.possible):d.possible),0),available=[...byDay.values()].reduce((n,d)=>n+(game==='all'?Math.min(4,d.available):d.available),0),seen=new Set();
  const rows=people.map(p=>({...p,points:0,played:0,days:new Set(),gameTotals:new Map(),rank:null})),byId=new Map(rows.map(r=>[r.id,r]));
  if(byId.size!==rows.length)throw Error('Duplicate player');
  for(const result of results){const release=eligible.get(result.release),person=byId.get(result.user);if(!release||!person||result.competitive===false)continue;
   const key=JSON.stringify([result.user,result.release]);if(seen.has(key))throw Error('Duplicate result');seen.add(key);
   if(!Number.isInteger(result.points)||result.points<0||result.points>release.maximum)throw Error('Invalid score');
   if(game==='all'&&release.date>='2026-12-14'){const dayKey=JSON.stringify([result.user,release.date]),count=(perUserDay.get(dayKey)||0)+1;if(count>4)throw Error('Too many competitive games');perUserDay.set(dayKey,count);}
   person.points+=result.points;person.played++;person.days.add(release.date);const entry=person.gameTotals.get(release.game)||{game:release.game,points:0,played:0,possible:0};entry.points+=result.points;entry.played++;entry.possible+=release.maximum;person.gameTotals.set(release.game,entry);
  }
  rows.sort((a,b)=>Number(!!b.played)-Number(!!a.played)||b.points-a.points||a.id.localeCompare(b.id));let last=null,rank=null;
  return {possible,available,rows:rows.map((r,i)=>{if(r.played){if(r.points!==last)rank=i+1;last=r.points;}const {gameTotals,...rest}=r;return {...rest,games:[...gameTotals.values()].sort((a,b)=>['country','pop','history','nature','nfl','mlb'].indexOf(a.game)-['country','pop','history','nature','nfl','mlb'].indexOf(b.game)),days:r.days.size,rank:r.played?rank:null};})};
 }
 return {build};
});
