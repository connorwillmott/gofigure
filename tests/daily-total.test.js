const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../dist/games.js');
const state=(scores,index=5)=>({version:5,scoringVersion:2,index,rounds:scores.map(score=>({guesses:[],score}))});
const games=[{id:'country',name:'Country',date:'2026-12-05',shareIcon:'🌍',status:'available',storageKey:'today-country'},{id:'nfl',name:'NFL',date:'2026-12-05',shareIcon:'🏈',status:'available',storageKey:'today-nfl'},{id:'pop',name:'Pop Culture',date:'2026-12-05',shareIcon:'🎬',status:'available',storageKey:'today-pop'}];
const storage=values=>({getItem:key=>values[key]?JSON.stringify(values[key]):null});
test('daily points include completed rounds and banked board hits without counting a hit twice',()=>{
 const nfl=state([2,2,0,3,null],4);nfl.rounds[4].hits=[0,1,1];
 let summary=api.dailySummary(games,{storage:storage({'today-country':state([2,2,1,3,4]),'today-nfl':nfl})});
 assert.equal(summary.points,21);assert.equal(summary.possible,45);assert.equal(summary.hasActivity,true);
 nfl.rounds[4].score=2;
 summary=api.dailySummary(games,{storage:storage({'today-country':state([2,2,1,3,4]),'today-nfl':nfl})});
 assert.equal(summary.points,21);
});
test('zero-score completed games can share; a completely unplayed day is distinguished',()=>{
 const empty=api.dailySummary(games,{storage:storage({})});assert.equal(empty.points,0);assert.equal(empty.hasActivity,false);
 const zero=api.dailySummary(games,{storage:storage({'today-country':state([0,0,0,0,0])})});assert.equal(zero.points,0);assert.equal(zero.hasActivity,true);assert.equal(zero.possible,45);
});
test('unavailable games are excluded and another available game grows the total automatically',()=>{
 const next=[...games,{id:'mlb',name:'MLB',shareIcon:'⚾',status:'available',storageKey:'today-mlb'}];
 assert.equal(api.dailySummary(next,{storage:storage({})}).possible,60);
 assert.equal(api.dailySummary(next.map(g=>g.id==='pop'?{...g,status:'unavailable'}:g),{storage:storage({})}).possible,45);
 assert.equal(api.storageKey('mlb','MLB-001',{}),'go-figure-mlb-v1-MLB-001');
 assert.equal(api.releaseFor('mlb',{releases:[{date:'2026-12-06',id:'MLB-001',file:'day-1.json'}]},'2026-12-06').file,'/mlb/day-1.json');
});
test('a missing game blocks incomplete totals from being shared',()=>{
 const summary=api.dailySummary(games.map(g=>g.id==='nfl'?{...g,status:'error'}:g),{storage:storage({})});
 assert.equal(summary.incomplete,true);assert.equal(api.dailyShareText(summary,'2026-12-05'),'');
});
test('daily shares use the Pacific date, each game, partial state and the root referral link',()=>{
 const summary=api.dailySummary(games,{storage:storage({'today-country':state([2,2,1,3,4]),'today-nfl':state([2,1,null,null,null],2)})});
 const text=api.dailyShareText(summary,'2026-12-05');
 assert.match(text,/Dec 5, 2026/);assert.match(text,/🌍 World: 12\/15/);assert.match(text,/🏈 NFL: 3\/15 · Playing/);assert.match(text,/🎬 Pop Culture: Not played/);assert.match(text,/Total: 15\/45/);assert.match(text,/Can you beat me\?/);assert.ok(text.endsWith('https://playgofigure.com/?ref=scorecard'));assert.doesNotMatch(text,/game=|RF-/);
});
test('only current edition keys contribute, preserving yesterday and malformed saves',()=>{
 const summary=api.dailySummary(games,{storage:storage({'yesterday-country':state([2,2,2,4,5]),'today-nfl':{broken:true}})});
 assert.equal(summary.points,0);assert.equal(summary.possible,45);assert.equal(summary.hasActivity,false);
});
test('a completed day requires every available game, including zero scores, and trustworthy metadata',()=>{
 const done=Object.fromEntries(games.map(g=>[g.storageKey,state([0,0,0,0,0])]));assert.equal(api.dailySummary(games,{storage:storage(done)}).allComplete,true);
 for(const replacement of [null,state([2,null,null,null,null],1),{broken:true}]){assert.equal(api.dailySummary(games,{storage:storage({...done,'today-nfl':replacement})}).allComplete,false);}
 assert.equal(api.dailySummary(games.map(g=>g.id==='nfl'?{...g,status:'error'}:g),{storage:storage(done)}).allComplete,false);
 assert.equal(api.dailySummary([],{storage:storage(done)}).allComplete,false);
 assert.equal(api.dailySummary([...games,{id:'mlb',status:'unavailable'}],{storage:storage(done)}).allComplete,true);
});
