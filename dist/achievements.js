/* Shared achievement definitions, rarity and presentation. No private player data. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureAchievements=api;})(typeof window==='undefined'?null:window,function(){
 const definitions=[{"name":"Getting Going","unlock":"Play 3 days in a row","description":"This was supposed to be a one-time thing.","mark":"3","id":"getting-going","metric":"bestStreak","target":3,"group":"streaks"},{"name":"Weekly Regular","unlock":"Play 7 days in a row","description":"You have a thing now. People have things.","mark":"7","id":"weekly-regular","metric":"bestStreak","target":7,"group":"streaks"},{"name":"Standing Appointment","unlock":"Play 30 days in a row","description":"Somehow this made it into your routine before stretching did.","mark":"30","id":"standing-appointment","metric":"bestStreak","target":30,"group":"streaks"},{"name":"Century Club","unlock":"Play 100 days in a row","description":"You’ve been here longer than some employees.","mark":"100","id":"century-club","metric":"bestStreak","target":100,"group":"streaks"},{"name":"Nailed It","unlock":"Get your first perfect score","description":"Quick, share it before tomorrow happens.","mark":"15","id":"nailed-it","metric":"perfectGames","target":1,"group":"scores"},{"name":"Repeat Performance","unlock":"Get 5 perfect scores","description":"You can stop explaining that the first one wasn’t luck.","mark":"5","id":"repeat-performance","metric":"perfectGames","target":5,"group":"scores"},{"name":"Specialist","unlock":"Get 10 perfect scores in one game","description":"Finally, a use for knowing all that.","mark":"10","id":"specialist","metric":"specialist","target":10,"group":"scores"},{"name":"Clean Sweep","unlock":"Score 60/60 in your four games in one day","description":"An annoying day to be in your group chat.","mark":"60","id":"clean-sweep","metric":"cleanSweeps","target":1,"group":"scores"},{"name":"First Place","unlock":"Finish first on the daily Global leaderboard","description":"Take a screenshot. Nobody’s taking your word for it.","mark":"1","id":"top-of-the-heap","metric":"wins","target":1,"group":"global"},{"name":"Hat Trick","unlock":"Finish first globally on 3 days","description":"We’re going to hear about this, aren’t we?","mark":"3","id":"hat-trick","metric":"wins","target":3,"group":"global"},{"name":"Double Digits","unlock":"Finish first globally on 10 days","description":"Your friends have started saying “nice” without opening the link.","mark":"10","id":"double-digits","metric":"wins","target":10,"group":"global"},{"name":"Three-Peat","unlock":"Finish first globally 3 days in a row","description":"Everyone else was also allowed to win.","mark":"3","id":"three-peat","metric":"winStreak","target":3,"group":"global"},{"name":"Silver Lining","unlock":"Finish second globally","description":"Basically first, according to you.","mark":"2","id":"silver-lining","metric":"silver","target":1,"group":"global"},{"name":"Podium Finish","unlock":"Finish third globally","description":"Still getting in the photo.","mark":"3","id":"podium-finish","metric":"bronze","target":1,"group":"global"},{"name":"Frequent Flyer","unlock":"Finish in the Global top 3 on 10 days","description":"They don’t need to ask where you’re sitting.","mark":"10","id":"frequent-flyer","metric":"podiums","target":10,"group":"global"},{"name":"Photo Finish","unlock":"Win the daily Global leaderboard by 1 point","description":"Please don’t look too closely at the margin.","mark":"1","id":"photo-finish","metric":"photoFinishes","target":1,"group":"global"},{"name":"Wooden Spoon","unlock":"Finish last globally after finishing your four games","description":"Several people owe their confidence to you today.","mark":"!","id":"wooden-spoon","metric":"lastPlaces","target":1,"group":"global"},{"name":"Plot Twist","unlock":"Reach the Global top 3 after a last-place finish","description":"We can delete yesterday’s screenshot.","mark":"↗","id":"plot-twist","metric":"comebacks","target":1,"group":"global"},{"name":"So Close","unlock":"Finish a game 1 point short of perfect","description":"You knew that answer the second you hit submit.","mark":"14","id":"so-close","metric":"nearPerfect","target":1,"group":"scores"},{"name":"Full House","unlock":"Finish your four games in one day","description":"You said you were just checking something on your phone.","mark":"4","id":"full-house","metric":"fullDays","target":1,"group":"scores"}];
 definitions.push(...[{"id":"late-bloomer","name":"Late Bloomer","unlock":"Score 2 or fewer in rounds 1–3, then at least 7 in rounds 4–5","description":"Apparently the first three rounds were practice.","metric":"lateBloomers","mark":"↗","target":1,"group":"scores"}, {"id":"peaked-early","name":"Peaked Early","unlock":"Ace rounds 1–3, then score 0 in rounds 4–5","description":"We should’ve stopped counting earlier.","metric":"earlyPeaks","mark":"↘","target":1,"group":"scores"}, {"id":"all-or-nothing","name":"All or Nothing","unlock":"Score 0 and 15 in the same game on different days","description":"We still have no idea if you’re good at this.","metric":"allOrNothing","mark":"0/15","target":1,"group":"scores"}, {"id":"bookends","name":"Bookends","unlock":"Ace rounds 1 and 5, with no points in between","description":"The middle rounds have asked for privacy.","metric":"bookends","mark":"1+5","target":1,"group":"scores"}, {"id":"perfectly-average","name":"Perfectly Average","unlock":"Finish your four games with 7 or 8 points in each","description":"Nobody is accusing you of cheating.","metric":"averageDays","mark":"≈","target":1,"group":"scores"}, {"id":"board-certified","name":"Board Certified","unlock":"Find five answers in one final-round board","description":"Oh, so now you know everybody.","metric":"perfectBoards","mark":"5","target":1,"group":"scores"}]);
 definitions.push(...[{"id":"plus-one","name":"Plus One","unlock":"Refer a friend who creates an account","description":"Good. Now there’s a witness.","metric":"referrals","target":1,"mark":"1","group":"friends"},{"id":"group-chat","name":"Group Chat","unlock":"Refer 3 friends who create accounts","description":"This is the group activity now.","metric":"referrals","target":3,"mark":"3","group":"friends"},{"id":"recruiting-department","name":"Recruiting Department","unlock":"Refer 10 friends who create accounts","description":"You don’t work here. Just checking.","metric":"referrals","target":10,"mark":"10","group":"friends"},{"id":"still-looks-good","name":"Still Looks Good","unlock":"Come back to the same finished score twice in one day","description":"Yep. Still says that.","metric":"scoreRevisits","target":2,"mark":"↩","group":"extras"},{"id":"any-movement","name":"Any Movement?","unlock":"Check the leaderboard 5 times in one day","description":"Maybe everyone got worse while you were gone.","metric":"leaderboardChecks","target":5,"mark":"↻","group":"extras"},{"id":"just-being-thorough","name":"Just Being Thorough","unlock":"Review all 5 rounds of a finished game","description":"The points aren’t changing. This is for the record.","metric":"answerInspections","target":1,"mark":"5","group":"extras"}]);
 definitions.unshift(...[{"id":"first-one-down","name":"First One Down","unlock":"Finish your first game","description":"Right. We’re doing this.","metric":"completedGames","target":1,"mark":"1","group":"starting"},{"id":"branching-out","name":"Branching Out","unlock":"Finish games in 2 different categories","description":"Just seeing what else is here.","metric":"gamesTried","target":2,"mark":"2","group":"starting"},{"id":"back-again","name":"Back Again","unlock":"Play 2 days in a row","description":"Thought we might see you again.","metric":"bestStreak","target":2,"mark":"2","group":"starting"}]);
 definitions.push({id:'extra-credit',name:'Extra Credit',unlock:'Finish a “For fun” game',description:'This wasn’t even going toward your score.',metric:'extraGames',target:1,mark:'+',group:'scores'}, {id:'i-was-done',name:'I Was Done',unlock:'Finish all available games in one day',description:'You were given permission to leave.',metric:'allGamesDays',target:1,mark:'✓',group:'extras'});
 definitions.push({id:'top-billing',name:'Top Billing',unlock:'Find answers 1–5 on a ranked final-round board',description:'Not a supporting character in sight.',metric:'topFiveBoards',target:1,mark:'5',group:'extras'}, {id:'other-way-round',name:'Other Way Round',unlock:'Submit the ranking in exactly reverse order',description:'You had a system.',metric:'reverseRankings',target:1,mark:'↕',group:'extras'});
 definitions.push({id:'first-to-sixty',name:'First to Sixty',unlock:'Be the first player to score 60/60 in your four games',description:'There. Now we know it’s possible.',metric:'firstPerfectDay',target:1,mark:'60',group:'scores',exclusive:true});
 definitions.push({id:'mighty-have-fallen',name:'How the Mighty Have Fallen',unlock:'Finish first on Global, then last the next day, after finishing your four games both days',description:'Yesterday was nice.',metric:'overnightFalls',target:1,mark:'↘',group:'extras'}, {id:'the-full-range',name:'The Full Range',unlock:'Finish first on Global, then last on a later day, after finishing your four games both days',description:'Well, that settles absolutely nothing.',metric:'firstToLasts',target:1,mark:'↕',group:'extras'});
 definitions.push(
  {id:'santas-nice-list',name:'Santa’s Nice List',unlock:'Finish a game on Christmas Day (Pacific time)',description:'This counts as being good, apparently.',metric:'christmasPlays',target:1,mark:'✓',group:'seasonal'},
  {id:'santas-naughty-list',name:'Santa’s Naughty List',unlock:'After playing before Christmas, miss Christmas Day (Pacific time)',description:'You had other plans.',metric:'missedChristmases',target:1,mark:'×',group:'seasonal'},
  {id:'ball-drop-2027',name:'Ball Drop 2027',unlock:'Be the first player to finish a game on January 1, 2027 (Pacific time)',description:'2027 had barely started.',metric:'firstNewYear2027',target:1,mark:'27',group:'seasonal',exclusive:true,noticeLabel:'First finish of 2027'},
  {id:'waiting-up-for-santa',name:'Waiting up for Santa',unlock:'Be the first player to finish a game on December 25, 2026 (Pacific time)',description:'Still awake, or very early?',metric:'firstChristmas2026',target:1,mark:'25',group:'seasonal',exclusive:true,noticeLabel:'First finish of Christmas Day'}
 );
 definitions.push(
  {id:'market-buyer',name:'Found It',unlock:'Buy an avatar on the marketplace',description:'From someone else’s collection to yours.',metric:'marketBuyer',target:1,mark:'B',group:'avatars',cosmetic:true,silent:true},
  {id:'market-seller',name:'Sold!',unlock:'Sell an avatar to another player',description:'A new home for a familiar face.',metric:'marketSeller',target:1,mark:'S',group:'avatars',cosmetic:true,silent:true},
  {id:'commercial-break',name:'Commercial Break',unlock:'Watch 5 ads in the avatar store',description:'You’ve seen this one. You watched it anyway.',metric:'adsWatched',target:5,mark:'5',group:'avatars',cosmetic:true},
  {id:'another-quarter',name:'One More Quarter',unlock:'Claim XP for 5 mini-game runs',description:'You were leaving after the last one.',metric:'miniRuns',target:5,mark:'5',group:'avatars',cosmetic:true},
  {id:'lost-track',name:'Lost Track of Time',unlock:'Spend 10 minutes playing mini-games',description:'You came in here to change your picture.',metric:'miniMinutes',target:10,mark:'10',group:'avatars',cosmetic:true},
  {id:'seeing-double',name:'Seeing Double',unlock:'Collect 2 copies of the same avatar',description:'We’ve got to stop meeting like this.',metric:'mostCopies',target:2,mark:'2',group:'avatars',cosmetic:true},
  {id:'first-glimmer',name:'First Glimmer',unlock:'Be the first player to unlock a shiny avatar',description:'Everybody else is still looking.',metric:'firstShinyAvatar',target:1,mark:'1',group:'avatars',exclusive:true,cosmetic:true,noticeLabel:'First ever shiny'},
  {id:'thats-shiny',name:'That’s Shiny',unlock:'Unlock a shiny avatar',description:'There goes your luck for the day.',metric:'shinyAvatars',target:1,mark:'✦',group:'avatars',cosmetic:true},
  {id:'common-collection',name:'Common Collection',unlock:'Unlock 1 Common avatar',description:'You’ve started keeping these.',metric:'commonAvatars',target:1,mark:'1',group:'avatars',cosmetic:true,avatarTier:'Common'},
  {id:'uncommon-collection',name:'Uncommon Collection',unlock:'Unlock 1 Uncommon avatar',description:'This is becoming a collection.',metric:'uncommonAvatars',target:1,mark:'1',group:'avatars',cosmetic:true,avatarTier:'Uncommon'},
  {id:'rare-collection',name:'Rare Collection',unlock:'Unlock 1 Rare avatar',description:'Of course you needed that one.',metric:'rareAvatars',target:1,mark:'1',group:'avatars',cosmetic:true,avatarTier:'Rare'},
  {id:'legendary-collection',name:'Legendary Collection',unlock:'Unlock 1 Legendary avatar',description:'Probably worth showing someone.',metric:'legendaryAvatars',target:1,mark:'1',group:'avatars',cosmetic:true,avatarTier:'Legendary'}
 );
 // All six daily games use the same saved score history, including games played for fun.
 const gameNames={country:'World',pop:'Pop Culture',history:'History',nature:'Nature & Science',nfl:'NFL',mlb:'MLB'};
 const categoryAwards=[
  ['country','no-map','No Map Needed','You can fold that thing up now.'],
  ['pop','credits','Stay for the Credits','Somebody has to know who played the dentist.'],
  ['history','there-in-person','I Was There','You look great for your age.'],
  ['nature','field-notes','Field Notes','We’ll put your name on the next beetle.'],
  ['nfl','booth-review','Booth Review','After further review, you were right about everything.'],
  ['mlb','perfect-game','Perfect Game','Nobody said a word to you after the seventh.']
 ];
 for(const [game,id,name,description] of categoryAwards){
  definitions.push({id,name,description,unlock:'Score 15/15 in '+gameNames[game],metric:'perfect-'+game,target:1,mark:'15',group:'categories'});
 }
 definitions.push(
  {id:'round-trip',name:'Round Trip',unlock:'Finish 5 games in each of the 6 categories',description:'Even the one you said you don’t play.',metric:'regularCategories',target:6,mark:'6',group:'categories'},
  {id:'full-set',name:'The Full Set',unlock:'Score 15/15 at least once in all 6 categories',description:'We’re out of subjects.',metric:'perfectCategories',target:6,mark:'6',group:'categories'},
  {id:'fifty-club',name:'The 50 Club',unlock:'Score at least 50/60 in your four games',description:'Go ahead. Send it to the group chat.',metric:'bestFourGameScore',target:50,mark:'50',group:'scores'},
  {id:'usual-table',name:'Your Usual Table',unlock:'Finish 100 games',description:'We stopped asking if you’d been here before.',metric:'completedGames',target:100,mark:'100',group:'scores'},
  {id:'two-sports',name:'Two-Sport Athlete',unlock:'Score 15/15 in both NFL and MLB',description:'Didn’t even have to change shoes.',metric:'perfectSports',target:2,mark:'2',group:'extras'},
  {id:'medal-drawer',name:'The Medal Drawer',unlock:'Finish 1st, 2nd and 3rd on Global on different days',description:'They keep getting tangled up in there.',metric:'medalTypes',target:3,mark:'3',group:'global'},
  {id:'would-have-been',name:'I Had That',unlock:'Finish 5 games one point short of perfect',description:'I know. You had it. You changed it.',metric:'nearPerfect',target:5,mark:'5',group:'extras'},
  {id:'overtime',name:'Off the Clock',unlock:'Finish 25 games for fun',description:'You know we stopped counting, right?',metric:'extraGames',target:25,mark:'25',group:'extras'},
  {id:'appeal',name:'Under Protest',unlock:'Review all 5 answers in 5 different games',description:'We looked at it again. The score stands.',metric:'answerInspections',target:5,mark:'5',group:'extras'},
  {id:'range',name:'Pick a Half',unlock:'Earn both Peaked Early and Late Bloomer',description:'Now do the good parts in the same game.',metric:'halves',target:2,mark:'2',group:'extras'}
 );
 definitions.push(
  {id:'save-my-spot',name:'Save My Spot',unlock:'Finish in the Global top three on 3 days',description:'Leave the little step out. I’ll be back.',metric:'podiums',target:3,mark:'3',group:'global'},
  {id:'staying-put',name:'Staying Put',unlock:'Finish in the Global top three 3 days in a row',description:'You can go home between ceremonies.',metric:'podiumStreak',target:3,mark:'3',group:'global'},
  {id:'silver-service',name:'Silver Service',unlock:'Finish second on Global on 3 days',description:'That’s almost a whole place setting.',metric:'silver',target:3,mark:'2',group:'global'},
  {id:'bronze-age',name:'The Bronze Age',unlock:'Finish third on Global on 3 days',description:'They’re naming a whole era after you.',metric:'bronze',target:3,mark:'3',group:'global'},
  {id:'three-by-three',name:'Three of Each',unlock:'Place 1st, 2nd and 3rd on Global 3 times each',description:'You could host a small Olympics.',metric:'medalSets',target:3,mark:'9',group:'global'},
  {id:'by-a-nose',name:'By a Nose',unlock:'Win Global by exactly 1 point on 3 days',description:'You’re taking years off the runner-up’s life.',metric:'photoFinishes',target:3,mark:'1',group:'global'},
  {id:'yearbook',name:'Yearbook',unlock:'Collect 10 different store avatars',description:'I know all their names. This one’s Dave.',metric:'distinctAvatars',target:10,mark:'10',group:'avatars',cosmetic:true},
  {id:'wrappers',name:'Where’s the Trash?',unlock:'Open 5 avatar packs',description:'There’s a little strip of foil stuck to your sock.',metric:'packsOpened',target:5,mark:'5',group:'avatars',cosmetic:true},
  {id:'high-beams',name:'High Beams',unlock:'Collect 3 different shiny avatars',description:'Could you turn those down a little?',metric:'shinyAvatars',target:3,mark:'3',group:'avatars',cosmetic:true},
  {id:'arcade-floor',name:'Arcade Regular',unlock:'Record a score in all 3 mini-games',description:'Same three initials on every machine.',metric:'miniGamesScored',target:3,mark:'3',group:'avatars',cosmetic:true},
  {id:'class-reunion',name:'Class Reunion',unlock:'Open a pack of 3 avatars you already own',description:'Oh good. Everybody’s here again.',metric:'duplicatePacks',target:1,mark:'3',group:'avatars',cosmetic:true},
  {id:'open-for-business',name:'Open for Business',unlock:'Buy and sell on the avatar marketplace',description:'Are you open on Sundays?',metric:'marketSides',target:2,mark:'2',group:'avatars',cosmetic:true},
  {id:'sampler',name:'One of Everything',unlock:'Open a Common, Uncommon, Rare and Legendary pack',description:'I just wanted to see what came in each one.',metric:'packTypes',target:4,mark:'4',group:'avatars',cosmetic:true},
  {id:'badge-collector',name:'Badge Collector',unlock:'Earn 10 other achievements',description:'Yes, there’s a badge for having badges.',metric:'badgeCount',target:10,mark:'10',group:'collection',cosmetic:true},
  {id:'secret-handshake',name:'Secret Handshake',unlock:'Discover 5 hidden achievements',description:'Who told you about this place?',metric:'hiddenCount',target:5,mark:'5',group:'collection',cosmetic:true}
 );
 const hiddenGoal=definitions.find(a=>a.id==='secret-handshake');
 const activeMetrics={bestStreak:'currentStreak',winStreak:'currentWinStreak',podiumStreak:'currentPodiumStreak'};
 const tierTargets={
  'save-my-spot':[3,5],'staying-put':[3,7,14,30],'silver-service':[3,10,25,50],'bronze-age':[3,10,25,50],
  yearbook:[10,25,50,75],wrappers:[5,25,50,100],'high-beams':[3,5,10],'badge-collector':[10,25,50,75],
  'commercial-break':[5,25,50,100],'another-quarter':[5,25,100,250],'lost-track':[10,30,60,180],'seeing-double':[2,5,10,25],'common-collection':[1,5,10,18],'uncommon-collection':[1,3,6,12],'rare-collection':[1,3,5,8],'legendary-collection':[1,2,4],'branching-out':[2,4,6],'century-club':[100,365,1000],'repeat-performance':[5,10,25,50,100],'specialist':[10,25,50,100],'clean-sweep':[1,5,10,25],'double-digits':[10,25,50,100],'frequent-flyer':[10,25,50,100],'full-house':[1,7,30,100,365]};
 const hiddenIds=new Set([
  'three-by-three','by-a-nose','class-reunion','open-for-business','sampler','secret-handshake',
  'two-sports','medal-drawer','would-have-been','overtime','appeal','range','market-buyer','market-seller','santas-naughty-list','mighty-have-fallen','the-full-range','top-billing','other-way-round','i-was-done','still-looks-good','any-movement','just-being-thorough','wooden-spoon','plot-twist','late-bloomer','peaked-early','all-or-nothing','bookends','perfectly-average','board-certified']);
 const count=value=>Number.isSafeInteger(value)&&value>0?value:0;
 function evaluate(stats={}){
  const games=Object.keys(gameNames);
  const perfect=game=>count(stats.perfectByGame?.[game]);
  const metrics={
   ...stats,
   ...Object.fromEntries(games.map(game=>['perfect-'+game,perfect(game)])),
   specialist:Math.max(...games.map(perfect)),
   regularCategories:games.filter(game=>count(stats.completedByGame?.[game])>=5).length,
   perfectCategories:games.filter(perfect).length,
   perfectSports:['nfl','mlb'].filter(perfect).length,
   medalSets:Math.min(...[stats.wins,stats.silver,stats.bronze].map(count)),
   marketSides:[stats.marketBuyer,stats.marketSeller].filter(count).length,
   medalTypes:[stats.wins,stats.silver,stats.bronze].filter(count).length,
   halves:[stats.earlyPeaks,stats.lateBloomers].filter(count).length,
   bestFourGameScore:count(stats.bestFourGameScore)<=60?count(stats.bestFourGameScore):0
  };
  // Resolve hidden discoveries first so Secret Handshake counts toward Badge Collector.
  // Count a family once across all tiers and never count a badge toward itself.
  const earned=definitions.filter(a=>a.group!=='collection'&&count(metrics[a.metric])>=a.target);
  metrics.hiddenCount=earned.filter(a=>hiddenIds.has(a.id)).length;
  metrics.badgeCount=earned.length+Number(metrics.hiddenCount>=hiddenGoal.target);
  return definitions.map(item=>{
   const value=count(metrics[item.metric]),active=activeMetrics[item.metric];
   const progressValue=active?count(stats[active]):value;
   const levels=tierTargets[item.id]||[item.target],earnedLevels=levels.filter(n=>value>=n),nextTarget=levels.find(n=>n>value);
   return {...item,value,earned:value>=item.target,progress:Math.min(progressValue,item.target),
    hidden:(hiddenIds.has(item.id)||item.exclusive===true)&&value<item.target,
    displayMark:levels.length>1&&earnedLevels.length?String(earnedLevels.at(-1)):item.mark,
    level:earnedLevels.length,nextTarget,tierProgress:Math.min(progressValue,nextTarget||levels.at(-1)),levels};
  });
 }
 function tierRequirement(item,target){if(item.avatarTier)return `Unlock ${target} ${item.avatarTier} avatar${target===1?'':'s'}`;if(item.id==='full-house'&&target>1)return `Finish your four games on ${target} days`;if(item.id==='clean-sweep'&&target>1)return `Score 60/60 in your four games on ${target} days`;return item.unlock.replace(String(item.target),String(target));}
 // Only catalog metadata belongs here. Player progress and rarity change per request.
 const byId=new Map(definitions.map(item=>[item.id,item]));
 const tiers=new Map();
 for(const [family,levels] of Object.entries(tierTargets)){
  for(let index=1;index<levels.length;index++){
   const target=levels[index];
   tiers.set(family+'-level-'+target,{item:byId.get(family),index,target});
  }
 }
 function lookup(id){
  const base=byId.get(id);
  if(base)return base;
  const tier=tiers.get(id);
  if(!tier)return null;
  // Base definitions are shared. A tier is still a fresh object on every read.
  const {item,index,target}=tier;
  return {...item,id,familyId:item.id,tier:true,name:item.name+' · Level '+(index+1),target,mark:String(target),unlock:tierRequirement(item,target)};
 }
 function isHidden(id){const item=lookup(id);return !!item&&hiddenIds.has(item.familyId||item.id);}
 function notices(ids){const grouped=new Map();for(const id of [...new Set(Array.isArray(ids)?ids:[])]){const item=lookup(id);if(!item)continue;const family=item.familyId||item.id,previous=grouped.get(family),ackIds=[...(previous?.ackIds||[]),id];grouped.set(family,{...(!previous||item.target>previous.target?item:previous),ackIds});}return [...grouped.values()].sort((a,b)=>Number(!!b.exclusive)-Number(!!a.exclusive));}
 function unlockIds(stats){return evaluate(stats).flatMap(a=>!a.earned?[]:[a.id,...a.levels.slice(1).filter(n=>a.value>=n).map(n=>a.id+'-level-'+n)]);}
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // Rarity measures recorded ownership, not the difficulty of the unlock rule.
 const rarityBands=[{key:'common',label:'Common',minimum:.5},{key:'uncommon',label:'Uncommon',minimum:.2},{key:'rare',label:'Rare',minimum:.05},{key:'legendary',label:'Legendary',minimum:0}];
 function rarity(id,snapshot,{earned=false}={}){
  if(lookup(id)?.exclusive)return {key:'ultra-legendary',label:'Ultra Legendary',exclusive:true};
  if(!lookup(id)||!Number.isSafeInteger(snapshot?.population)||snapshot.population<1||!snapshot.counts||typeof snapshot.counts!=='object')return null;
  if(!Object.hasOwn(snapshot.counts,id))return null;
  const owners=snapshot.counts[id];
  if(!Number.isSafeInteger(owners)||owners<0||owners>snapshot.population||(earned&&owners===0))return null;
  const rate=owners/snapshot.population,band=rarityBands.find(b=>rate>=b.minimum);
  return {...band,owners,population:snapshot.population,percentage:rate*100};
 }
 function sortByRarity(items,snapshot){return items.map((item,index)=>({item,index,r:rarity(item.id,snapshot,{earned:true})})).sort((a,b)=>Number(!!b.r?.exclusive)-Number(!!a.r?.exclusive)||(a.r?.owners??Infinity)-(b.r?.owners??Infinity)||a.index-b.index).map(a=>a.item);}
 function rarityLabel(id,snapshot,options){const r=rarity(id,snapshot,options);if(!r)return '';if(r.exclusive)return '<span class="achievement-rarity rarity-ultra-legendary" title="Only one player can earn this badge">Ultra Legendary</span>';const percent=r.percentage>0&&r.percentage<1?'Less than 1':String(Math.floor(r.percentage*10)/10);return `<span class="achievement-rarity rarity-${r.key}" title="${percent}% of players sharing badges have earned this">${r.label}</span>`;}
 function displayedId(item,{next=false}={}){const target=next?item.nextTarget:item.levels?.[Math.max(0,item.level-1)];return target&&target!==item.levels?.[0]?item.id+'-level-'+target:item.id;}
 // Individual badge symbols share the app palette and stroke weight.
 const santaHat='<path d="M28 46C30 31 40 22 52 22c10 0 17 7 18 15-6-4-11-4-15-1l5 10"/><rect x="24" y="46" width="48" height="11" rx="5.5"/><circle cx="72" cy="41" r="5"/>';
 const artwork={
  'save-my-spot':'<path d="M30 42V25h40v17M32 50h36v10H32ZM38 42v8m24-8v8M43 60 30 76m27-16 13 16M35 70h30"/><path d="M45 33h10"/>',
  'staying-put':'<rect x="24" y="30" width="52" height="44" rx="5"/><path d="M24 43h52M37 24v12m26-12v12M32 58l4 4 6-8m3 4 4 4 6-8m3 4 4 4 6-8"/>',
  'silver-service':'<circle cx="50" cy="50" r="13"/><path d="M22 28v13a5 5 0 0 0 10 0V28m-5 0v44M76 72V28q-10 7-9 23h9"/>',
  'bronze-age':'<path d="M38 24h24l-5 10v5c0 7 12 8 12 18 0 7-8 14-13 16v4H44v-4c-5-2-13-9-13-16 0-10 12-11 12-18v-5zM43 34h14M34 50h32m-33 14h34M43 39c-21-10-24 11-12 18m26-18c21-10 24 11 12 18M40 57h3m5 0h4m5 0h3"/>',
  'three-by-three':'<circle cx="32" cy="32" r="6"/><circle cx="50" cy="32" r="6"/><circle cx="68" cy="32" r="6"/><circle cx="32" cy="50" r="6"/><circle cx="50" cy="50" r="6"/><circle cx="68" cy="50" r="6"/><circle cx="32" cy="68" r="6"/><circle cx="50" cy="68" r="6"/><circle cx="68" cy="68" r="6"/>',
  'by-a-nose':'<path d="M29 77V23m0 4c17-12 26 10 44 0v30c-18 10-27-12-44 0m0-15c17-12 26 10 44 0M44 24v30m14-25v30"/>',
  'yearbook':'<rect x="28" y="22" width="45" height="56" rx="3"/><path d="M36 22v56M45 58c1-12 18-12 19 0M46 67h17"/><circle cx="54.5" cy="40" r="6"/>',
  'wrappers':'<path d="M29 36l10 5 10-6 10 5 12-5v42H29ZM30 69h40M26 24l42-5 1 8-11 4-10-5-10 6-11-1ZM50 46l3 6 7 2-7 3-3 6-3-6-7-3 7-2z"/>',
  'high-beams':'<path d="M42 32q4 20 0 36C12 68 12 32 42 32ZM55 34l21-6M56 45h23M56 55h23m-24 11 21 6"/>',
  'arcade-floor':'<path d="M33 23h37v10l-6 3v20l6 8v13H30V64l6-8V36l-3-3ZM33 33h37M36 56h28M30 64h40M45 71h10M46 42h8v7h-8z"/>',
  'class-reunion':'<circle cx="50" cy="39" r="9"/><circle cx="29" cy="44" r="7"/><circle cx="71" cy="44" r="7"/><path d="M36 69v-4a14 14 0 0 1 28 0v4ZM36 56q-13-5-16 10h10m34-10q13-5 16 10H70"/>',
  'open-for-business':'<path d="M25 43l6-16h38l6 16a6.25 6.25 0 0 1-12.5 0 6.25 6.25 0 0 1-12.5 0 6.25 6.25 0 0 1-12.5 0 6.25 6.25 0 0 1-12.5 0ZM41 27l-3.5 16M50 27v16m9-16 3.5 16M29 49v24h42V49M38 73V57h12v16m8-16h6v7h-6z"/>',
  'sampler':'<rect x="26" y="26" width="48" height="48" rx="5"/><path d="M26 50h48M50 26v48M58 33h8v9h-8zM33 67l5-10 5 10zM62 56l6 6-6 6-6-6z"/><circle cx="38" cy="38" r="5"/>',
  'badge-collector':'<path d="M25 25h50v41L50 80 25 66zM36 36h28v23l-14 8-14-8zM44 48l5 5 8-9"/>',
  'secret-handshake':'<path d="M22 37l10-8 12 8m-22 0 5 19 21 16q6 3 8-4 7 1 7-6 7-1 5-8L51 41l-8 7c-6 4-11-2-7-6l13-11 16 4 7-5 6 18-10 6m-5 8-10-8m3 14-9-7M26 51l7-17m32 1 7 15"/>',
  'no-map':'<circle cx="50" cy="50" r="28"/><path d="M50 22v6m0 44v6M22 50h6m44 0h6M66 34l-10 22-22 10 10-22zM44 44l12 12"/>',
  'credits':'<path d="M23 43h54v28a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4zM23 43l-3-11 53-12 3 11zM34 29l10 9m7-13 10 9M44 52l14 8-14 8z"/>',
  'there-in-person':'<path d="M21 40l29-16 29 16ZM26 46h48M29 46v20m14-20v20m14-20v20m14-20v20M26 66h48m-53 7h58"/><circle cx="50" cy="34" r="1.5"/>',
  'field-notes':'<path d="M40 38c0-14 20-14 20 0M44 29l-5-6m17 6 5-6M33 44h34M50 44v31M33 47l-9-5-2-8m11 20H21m13 8-9 6-1 7M67 47l9-5 2-8M67 54h12M66 62l9 6 1 7"/><rect x="33" y="37" width="34" height="39" rx="16"/>',
  'booth-review':'<path d="M25 74C19 44 44 19 75 25 81 56 56 81 25 74ZM25 53l21 21M53 26l21 21M39 61l22-22m-21 14 7 7m-1-13 7 7m-1-13 7 7"/>',
  'perfect-game':'<circle cx="50" cy="50" r="28"/><path d="M30 31q21 19 0 38m40-38q-21 19 0 38M34 43l7-3m-5 10h8m-10 7 7 3m25-17-7-3m5 10h-8m10 7-7 3"/>',
  'round-trip':'<path d="M31 36a23 23 0 0 1 41 13l6-7m-6 7-8-6M69 64a23 23 0 0 1-41-13l-6 7m6-7 8 6"/><circle cx="50" cy="50" r="7"/>',
  'full-set':'<path d="M50 22l24 14v28L50 78 26 64V36ZM26 36l24 14 24-14M50 50v28M38 29l24 14v28M62 29 38 43v28M26 50l24 14 24-14"/>',
  'fifty-club':'<path d="M44 33H28l-2 16h9a10 10 0 1 1-9 15"/><rect x="55" y="33" width="20" height="36" rx="10"/>',
  'usual-table':'<path d="M24 53h52l-5-10H29ZM34 53l-5 20m37-20 5 20M25 61h50M39 30h17v6a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7Zm17 1h3a4 4 0 0 1 0 8h-4M45 24v-4m6 4v-4"/>',
  'two-sports':'<path d="M23 56Q23 29 50 29t27 27zM38 56q0-27 12-27t12 27M23 56q-2 18 12 14l19-5 17 1q7 0 6-10"/><circle cx="50" cy="26" r="2"/>',
  'medal-drawer':'<path d="M21 27h58M24 27l5 17 5-17m11 0 5 29 5-29m11 0 5 17 5-17"/><circle cx="29" cy="53" r="9"/><circle cx="71" cy="53" r="9"/><circle cx="50" cy="67" r="11"/><path d="M47 65l3-3v10"/>',
  'would-have-been':'<path d="M27 60l31-31 13 13-31 31-17 4zM58 29l5-5a5 5 0 0 1 7 0l6 6a5 5 0 0 1 0 7l-5 5M27 60l13 13M52 35l13 13M54 75h21"/>',
  'overtime':'<circle cx="50" cy="50" r="27"/><path d="M50 23v6m0 42v6M23 50h6m42 0h6M50 36v14l12 8"/>',
  'appeal':'<path d="M27 68h28v7H27zM26 43l21-21 7 7-21 21zm13 11 21-21 7 7-21 21zM33 44l8 8m7-23 8 8m0 15 17 17a4 4 0 0 0 6-6L62 46"/>',
  'range':'<path d="M50 22v56M40 26a25 25 0 0 0 0 48m20-48a25 25 0 0 1 0 48M31 46h5m28 0h5M31 57q3 8 10 8m18-8q7 0 10 8"/>',
  'market-buyer':'<path d="M20 23h9l9 37h33l8-26H34M53 21v24m-9-8 9 9 9-9"/><circle cx="41" cy="72" r="4"/><circle cx="68" cy="72" r="4"/>',
  'market-seller':'<path d="M22 47V21h26l30 30-26 26Z M41 52l8 8 14-15"/><circle cx="34" cy="33" r="4"/>',
  'commercial-break':'<rect x="21" y="34" width="58" height="40" rx="6"/><path d="m38 21 12 13 12-13M31 74v5m38-5v5M44 45l15 9-15 9Z"/>',
  'another-quarter':'<path d="M46 38v14m8-14v14M26 52h48l6 13v12H20V65Zm-6 13h60M32 59h7m20 0h9"/><circle cx="50" cy="30" r="9"/>',
  'lost-track':'<circle cx="50" cy="54" r="24"/><path d="M50 40v15l11 6M44 20h12m-6 0v10m17 7 6-6m-3-3 6 6"/>',
  'seeing-double':'<rect x="32" y="32" width="43" height="44" rx="6"/><path d="M24 62V27a4 4 0 0 1 4-4h35M45 47v4m17-4v4M45 60q8 10 17 0"/>',
  'first-glimmer':'<path d="m50 22 7 18 19 7-19 7-7 18-7-18-19-7 19-7ZM72 23v10m-5-5h10M48 42l4-3v14M43 80h14"/>',
  'thats-shiny':'<path d="m47 25 7 17 18 7-18 7-7 18-7-18-18-7 18-7ZM73 22v13m-6-6h12M71 70v9m-4-5h8"/>',
  'common-collection':'<rect x="32" y="27" width="39" height="49" rx="3"/><path d="M25 35v49h38"/><circle cx="51.5" cy="45" r="7"/><path d="M40 66v-3c0-12 23-12 23 0v3"/>',
  'uncommon-collection':'<rect x="24" y="24" width="52" height="56" rx="3"/><path d="M34 24v56M25 36h9m-9 17h9m-9 17h9"/><circle cx="55" cy="44" r="7"/><path d="M43 67v-3c0-12 24-12 24 0v3"/>',
  'rare-collection':'<path d="m50 20 29 31-29 31-29-31Z"/><circle cx="50" cy="43" r="8"/><path d="M36 64c0-14 28-14 28 0"/>',
  'legendary-collection':'<path d="m28 31 11 8 11-15 11 15 11-8-6 23H34ZM36 60h28"/><circle cx="50" cy="71" r="7"/><path d="M36 88c0-12 28-12 28 0"/>',

  'santas-nice-list':santaHat+'<path d="m36 73 10 10 19-21"/>',
  'santas-naughty-list':santaHat+'<path d="m40 65 19 17m0-17L40 82"/>',
  'ball-drop-2027':'<path d="M50 18v12m0 36v17M38 83h24"/><circle cx="50" cy="48" r="18"/><ellipse cx="50" cy="48" rx="8" ry="18"/><path d="M32 48h36M35 38h30m-30 20h30"/>',
  'waiting-up-for-santa':'<g transform="translate(7 2) scale(.86)">'+santaHat+'</g><circle cx="50" cy="73" r="17"/><path d="M50 62v12l-8-8M39 86l-4 6m26-6 4 6"/>',

  'mighty-have-fallen':'<path d="M28 29l11 9 11-16 11 16 11-9-6 25H34ZM36 61h28M39 70l23 13m-11 1 11-1-2-11"/>',
  'the-full-range':'<path d="M29 25h42M29 79h42M42 67V37m-8 8 8-8 8 8M58 37v30m-8-8 8 8 8-8"/>',
  'first-to-sixty':'<path d="M36 28h28v19c0 18-28 18-28 0ZM36 34H25v7c0 8 6 12 14 12m25-19h11v7c0 8-6 12-14 12M50 61v14M36 77h28M45 39l5-5v17m-8 6h16M25 23l-4-5m54 5 4-5M50 20v-7"/>',
  "top-billing":'<circle cx="28" cy="28" r="2"/><circle cx="28" cy="39" r="2"/><circle cx="28" cy="50" r="2"/><circle cx="28" cy="61" r="2"/><circle cx="28" cy="72" r="2"/><path d="M39 28h34M39 39h34M39 50h34M39 61h34M39 72h34"/>',
  "other-way-round":'<path d="M35 23h34M35 36h26M35 49h18M35 62h10M25 27v43h48m-8-8 8 8-8 8"/>',

  "first-one-down":"<path d=\"M30 76V26h40l-8 12 8 12H30M42 36l6 6 10-12M23 79h22\"/>",
  "branching-out":"<path d=\"M50 78V50M50 50 28 28m0 0v17m0-17h17M50 50l22-22m0 0H55m17 0v17\"/>",
  "extra-credit":'<path d="M27 25h23l12 12v40H27ZM50 25v13h12M35 48l4 4 7-8m-11 19 4 4 7-8M54 51h7m-7 14h7M73 51v16m-8-8h16"/>',
  "i-was-done":'<path d="M27 78V24h32v54M22 78h42M35 39l5 5 9-11M37 58h9M59 57h21m-8-8 8 8-8 8"/>',
  "back-again":"<path d=\"M27 31h46v44H27ZM27 43h46M39 25v12m22-12v12M38 55h8v8h-8m16-8h8v8h-8\"/>",

  "plus-one":"<circle cx=\"40\" cy=\"38\" r=\"10\"/><path d=\"M22 72v-8c0-19 36-19 36 0v8M65 38v22m-11-11h22\"/>",
  "group-chat":"<path d=\"M24 28h52v34H51L37 76V62H24Z\"/><circle cx=\"37\" cy=\"45\" r=\"2\" fill=\"currentColor\"/><circle cx=\"50\" cy=\"45\" r=\"2\" fill=\"currentColor\"/><circle cx=\"63\" cy=\"45\" r=\"2\" fill=\"currentColor\"/>",
  "recruiting-department":"<path d=\"M27 35h46v40H27ZM40 35v-9h20v9M27 49h46M46 46h8v9h-8\"/><path d=\"M36 64h28\"/>",
  "still-looks-good":"<path d=\"M23 50c15-24 39-24 54 0-15 24-39 24-54 0Z\"/><circle cx=\"50\" cy=\"50\" r=\"10\"/><path d=\"M28 32v-9h12m20 0h12v9M28 68v9h12m20 0h12v-9\"/>",
  "any-movement":"<path d=\"M28 39h10v34H28Zm17 14h10v20H45Zm17-24h10v44H62ZM25 78h50M28 24h25m-6-6 6 6-6 6\"/>",
  "just-being-thorough":"<path d=\"M28 24h44v54H28ZM38 37h15m-15 10h24m-24 10h24m-24 10h13\"/><circle cx=\"65\" cy=\"65\" r=\"12\"/><path d=\"m74 75 7 7m-21-17 4 4 7-8\"/>",

  'getting-going':'<path d="m43 38 9-13 10 16c12 17 5 30-11 30-14 0-22-12-15-24l4-7 3 9 5-9Z"/><path d="m48 63 4-10 5 9"/>',
  'weekly-regular':'<rect x="27" y="31" width="46" height="40" rx="2"/><path d="M27 42h46M38 25v12m24-12v12m-24 15 8 8 17-14"/>',
  'standing-appointment':'<circle cx="50" cy="49" r="23"/><path d="M50 32v18l12 7M35 22l-9 9m39-9 9 9M35 73l-5 6m35-6 5 6"/>',
  'century-club':'<path d="M25 40 35 58h30l10-18-16 7-9-19-9 19Z M35 65h30M39 72h22"/><path d="M22 33v-6m56 6v-6M50 19v-6"/>',
  'nailed-it':'<circle cx="50" cy="50" r="24"/><circle cx="50" cy="50" r="14"/><path d="m40 50 7 7 16-18"/>',
  'repeat-performance':'<path d="M34 28h34v40H34Z M27 35v40h34M42 44l7 7 11-13M42 59h17"/>',
  'specialist':'<circle cx="45" cy="45" r="18"/><path d="m58 59 15 16M37 45l6 6 12-14"/>',
  'clean-sweep':'<path d="M47 52V24a3 3 0 0 1 6 0v28M42 52h16v8H42Z"/><path d="m42 60-9 17c10 5 24 5 34 0l-9-17M44 65l-4 11m10-11v14m6-14 4 11"/>',
  'top-of-the-heap':'<path d="M36 27h28v21c0 19-28 19-28 0Z M36 33H25v8c0 9 6 13 14 13m25-21h11v8c0 9-6 13-14 13M50 62v12M38 76h24"/><path d="m45 43 5-7v16"/>',
  'hat-trick':'<path d="M29 59h42v11H29Z M36 59V34h28v25M36 49h28"/><path d="m32 22 3 5 5 1-4 4 1 5-5-2-5 2 1-5-4-4 5-1m38-5 3 5 5 1-4 4 1 5-5-2-5 2 1-5-4-4 5-1"/>',
  'double-digits':'<ellipse cx="62" cy="50" rx="11" ry="18"/><path d="M26 38l7-6v35M25 77h50"/>',
  'three-peat':'<path d="m23 42 7-8 7 8-7 8Z m20-12 7-8 7 8-7 8Z m20 12 7-8 7 8-7 8Z M30 55v16h40V55M50 44v27M24 78h52"/>',
  'silver-lining':'<path d="m32 26 10 22m26-22L58 48M39 26l11 19 11-19"/><circle cx="50" cy="62" r="18"/><path d="M44 57c0-8 15-8 12 1L44 70h14"/>',
  'podium-finish':'<path d="M25 72V51h17v21m0 0V33h18v39m0 0V58h16v14M22 78h56"/><path d="m45 25 5-7 5 7"/>',
  'frequent-flyer':'<path d="M31 26h35v50H31Z M38 26v50M46 36h13m-13 6h13M48 64l12-15-4 17-8-2-5 4 1-7Z"/>',
  'photo-finish':'<path d="M30 79V24h42v31H30M40 24v31m11-31v31m10-31v31M30 34h42M30 45h42"/><path d="M30 24h10v10H30Zm21 0h10v10H51ZM40 34h11v11H40Zm21 0h11v11H61ZM30 45h10v10H30Zm21 0h10v10H51Z" fill="currentColor" stroke="none"/>',
  'wooden-spoon':'<ellipse cx="50" cy="38" rx="13" ry="17"/><path d="M46 54v23c0 6 8 6 8 0V54M45 33c-3 3-3 8-1 11"/>',
  'plot-twist':'<path d="M28 70h15c20 0 21-35 1-35H30m0 0 9-9m-9 9 9 9M55 70h17m-7-7 7 7-7 7"/>',
  'so-close':'<path d="M28 28h44v44H28Z M28 43h44M28 58h29M43 28v44M58 28v29"/><path d="M62 62h14v14H62Z" stroke-dasharray="3 4"/>',
  'full-house':'<path d="m24 44 26-22 26 22M30 41v35h40V41M44 76V58h13v18M38 43h7v7h-7m18-7h7v7h-7"/>',
  'late-bloomer':'<path d="M50 77V48m0 15c-14 0-21-7-21-15 14 0 21 7 21 15m0-7c13 0 21-7 21-15-14 0-21 7-21 15"/><path d="M50 45c-21-2-22-17-10-17 0-15 20-15 20 0 12 0 11 15-10 17Z"/>',
  'peaked-early':'<path d="m23 72 23-43 31 43M36 47l10-18 13 18-9-5-8 8Z M46 29V18h17l-6 6 6 5H46"/>',
  'all-or-nothing':'<circle cx="50" cy="50" r="24"/><path d="M50 26a24 24 0 0 1 0 48Z" fill="currentColor"/><circle cx="38" cy="50" r="5"/><path d="m62 41 3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1Z" fill="var(--paper)" stroke="none"/>',
  'bookends':'<path d="M26 31h9v42h-9Z M65 31h9v42h-9Z M42 38v28m8-28v28m8-28v28M22 78h56"/>',
  'perfectly-average':'<path d="M25 65h10V49H25Zm20 0h10V36H45Zm20 0h10V24H65Z M22 45h56" stroke-dasharray="0"/><path d="M22 78h56"/>',
  'board-certified':'<path d="M29 26h42v50H29Z M40 26v8h20v-8M38 46l3 3 5-6m-8 17 3 3 5-6M53 46h10m-10 14h10"/>'
 };
 // Measured drawing centers keep asymmetric symbols balanced in each frame.
 const glyphCenters={
  'save-my-spot':[50,50.5],'staying-put':[50,49],'silver-service':[49,50],'bronze-age':[50,50.5],
  'three-by-three':[50,50],'by-a-nose':[51,50],yearbook:[50.5,50],wrappers:[48.5,48],
  'high-beams':[49,50],'arcade-floor':[50,50],'class-reunion':[50,49.5],'open-for-business':[50,50],
  sampler:[50,50],'badge-collector':[50,52.5],'secret-handshake':[50,51],
  'no-map':[50,50],credits:[48.5,47.5],'there-in-person':[50,48.5],'field-notes':[50,49.5],
  'booth-review':[50,49.5],'perfect-game':[50,50],'round-trip':[50,50],'full-set':[50,50],
  'fifty-club':[50.5,51],'usual-table':[50,46.5],'two-sports':[50,47.35],'medal-drawer':[50,52.5],
  'would-have-been':[50.2,49.8],overtime:[50,50],appeal:[53,48.5],range:[50,50],
  "commercial-break":[50,50],"another-quarter":[50,49],"lost-track":[51,49],"seeing-double":[49.5,49.5],"first-glimmer":[50.5,51],"thats-shiny":[50.5,50.5],"common-collection":[48,55.5],"uncommon-collection":[50,52],"rare-collection":[50,51],"legendary-collection":[50,56],"santas-nice-list":[50.5,52.5],"santas-naughty-list":[50.5,52],"ball-drop-2027":[50,50.5],"waiting-up-for-santa":[50.5,56.5],"mighty-have-fallen":[50,52.5],"the-full-range":[50,52],"first-to-sixty":[50,45],"top-billing":[49.5,50],"other-way-round":[49,50.5],"extra-credit":[54,51],"i-was-done":[51,51],"first-one-down":[46.5,52.5],"branching-out":[50,53],"back-again":[50,50],"plus-one":[49,50],"group-chat":[50,52],"recruiting-department":[50,50.5],"still-looks-good":[50,50],"any-movement":[50,48],"just-being-thorough":[54.5,53],"getting-going":[50.734,48],"weekly-regular":[50,48],"standing-appointment":[50,50.5],"century-club":[50,42.5],"nailed-it":[50,50],"repeat-performance":[47.5,51.5],"specialist":[50,51],"clean-sweep":[50,50.875],"top-of-the-heap":[50,51.5],"hat-trick":[49.5,46],"double-digits":[50,54.5],"three-peat":[50,50],"silver-lining":[50,53],"podium-finish":[50,48],"frequent-flyer":[48.5,51],"photo-finish":[51,51.5],"wooden-spoon":[50,51.25],"plot-twist":[50,51.5],"so-close":[52,52],"full-house":[50,49],"late-bloomer":[50,46.875],"peaked-early":[50,45],"all-or-nothing":[50,50],"bookends":[50,54.5],"perfectly-average":[50,51],"board-certified":[50,51]};
 const frames={
  streaks:'M26 8h48l18 18v58L74 102H26L8 84V26Z',
  scores:'M12 10h76v69l-38 24L12 79Z',
  global:'m50 5 16 9 18 2 4 18 8 16-8 16-4 18-18 2-16 14-16-14-18-2-4-18-8-16 8-16 4-18 18-2Z'
 };
 function badge(achievement,earned){
  const item=achievement&&typeof achievement==='object'?achievement:lookup(achievement);
  const identity=item&&(item.familyId||item.id),glyph=artwork[identity];
  const tier=item&&(item.level>1?item.level:item.tier?(tierTargets[item.familyId]||[]).indexOf(item.target)+1:0);
  const center=glyphCenters[identity]||[50,49],faceY=item?.group==='streaks'?55:51;
  const glyphTransform=`translate(50 ${tier>1?faceY-5:faceY}) scale(${tier>1 ? .85 : 1}) translate(${-center[0]} ${-center[1]})`;
  return `<svg class="achievement-stamp" data-badge="${esc(glyph?identity:'celebration')}" viewBox="0 0 100 110" aria-hidden="true" focusable="false"><path d="${frames[item?.group]||frames.scores}" fill="${earned?'var(--accent)':'var(--paper)'}" stroke="currentColor" stroke-width="2"/><g class="achievement-glyph" transform="${glyphTransform}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${glyph||'<path d="m50 26 7 15 17 2-12 12 3 17-15-8-15 8 3-17-12-12 17-2Z"/>'}</g>${tier>1?`<path d="M35 83h30v18H35Z" fill="var(--ink)"/><text x="50" y="96" text-anchor="middle" fill="var(--paper)" font-family="Avenir Next,Arial" font-weight="800" font-size="12">${tier}</text>`:''}</svg>`;
 }

 function render(stats={}){
  const items=evaluate(stats),earned=items.filter(a=>a.earned);
  const priority={'clean-sweep':200,'first-to-sixty':1000,'three-peat':100,'double-digits':90,'frequent-flyer':80,'hat-trick':70,'photo-finish':65,'top-of-the-heap':60,'silver-lining':50,'podium-finish':40,'plot-twist':30,'wooden-spoon':20};
  let featured=[...earned.filter(a=>a.exclusive),...['streaks','scores','global'].flatMap(group=>earned.filter(a=>a.group===group).sort((a,b)=>(priority[b.id]||b.target)-(priority[a.id]||a.target)).slice(0,1))].filter((a,i,list)=>list.findIndex(b=>b.id===a.id)===i).slice(0,3);
  for(const item of earned)if(featured.length<3&&!featured.includes(item))featured.push(item);
  if(stats.rarity?.population>0)featured=sortByRarity(earned.map(a=>({...a,id:displayedId(a),baseId:a.id})),stats.rarity).slice(0,3).map(a=>({...a,id:a.baseId}));
  const next=items.filter(a=>!a.hidden&&a.nextTarget).map(a=>({...a,target:a.nextTarget,progress:a.tierProgress})).filter(a=>!activeMetrics[a.metric]||a.progress>0).sort((a,b)=>b.progress/b.target-a.progress/a.target).filter((a,i,list)=>list.findIndex(b=>b.metric===a.metric)===i).slice(0,2);
  const specialist=Object.entries(stats.perfectByGame||{}).filter(([game])=>gameNames[game]).sort((a,b)=>count(b[1])-count(a[1]))[0];
  const requirement=(item,{earned=false}={})=>{const target=earned?item.levels[Math.max(0,item.level-1)]:item.nextTarget||item.levels[item.levels.length-1]||item.target;return item.id==='specialist'&&specialist?`Get ${target} perfect ${gameNames[specialist[0]]} games`:tierRequirement(definitions.find(a=>a.id===item.id),target);};
  return `<section class="achievement-profile" aria-labelledby="achievements-title"><div class="achievement-stats"><div><strong>${count(stats.currentStreak)} ${count(stats.currentStreak)===1?'day':'days'}</strong><span>Current streak</span></div><div><strong>${count(stats.perfectGames)}</strong><span>Perfect games</span></div><div><strong>${count(stats.wins)}</strong><span>Global wins</span></div></div><div class="achievement-heading"><h2 id="achievements-title">Achievements</h2><p>${earned.length} earned</p></div>${featured.length?`<div class="achievement-featured">${featured.map(a=>`<div>${badge(a,true)}<h3>${esc(a.name)}</h3>${rarityLabel(displayedId(a),stats.rarity,{earned:true})}<p>${esc(requirement(a,{earned:true}))}</p></div>`).join('')}</div>`:'<p class="achievement-empty">Play a game or invite a friend to get started.</p>'}${next.length?`<div class="achievement-heading"><h2>Within reach</h2></div><div class="achievement-next">${next.map(a=>`<section><h3>${esc(a.name)}</h3>${rarityLabel(displayedId(a,{next:true}),stats.rarity)}<p>${esc(a.description)}</p><div class="achievement-progress-label"><span>${esc(requirement(a))}</span><strong>${a.progress} / ${a.target}</strong></div><div class="achievement-progress" role="progressbar" aria-label="${esc(a.name)}" aria-valuemin="0" aria-valuemax="${a.target}" aria-valuenow="${a.progress}"><span style="width:${a.progress/a.target*100}%"></span></div></section>`).join('')}</div>`:''}<details class="achievement-collection"><summary>View all achievements <span aria-hidden="true">↓</span></summary>${['starting','streaks','scores','categories','seasonal','friends','global','avatars','collection',...(earned.some(a=>a.group==='extras')?['extras']:[])].map(group=>`<section><h3 class="achievement-group">${{starting:'Starting out',streaks:'Streaks',scores:'Scores',categories:'Categories',seasonal:'Holidays',global:'Global leaderboard',friends:'Friends',avatars:'Avatars',collection:'Badge collection',extras:'A few extras'}[group]}</h3>${items.filter(a=>a.group===group&&!a.hidden).map(a=>`<article class="achievement-item ${a.earned?'is-earned':''}">${badge(a,a.earned)}<div><h3>${esc(a.name)}${a.earned?'<span class="achievement-earned">'+(a.level>1?'Level '+a.level:'Earned')+'</span>':''}</h3>${rarityLabel(displayedId(a,{next:!a.earned}),stats.rarity,{earned:a.earned})}<p>${esc(a.description)}</p><small>${esc(requirement(a,{earned:a.earned}))}${!a.earned&&a.nextTarget?` · ${a.tierProgress} / ${a.nextTarget}`:''}</small>${a.earned&&a.nextTarget?`<small>Next level: ${esc(requirement(a))} · ${a.tierProgress} / ${a.nextTarget}</small>`:''}</div></article>`).join('')}${group==='global'?'<p class="achievement-rules">Global badges use final daily standings with at least 5 players. Ties count.</p>':''}</section>`).join('')}</details></section>`;
 }
 return {definitions,evaluate,render,badge,lookup,isHidden,unlockIds,notices,rarityBands,rarity,rarityLabel,sortByRarity};
});
