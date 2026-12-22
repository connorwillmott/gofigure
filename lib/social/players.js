const awards=require('../../dist/achievements');
const games=require('../../dist/games');
const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
function qualifiedIds(stats={},saved=[]){return [...new Set([...awards.unlockIds(stats),...(Array.isArray(saved)?saved:[]).filter(id=>awards.lookup(id))])];}
function earnedIds(stats={},saved=[]){return awards.notices(qualifiedIds(stats,saved)).map(a=>a.id);}
function raritySnapshot(snapshot,ids){
 if(!Number.isSafeInteger(snapshot?.population)||snapshot.population<1||!snapshot.counts||typeof snapshot.counts!=='object')return null;
 const counts=Object.fromEntries([...new Set(ids)].filter(id=>awards.lookup(id)).map(id=>[id,Object.hasOwn(snapshot.counts,id)?snapshot.counts[id]:0]).filter(([,n])=>Number.isSafeInteger(n)&&n>=0&&n<=snapshot.population));
 return {population:snapshot.population,counts,updatedAt:typeof snapshot.updatedAt==='string'?snapshot.updatedAt:null};
}
function visibleIds(stats){return awards.evaluate(stats).filter(a=>!a.hidden).flatMap(a=>[a.id,...a.levels.slice(1).map(n=>a.id+'-level-'+n)]);}
function experience(stats={},saved=[],minimum=0){
 // Cosmetic awards do not generate XP to spend on more packs.
 const badges=earnedIds(stats,saved).filter(id=>!awards.lookup(id)?.cosmetic).length;
 const xp=Math.max(count(minimum),count(stats.completedGames)*10+count(stats.totalPoints)+count(stats.daysPlayed)*10+badges*25);
 return {xp,level:1+Math.floor(xp/100)};
}
function profileStats(stats={}){
 const played=games.definitions.map(g=>({game:g.id,count:count(stats.completedByGame?.[g.id])})),most=Math.max(0,...played.map(g=>g.count));
 return {mostPlayed:most?played.filter(g=>g.count===most).map(g=>g.game):[],bestDayScore:Number.isInteger(stats.bestFourGameScore)&&stats.bestFourGameScore>=0&&stats.bestFourGameScore<=60?stats.bestFourGameScore:null,bestGlobalRank:Number.isSafeInteger(stats.bestGlobalRank)&&stats.bestGlobalRank>0?stats.bestGlobalRank:null,longestStreak:count(stats.bestStreak),gamesPlayed:count(stats.completedGames),perfectGames:count(stats.perfectGames)};
}
function card(raw,xp){return {playerId:raw.playerId,name:raw.name,relationship:raw.relationship,requestId:raw.requestId||null,sharing:raw.sharing,achievements:raw.sharing?earnedIds(raw.stats,raw.earned):[],experience:{xp,level:1+Math.floor(xp/100)},profileStats:profileStats(raw.stats)};}
module.exports={experience,earnedIds,card,profileStats,qualifiedIds,raritySnapshot,visibleIds};
