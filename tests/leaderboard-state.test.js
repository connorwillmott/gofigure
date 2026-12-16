const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(blocked=false,data=new Map()){const events=[];const root={localStorage:{getItem:key=>{if(blocked)throw Error('blocked');return data.get(key)||null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');data.set(k,v);}},dispatchEvent:event=>events.push(event),addEventListener(){}};vm.runInNewContext(fs.readFileSync(require.resolve('../dist/leaderboard-state.js'),'utf8'),{window:root,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}}});return {api:root.GoFigureLeaderboardState,data,events};}
test('leaderboard preference defaults, validation and merge keep the last view',()=>{const {api,data,events}=setup();assert.deepEqual(JSON.parse(JSON.stringify(api.read())),{scope:'friends',game:'all',period:'today',globalDay:'today'});api.save({scope:'world'});api.save({game:'nfl',period:'week'});assert.equal(api.read().scope,'world');assert.equal(api.read().game,'nfl');assert.equal(api.read().period,'week');assert.equal(events.length,2);data.set('gofigure-leaderboard-view-v1',JSON.stringify({scope:'bad',game:'bad',period:'bad'}));assert.equal(api.read().scope,'friends');});
test('leaderboard preferences remain usable when browser storage is blocked',()=>{const {api}=setup(true);api.save({scope:'world',game:'mlb'});assert.equal(api.read().scope,'world');assert.equal(api.read().game,'mlb');});

test('new-game leaderboard filters remain selected across inline and standalone views',()=>{const {api}=setup();for(const game of ['history','nature']){api.save({scope:'world',game});assert.equal(api.read().game,game);assert.equal(api.read().scope,'world');}});

test('Global day is independent of Friends period and survives scope changes',()=>{const {api}=setup();api.save({scope:'world',globalDay:'yesterday',period:'week'});api.save({scope:'friends'});assert.equal(api.read().period,'week');api.save({scope:'world'});assert.equal(api.read().globalDay,'yesterday');api.save({globalDay:'future'});assert.equal(api.read().globalDay,'today');});
test('previous Pacific calendar day crosses year and DST without subtracting local hours',()=>{const {api}=setup();for(const [today,yesterday]of [['2027-01-01','2026-12-31'],['2026-03-09','2026-03-08'],['2026-11-02','2026-11-01']])assert.equal(api.date('yesterday',today),yesterday);assert.match(api.label('yesterday','2026-12-15'),/Yesterday · Tue, Dec 15/);});

test('every fresh visit starts Today while game/scope/period preferences stay remembered',()=>{
 const first=setup();first.data.set('gofigure-leaderboard-view-v1',JSON.stringify({scope:'world',game:'nfl',period:'week',globalDay:'yesterday'}));
 assert.equal(first.api.read().globalDay,'today');first.api.save({globalDay:'7'});assert.equal(first.api.read().globalDay,'7');assert.equal(JSON.parse(first.data.get('gofigure-leaderboard-view-v1')).globalDay,undefined);
 const next=setup(false,first.data);assert.deepEqual(JSON.parse(JSON.stringify(next.api.read())),{scope:'world',game:'nfl',period:'week',globalDay:'today'});
});
test('seven previous days are bounded and calendar-correct across the year and DST',()=>{
 const {api}=setup();for(const [today,expected]of [['2027-01-03','2026-12-27'],['2026-03-12','2026-03-05'],['2026-11-05','2026-10-29']])assert.equal(api.date('7',today),expected);
 for(const invalid of [-1,8,'08','1.5','2099-01-01','bad']){api.save({globalDay:invalid});assert.equal(api.read().globalDay,'today');}
 assert.match(api.controls('7','2026-12-09'),/aria-label="Previous day" disabled/);assert.match(api.controls('today','2026-12-16'),/aria-label="Next day" disabled/);assert.match(api.label('2','2026-12-14'),/Monday · Dec 14/);
});
