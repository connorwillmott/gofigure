const awards=require('../../dist/achievements');
const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
function earnedIds(stats={},saved=[]){return awards.notices([...awards.unlockIds(stats),...(Array.isArray(saved)?saved:[]).filter(id=>awards.lookup(id))]).map(a=>a.id);}
function experience(stats={},saved=[],minimum=0){
 const badges=earnedIds(stats,saved).length;
 const xp=Math.max(count(minimum),count(stats.completedGames)*10+count(stats.totalPoints)+count(stats.daysPlayed)*10+badges*25);
 return {xp,level:1+Math.floor(xp/100)};
}
function card(raw,xp){return {playerId:raw.playerId,name:raw.name,relationship:raw.relationship,requestId:raw.requestId||null,sharing:raw.sharing,achievements:raw.sharing?earnedIds(raw.stats,raw.earned):[],experience:{xp,level:1+Math.floor(xp/100)}};}
module.exports={experience,earnedIds,card};
