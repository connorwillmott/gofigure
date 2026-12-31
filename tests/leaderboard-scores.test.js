const test=require('node:test'),assert=require('node:assert/strict'),scores=require('../dist/leaderboard-scores'),{build}=require('../lib/leaderboard');
const row={playerId:'sample',name:'Andrew',points:55,played:4,games:[{game:'nfl',points:15,played:1,possible:15},{game:'country',points:12,played:1,possible:15},{game:'pop',points:14,played:1,possible:15},{game:'nature',points:14,played:1,possible:15}]};
test('shared score disclosure lists only validated totals, includes zero and uses consistent game order',()=>{assert.deepEqual(scores.games(row).map(x=>x.game),['country','pop','nature','nfl']);const part=scores.score(row,{possible:60,prefix:'home',index:0});assert.match(part.value,/aria-expanded="false"/);assert.match(part.value,/Game scores for Andrew: 55 out of 60 points/);assert.match(part.details,/hidden/);assert.match(part.details,/Nature & Science/);assert.doesNotMatch(part.details,/History/);const definitions=require('../dist/games').definitions,all={...row,points:definitions.length*15,played:definitions.length,games:definitions.map(d=>({game:d.id,points:15,played:1,possible:15}))},html=scores.score(all,{possible:420,prefix:'all',index:0}).details;for(const d of definitions){assert.ok(html.includes(d.shareIcon));assert.ok(html.includes(d.name));}assert.ok(html.includes('aria-hidden="true"'));const zero={...row,points:0,games:row.games.map(g=>({...g,points:0}))};assert.equal(scores.games(zero).length,4);assert.match(scores.score(zero,{possible:60,prefix:'home',index:1}).details,/0\/15/);});
test('missing, inconsistent or duplicate game breakdowns fail closed, without inventing a score',()=>{for(const games of [undefined,[],[...row.games,row.games[0]],row.games.map(g=>({...g,possible:60})),row.games.slice(0,3),[{game:'other',points:55,played:4,possible:60}]]){const part=scores.score({...row,games},{possible:60,prefix:'home',index:0});assert.equal(part.details,'');assert.equal(part.value,'<strong>55/60</strong>');}});
test('row disclosure escapes names and scopes its remembered state by filter/date and player',()=>{const malicious={...row,name:'<img onerror="bad">'},part=scores.score(malicious,{possible:60,prefix:'home',index:0,view:'today'});assert.doesNotMatch(part.value,/<img/);assert.match(part.value,/&lt;img/);const expanded=new Set([JSON.stringify(['today','sample'])]);assert.doesNotMatch(scores.score(row,{possible:60,prefix:'home',index:0,view:'today',expanded}).details,/ hidden/);assert.match(scores.score(row,{possible:60,prefix:'home',index:0,view:'tomorrow',expanded}).details,/ hidden/);assert.equal(scores.score(row,{possible:60,prefix:'home',index:0,enabled:false}).details,'');});
test('Friends breakdown excludes for-fun games and reconciles exactly with totals across days',()=>{const date='2026-12-14',data={people:[{id:'a'}],start:date,end:'2026-12-15',releases:[{id:'w',game:'country',date,maximum:15},{id:'n',game:'nfl',date,maximum:15},{id:'h',game:'history',date,maximum:15},{id:'n2',game:'nfl',date:'2026-12-15',maximum:15}],results:[{user:'a',release:'w',points:0},{user:'a',release:'n',points:12},{user:'a',release:'h',points:15,competitive:false},{user:'a',release:'n2',points:14}]};const result=build(data).rows[0];assert.equal(result.points,26);assert.deepEqual(result.games,[{game:'country',points:0,played:1,possible:15},{game:'nfl',points:26,played:2,possible:30}]);assert.equal(scores.games(result).length,2);});

test('shared view keys normalize Global to today and distinguish date ranges without waiting for game metadata',()=>{const data={start:'2026-12-14',end:'2026-12-14'};assert.equal(scores.viewKey('world','all','week',data),scores.viewKey('world','all','today',data));assert.notEqual(scores.viewKey('friends','all','week',data),scores.viewKey('friends','all','today',data));assert.notEqual(scores.viewKey('world','all','today',data),scores.viewKey('world','all','today',{start:'2026-12-15',end:'2026-12-15'}));assert.doesNotThrow(()=>scores.viewKey('world','all','today'));});

test('Yesterday score disclosures do not inherit Today expansion',()=>{const data={start:'2026-12-15',end:'2026-12-15'};assert.notEqual(scores.viewKey('world','all','today',data),scores.viewKey('world','all','yesterday',data));});

test('each historical day keeps its own score disclosures',()=>{const keys=Array.from({length:8},(_,n)=>scores.viewKey('world','all',n===0?'today':n===1?'yesterday':String(n)));assert.equal(new Set(keys).size,8);});

test('past-day Global medals use the real final tied rank and keep numeric ranks',()=>{
 const view={scope:'world',day:'yesterday',data:{start:'2026-12-15',end:'2026-12-15'},today:'2026-12-16'};
 const medals=[1,2,2,4].map(rank=>scores.rank({rank,played:4},view)).join('');assert.equal((medals.match(/Gold medal/g)||[]).length,1);assert.equal((medals.match(/Silver medal/g)||[]).length,2);assert.doesNotMatch(medals,/Bronze medal/);assert.match(scores.rank({rank:3,played:4},view),/Bronze medal/);assert.match(medals,/podium-number">2/);
 for(const change of [{day:'today'},{scope:'friends'},{data:{start:'2026-12-16',end:'2026-12-16'}},{data:{start:'2026-12-14',end:'2026-12-15'}}])assert.equal(scores.rank({rank:1,played:4},{...view,...change}),'1');
 assert.equal(scores.rank({rank:1,played:0},view),'1');assert.equal(scores.rank({rank:4,played:4},view),'4');assert.equal(scores.rank({rank:'<img>'},view),'&lt;img&gt;');
});

test('Global daily icons follow the displayed date and tied ranks',()=>{
 const date='2026-12-25',view={scope:'world',data:{start:date,end:date}};
 const render=(rank,options={},played=4)=>scores.rank({rank,played},{...view,...options});
 for(const day of ['today','yesterday','7']){
  const icons=[1,2,2,4].map(rank=>render(rank,{day})).join('');
  assert.match(icons,/🎅/);assert.equal(icons.match(/🧝/gu).length,2);assert.doesNotMatch(icons,/🛷/);
  assert.match(render(3,{day}),/🛷/);
 }
 assert.equal(render(1,{scope:'friends'}),'1');
 assert.equal(render(1,{data:{start:'2026-12-19',end:date}}),'1');
 assert.equal(render(1,{},0),'1');assert.equal(render(4),'4');
 for(const other of ['2026-12-24','2026-12-26','2027-12-25']){
  const data={start:other,end:other};
  assert.equal(render(1,{data,today:other}),'1');
  assert.match(render(1,{data,day:'yesterday',today:'2028-01-01'}),/Gold medal/);
 }
});

test('leaderboards skip unneeded dates and still roll over at Pacific midnight',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 let instant='2026-12-24T07:59:59Z',formatters=0,reads=0;
 const context={
  module:{exports:{}},
  Date:class extends Date {constructor(){super(instant);reads++;}},
  Intl:{DateTimeFormat:class extends Intl.DateTimeFormat {
   constructor(...args){super(...args);formatters++;}
  }}
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../dist/leaderboard-scores'),'utf8'),context);
 const {rank,viewKey}=context.module.exports,data={start:'2026-12-23',end:'2026-12-23'};
 const winner={rank:1,played:4},globalView={scope:'world',day:'yesterday',data};
 for(let i=1;i<=201;i++){
  assert.equal(rank({rank:i,played:4},{scope:'friends',data}),String(i));
  assert.equal(viewKey('friends','all','today',data),'["friends","all","today","2026-12-23","2026-12-23"]');
 }
 assert.equal(rank({...winner,rank:4},globalView),'4');
 assert.equal(rank(winner,{...globalView,day:'today'}),'1');
 assert.equal(formatters,0);
 assert.equal(reads,0);
 assert.equal(rank(winner,globalView),'1');
 assert.deepEqual(JSON.parse(viewKey('world','all','today')).slice(-2),['2026-12-23','2026-12-23']);
 instant='2026-12-24T08:00:00Z';
 assert.match(rank(winner,globalView),/Gold medal/);
 assert.deepEqual(JSON.parse(viewKey('friends','all','week',{start:data.start})).slice(-2),['2026-12-23','2026-12-24']);
 assert.deepEqual(JSON.parse(viewKey('friends','all','week',{end:data.end})).slice(-2),['2026-12-24','2026-12-23']);
 assert.equal(formatters,1);
});
