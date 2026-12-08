(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureLeaderboard=api;})(typeof globalThis==='undefined'?this:globalThis,function(){
 function build({people,releases,results,game='all',start,end}){
  if(!['all','country','pop','nfl','mlb'].includes(game)||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)throw Error('Invalid filter');
  const eligible=new Map();
  for(const r of releases)if(r.date>=start&&r.date<=end&&(game==='all'||r.game===game)){
   if(eligible.has(r.id)||!Number.isInteger(r.maximum)||r.maximum<1)throw Error('Invalid releases');eligible.set(r.id,r);
  }
  const possible=[...eligible.values()].reduce((s,r)=>s+r.maximum,0),seen=new Set();
  const rows=people.map(p=>({...p,points:0,played:0,days:new Set(),rank:null})),byId=new Map(rows.map(r=>[r.id,r]));
  if(byId.size!==rows.length)throw Error('Duplicate player');
  for(const result of results){const release=eligible.get(result.release),person=byId.get(result.user);if(!release||!person)continue;
   const key=JSON.stringify([result.user,result.release]);if(seen.has(key))throw Error('Duplicate result');seen.add(key);
   if(!Number.isInteger(result.points)||result.points<0||result.points>release.maximum)throw Error('Invalid score');
   person.points+=result.points;person.played++;person.days.add(release.date);
  }
  rows.sort((a,b)=>Number(!!b.played)-Number(!!a.played)||b.points-a.points||a.id.localeCompare(b.id));let last=null,rank=null;
  return {possible,available:eligible.size,rows:rows.map((r,i)=>{if(r.played){if(r.points!==last)rank=i+1;last=r.points;}return {...r,days:r.days.size,rank:r.played?rank:null};})};
 }
 return {build};
});
