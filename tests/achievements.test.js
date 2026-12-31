const test=require('node:test'),assert=require('node:assert/strict');
const {definitions,evaluate,render}=require('../dist/achievements');
test('starter badges reward completion and variety without requiring a high score',()=>{
 const api=require('../dist/achievements');
 assert.ok(api.unlockIds({completedGames:1,gamesTried:1,bestStreak:1}).includes('first-one-down'));
 assert.ok(!api.unlockIds({completedGames:2,gamesTried:1,bestStreak:1}).includes('branching-out'));
 assert.ok(api.unlockIds({completedGames:2,gamesTried:2,bestStreak:1}).includes('branching-out'));
 assert.ok(!api.unlockIds({bestStreak:1}).includes('back-again'));assert.ok(api.unlockIds({bestStreak:2}).includes('back-again'));
 assert.match(render(),/Starting out/);for(const id of ['first-one-down','branching-out','back-again'])assert.equal(api.evaluate().find(a=>a.id===id).hidden,false);
});
function thresholdStats(a,n){
 const games=['country','pop','history','nature','nfl','mlb'];
 const spread=(keys,value=1)=>Object.fromEntries(keys.slice(0,n).map(key=>[key,value]));
 if(a.metric.startsWith('perfect-'))return {perfectByGame:{[a.metric.slice(8)]:n}};
 switch(a.metric){
  case 'specialist':return {perfectByGame:{nfl:n}};
  case 'perfectCategories':return {perfectByGame:spread(games)};
  case 'perfectSports':return {perfectByGame:spread(['nfl','mlb'])};
  case 'regularCategories':return {completedByGame:spread(games,5)};
  case 'medalTypes':return spread(['wins','silver','bronze']);
  case 'marketSides':return spread(['marketBuyer','marketSeller']);
  case 'medalSets':return {wins:n,silver:n,bronze:n};
  case 'hiddenCount':return spread(['earlyPeaks','bookends','allOrNothing','perfectBoards','averageDays']);
  case 'badgeCount':return spread(['completedGames','perfectGames','wins','silver','uncommonAvatars','nearPerfect','fullDays','extraGames','referrals','commonAvatars']);
  case 'halves':return spread(['earlyPeaks','lateBloomers']);
  default:return {[a.metric]:n};
 }
}
test('89 unique achievements start locked and unlock at the exact threshold',()=>{
 assert.equal(definitions.length,89);
 assert.equal(new Set(definitions.map(a=>a.id)).size,definitions.length);
 assert.ok(evaluate().every(a=>!a.earned&&a.progress===0));
 for(const a of definitions){
  assert.equal(evaluate(thresholdStats(a,a.target-1)).find(x=>x.id===a.id).earned,false,a.id);
  const stats=thresholdStats(a,a.target);
  const active={bestStreak:'currentStreak',winStreak:'currentWinStreak',podiumStreak:'currentPodiumStreak'}[a.metric];
  if(active)stats[active]=stats[a.metric];
  const r=evaluate(stats).find(x=>x.id===a.id);
  assert.equal(r.earned,true,a.id);assert.equal(r.progress,a.target,a.id);
 }
});
test('award IDs fit the acknowledgment payload and database key limits',()=>{
 const api=require('../dist/achievements');
 const ids=evaluate().flatMap(a=>[a.id,...a.levels.slice(1).map(n=>a.id+'-level-'+n)]);
 assert.ok(ids.length<=256);assert.ok(Buffer.byteLength(JSON.stringify({ids}))<=16384);assert.equal(new Set(ids).size,ids.length);
 for(const id of ids)assert.ok(id.length<=40&&api.lookup(id),id);
});
test('long streaks stay unlimited, while badge progress caps at its target',()=>{const r=evaluate({bestStreak:1500,currentStreak:1500});assert.ok(r.filter(a=>a.group==='streaks').every(a=>a.earned));assert.equal(r.find(a=>a.id==='century-club').value,1500);assert.equal(r.find(a=>a.id==='century-club').progress,100);assert.match(render({currentStreak:1500}),/1500 days/);});
test('specialist requires 10 in one game rather than 10 across games',()=>{assert.equal(evaluate({perfectByGame:{nfl:5,mlb:5}}).find(a=>a.id==='specialist').earned,false);assert.equal(evaluate({perfectByGame:{nfl:10}}).find(a=>a.id==='specialist').earned,true);});
test('invalid stats cannot manufacture awards or inject profile markup',()=>{for(const value of [-1,Infinity,NaN,'100',{},null])assert.ok(evaluate(Object.fromEntries(definitions.map(a=>[a.metric,value]))).every(a=>!a.earned));const html=render({perfectByGame:{'<img src=x onerror=alert(1)>':3},wins:'<script>'});assert.ok(!html.includes('<img'));assert.ok(!html.includes('<script>'));assert.ok(!html.includes("only visible to you"));assert.equal((html.match(/class="achievement-item/g)||[]).length,54);});
test('nearby milestones avoid repeated thresholds for the same metric',()=>{const html=render();assert.match(html,/Getting Going/);assert.match(html,/Nailed It/);const next=html.split('achievement-next')[1].split('<details')[0];assert.doesNotMatch(next,/Weekly Regular/);});
test('tiers keep a single badge family, continue progress, and have server-verifiable unlock IDs',()=>{const api=require('../dist/achievements'),item=api.evaluate({perfectGames:26}).find(a=>a.id==='repeat-performance');assert.equal(item.level,3);assert.equal(item.nextTarget,50);assert.equal(item.displayMark,'25');assert.ok(api.unlockIds({perfectGames:26}).includes('repeat-performance-level-25'));assert.ok(!api.unlockIds({perfectGames:26}).includes('repeat-performance-level-50'));assert.equal(api.lookup('repeat-performance-level-25').mark,'25');assert.equal(api.lookup('repeat-performance-level-26'),null);assert.equal(api.lookup('repeat-performance-level-99999'),null);assert.match(api.render({perfectGames:26}),/26 \/ 50/);assert.equal(api.definitions.length,89);});
test('hidden awards stay out of locked goals and appear once earned',()=>{assert.doesNotMatch(render(),/Wooden Spoon|Plot Twist/);assert.match(render({lastPlaces:1}),/Wooden Spoon/);assert.match(render({comebacks:1}),/Plot Twist/);});
test('multiple earned tiers collapse into one celebration while acknowledging every tier ID',()=>{const api=require('../dist/achievements');const notices=api.notices(['repeat-performance','repeat-performance-level-10','repeat-performance-level-25','fake']);assert.equal(notices.length,1);assert.equal(notices[0].tier,true);assert.equal(notices[0].mark,'25');assert.equal(notices[0].ackIds.length,3);assert.ok(api.unlockIds({perfectGames:1000,bestStreak:1000,perfectByGame:{nfl:1000},wins:1000,fullDays:1000,cleanSweeps:1000,podiums:1000}).every(id=>id.length<=40&&api.lookup(id)));});
test('higher full-day tiers describe cumulative days rather than a single day',()=>{const api=require('../dist/achievements');assert.equal(api.lookup('full-house-level-7').unlock,'Finish your four games on 7 days');assert.equal(api.lookup('clean-sweep-level-5').unlock,'Score 60/60 in your four games on 5 days');assert.match(api.render({fullDays:3}),/Finish your four games on 7 days/);});
test('every achievement has its own safe artwork, retained at higher tiers',()=>{const api=require('../dist/achievements');const icons=api.definitions.map(a=>api.badge(a,true));assert.equal(new Set(icons).size,definitions.length);for(let i=0;i<icons.length;i++){assert.ok(icons[i].includes('data-badge="'+api.definitions[i].id+'"'));assert.doesNotMatch(icons[i],/<image|<script|onload=|http/);assert.match(api.badge(api.definitions[i],false),/fill="var\(--paper\)"/);}assert.match(api.badge(api.lookup('repeat-performance-level-25'),true),/data-badge="repeat-performance"/);assert.match(api.badge(api.lookup('repeat-performance-level-25'),true),/>3<\/text>/);assert.match(api.badge('<img onerror=alert(1)>',true),/data-badge="celebration"/);});
test('funny hidden awards stay out of goals until verified stats earn them',()=>{const funny=['late-bloomer','peaked-early','all-or-nothing','bookends','perfectly-average','board-certified'];const api=require('../dist/achievements');for(const id of funny){const a=api.lookup(id);assert.equal(api.evaluate().find(x=>x.id===id).hidden,true);assert.doesNotMatch(api.render(),new RegExp(a.name));assert.ok(api.unlockIds({[a.metric]:1}).includes(id));assert.ok(api.render({[a.metric]:1}).includes(a.name));}assert.doesNotMatch(api.render(),/Board Certified/);});

test('referrals are visible goals at 1, 3 and 10 while hidden activity badges have no locked previews',()=>{
 const api=require('../dist/achievements');
 assert.equal(api.definitions.filter(a=>a.group==='friends').length,3);
 assert.match(api.render(),/Plus One/);assert.match(api.render(),/Group Chat/);assert.match(api.render(),/Recruiting Department/);
 for(const id of ['still-looks-good','any-movement','just-being-thorough']){
  const item=api.lookup(id);assert.doesNotMatch(api.render(),new RegExp(item.name.replace('?',"\\?")));
  assert.ok(api.unlockIds({[item.metric]:item.target}).includes(id));assert.ok(api.render({[item.metric]:item.target}).includes(item.name));
 }
 assert.doesNotMatch(api.render(),/A few extras/);
 assert.deepEqual(api.unlockIds({referrals:3}).filter(id=>api.lookup(id).group==='friends'),['plus-one','group-chat']);
});

test('own profile shows earned hidden methods while locked hidden badges stay absent',()=>{const api=require('../dist/achievements');for(const a of api.definitions.filter(a=>api.isHidden(a.id))){assert.equal(api.isHidden(a.id),true);const html=api.render(thresholdStats(a,a.target));assert.ok(html.includes(a.name));assert.ok(html.includes(a.unlock));assert.ok(!api.render().includes(a.name));}assert.equal(api.isHidden('first-one-down'),false);assert.equal(api.isHidden('unknown'),false);});


test('Branching Out advances through two, four and six game categories',()=>{const api=require('../dist/achievements');for(const [value,level,next]of [[1,0,2],[2,1,4],[3,1,4],[4,2,6],[5,2,6],[6,3,undefined]]){const item=api.evaluate({gamesTried:value}).find(a=>a.id==='branching-out');assert.equal(item.level,level);assert.equal(item.nextTarget,next);assert.deepEqual(item.levels,[2,4,6]);}assert.equal(api.lookup('branching-out-level-4').unlock,'Finish games in 4 different categories');assert.equal(api.lookup('branching-out-level-6').unlock,'Finish games in 6 different categories');assert.deepEqual(api.unlockIds({gamesTried:6}),['branching-out','branching-out-level-4','branching-out-level-6']);assert.match(api.badge(api.lookup('branching-out-level-6'),true),/>3<\/text>/);assert.equal(api.lookup('branching-out').description,'Just seeing what else is here.');});
test('Extra Credit is a visible goal and unlocks only from a finished For fun game',()=>{const api=require('../dist/achievements'),item=api.lookup('extra-credit');assert.equal(item.metric,'extraGames');assert.equal(item.description,'This wasn’t even going toward your score.');assert.equal(api.isHidden(item.id),false);assert.match(api.render(),/Extra Credit/);assert.ok(!api.unlockIds({completedGames:8,fullDays:1}).includes(item.id));assert.ok(api.unlockIds({extraGames:1}).includes(item.id));});
test('I Was Done remains hidden until a verified all-games day',()=>{const api=require('../dist/achievements'),item=api.lookup('i-was-done');assert.equal(item.metric,'allGamesDays');assert.equal(item.description,'You were given permission to leave.');assert.equal(api.isHidden(item.id),true);assert.doesNotMatch(api.render(),/I Was Done/);assert.ok(!api.unlockIds({completedGames:6,fullDays:1,extraGames:2}).includes(item.id));assert.ok(api.unlockIds({allGamesDays:1}).includes(item.id));const html=api.render({allGamesDays:1});assert.match(html,/I Was Done/);assert.match(html,/Finish all available games in one day/);});

test('maximum badge tiers show how the earned level was reached',()=>{const api=require('../dist/achievements');assert.match(api.render({gamesTried:6}),/Finish games in 6 different categories/);assert.match(api.render({perfectGames:100}),/Get 100 perfect scores/);});

test('top-five and reversed ranking awards are hidden and require their own verified counters',()=>{
 const a=require('../dist/achievements');for(const id of ['top-billing','other-way-round']){const item=a.lookup(id);assert.equal(a.isHidden(id),true);assert.ok(!a.render().includes(item.name));assert.ok(!a.unlockIds({perfectBoards:3,completedGames:10}).includes(id));assert.ok(a.unlockIds({[item.metric]:1}).includes(id));assert.ok(a.render({[item.metric]:1}).includes(item.unlock));}
});

test('an old near miss resets consecutive progress without resetting cumulative wins',()=>{
 const stats={bestStreak:2,currentStreak:0,winStreak:2,currentWinStreak:0,wins:2},items=evaluate(stats);
 for(const id of ['getting-going','three-peat']){const a=items.find(x=>x.id===id);assert.equal(a.earned,false);assert.equal(a.progress,0);assert.equal(a.tierProgress,0);}
 assert.equal(items.find(a=>a.id==='hat-trick').progress,2);
 const nearby=render(stats).split('achievement-next')[1]?.split('<details')[0]||'';assert.doesNotMatch(nearby,/Three-Peat|Getting Going/);
});
test('active runs resume at their current length, and earned streak badges stay earned',()=>{
 const api=require('../dist/achievements'),stats={bestStreak:400,currentStreak:1,winStreak:3,currentWinStreak:0};
 const century=api.evaluate(stats).find(a=>a.id==='century-club');assert.equal(century.earned,true);assert.equal(century.level,2);assert.equal(century.tierProgress,1);assert.equal(century.nextTarget,1000);
 assert.ok(api.unlockIds(stats).includes('three-peat'));assert.ok(api.unlockIds(stats).includes('century-club-level-365'));
 assert.equal(api.evaluate({winStreak:2,currentWinStreak:2}).find(a=>a.id==='three-peat').tierProgress,2);
 assert.equal(api.evaluate({bestStreak:2,currentStreak:1}).find(a=>a.id==='getting-going').progress,1);
});


test('first-to-last badges are separate hidden, server-verified outcomes',()=>{
 const a=require('../dist/achievements');
 for(const id of ['mighty-have-fallen','the-full-range']){const item=a.lookup(id);assert.equal(a.isHidden(id),true);assert.ok(!a.render().includes(item.name));assert.ok(!a.unlockIds({wins:5,lastPlaces:5}).includes(id));assert.ok(a.unlockIds({[item.metric]:1}).includes(id));assert.ok(a.render({[item.metric]:1}).includes(item.unlock));}
 assert.ok(a.unlockIds({firstToLasts:1}).includes('the-full-range'));
 assert.ok(!a.unlockIds({firstToLasts:1}).includes('mighty-have-fallen'));
 assert.deepEqual(a.notices(['mighty-have-fallen','mighty-have-fallen','the-full-range']).map(x=>x.id),['mighty-have-fallen','the-full-range']);
});

test('holiday goals are annual while first-finish awards are exclusive dated events',()=>{
 const a=require('../dist/achievements');assert.match(a.lookup('santas-nice-list').unlock,/Christmas Day/);assert.doesNotMatch(a.lookup('santas-nice-list').unlock,/2026/);
 assert.ok(!a.evaluate().find(x=>x.id==='santas-nice-list').hidden);
 for(const id of ['santas-naughty-list','ball-drop-2027','waiting-up-for-santa'])assert.ok(a.evaluate().find(x=>x.id===id).hidden);
 const all={christmasPlays:1,missedChristmases:1,firstChristmas2026:1,firstNewYear2027:1};for(const id of ['santas-nice-list','santas-naughty-list','ball-drop-2027','waiting-up-for-santa'])assert.ok(a.unlockIds(all).includes(id));
 for(const id of ['ball-drop-2027','waiting-up-for-santa']){assert.ok(a.lookup(id).exclusive);assert.equal(a.isHidden(id),false);assert.equal(a.rarity(id,{}).label,'Ultra Legendary');}
 assert.match(a.lookup('waiting-up-for-santa').unlock,/December 25, 2026/);assert.match(a.lookup('ball-drop-2027').unlock,/January 1, 2027/);
});
test('an earned seasonal exclusive leads the profile even without a rarity snapshot',()=>{
 const a=require('../dist/achievements'),html=a.render({firstChristmas2026:1,completedGames:30,perfectGames:10,wins:5,bestStreak:10,currentStreak:10});
 const featured=html.slice(html.indexOf('achievement-featured'),html.indexOf('Within reach'));assert.ok(featured.indexOf('Waiting up for Santa')<featured.indexOf('Weekly Regular'));
 assert.match(html,/Holidays/);assert.match(html,/Be the first player to finish a game on December 25, 2026/);
 assert.doesNotMatch(a.render({}),/Santa’s Naughty List|Ball Drop 2027|Waiting up for Santa/);
});

test('category badges use real game IDs and count different categories, including World',()=>{
 const a=require('../dist/achievements'),games=require('../dist/games').definitions;
 const completedByGame={},perfectByGame={unknown:15,world:15};
 const ids=()=>a.unlockIds({completedByGame,perfectByGame});
 for(const [i,game] of games.entries()){
  completedByGame[game.id]=4;
  const badge=definitions.find(x=>x.metric==='perfect-'+game.id);
  assert.equal(badge.unlock,'Score 15/15 in '+game.name);
  assert.ok(!ids().includes(badge.id));
  assert.ok(!ids().includes('full-set')&&!ids().includes('round-trip'));
  perfectByGame[game.id]=10;
  assert.ok(ids().includes(badge.id));
  completedByGame[game.id]=5;
  assert.equal(ids().includes('full-set'),i===5);
  assert.equal(ids().includes('round-trip'),i===5);
 }
 assert.ok(ids().includes('two-sports'));
 assert.match(a.render({completedByGame,perfectByGame}),/The Full Set/);
});
test('combinations require distinct results and ignore untrusted derived counters',()=>{
 const a=require('../dist/achievements');
 const wrong=a.unlockIds({perfectByGame:{mlb:9,nfl:'1'},bestFourGameScore:61,wins:8,silver:3,podiums:11,earlyPeaks:5,medalTypes:3,perfectSports:2,perfectCategories:6,regularCategories:6,halves:2,'perfect-country':1});
 for(const id of ['range','medal-drawer','full-set','two-sports','round-trip','no-map','fifty-club'])assert.ok(!wrong.includes(id));
 const earned=a.unlockIds({wins:1,silver:1,bronze:1,earlyPeaks:1,lateBloomers:1,bestFourGameScore:60});
 for(const id of ['range','medal-drawer','fifty-club'])assert.ok(earned.includes(id));
});
test('saved history awards one XP bonus per badge and respects private profiles',()=>{
 const {experience,card}=require('../lib/social/players');
 const stats={perfectGames:1,perfectByGame:{nature:1}};
 assert.equal(experience(stats).xp,50);
 assert.equal(experience(stats,['field-notes','field-notes']).xp,50);
 assert.deepEqual(card({stats,sharing:true},50).achievements,['nailed-it','field-notes']);
 assert.deepEqual(card({stats,sharing:false},50).achievements,[]);
});

test('badge collecting counts different base achievements once, without counting a badge toward itself',()=>{
 const stats={bestStreak:1000,perfectGames:1000,gamesTried:6,completedGames:1,badgeCount:99,hiddenCount:99};
 const progress=(s,id)=>evaluate(s).find(x=>x.id===id);
 assert.equal(progress(stats,'badge-collector').value,9);
 assert.ok(!progress(stats,'badge-collector').earned);
 assert.ok(!progress(stats,'secret-handshake').earned);
 const more={...stats,earlyPeaks:1,bookends:1,allOrNothing:1,perfectBoards:1,averageDays:1};
 assert.equal(progress(more,'secret-handshake').value,5);
 assert.equal(progress(more,'badge-collector').value,15);
 assert.ok(progress(more,'secret-handshake').earned);
 assert.ok(progress(more,'badge-collector').earned);
 assert.doesNotMatch(render(stats),/Secret Handshake/);
});
test('podium milestones preserve the original ten-day badge and never substitute wins for bronze or silver',()=>{
 const api=require('../dist/achievements');
 assert.equal(api.lookup('save-my-spot-level-5').unlock,'Finish in the Global top three on 5 days');
 assert.equal(api.lookup('staying-put-level-7').unlock,'Finish in the Global top three 7 days in a row');
 assert.equal(api.lookup('frequent-flyer').target,10);
 const ids=api.unlockIds({wins:6,silver:3,bronze:2,podiums:11,currentPodiumStreak:0,podiumStreak:2});
 for(const id of ['save-my-spot','save-my-spot-level-5','frequent-flyer','silver-service'])assert.ok(ids.includes(id));
 for(const id of ['staying-put','three-by-three','bronze-age'])assert.ok(!ids.includes(id));
 assert.equal(api.evaluate({podiumStreak:2,currentPodiumStreak:0}).find(a=>a.id==='staying-put').progress,0);
});
test('collectibles do not create a loop of spendable XP or inflate profile levels',()=>{
 const players=require('../lib/social/players');
 const stats={distinctAvatars:80,shinyAvatars:12,commonAvatars:30,rareAvatars:12,mostCopies:10,packsOpened:100,packTypes:4,duplicatePacks:4,marketBuyer:1,marketSeller:1,miniGamesScored:3};
 assert.ok(players.earnedIds(stats).includes('badge-collector'));
 assert.equal(players.experience(stats).xp,0);
 assert.deepEqual(players.experience(stats),players.experience({},players.qualifiedIds(stats)));
});
