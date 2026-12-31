const test=require('node:test'),assert=require('node:assert/strict');const {pacificDate,storageKey,progress,releaseFor,cards}=require('../dist/games.js');
const saved=(scores,index=5)=>({version:5,index,rounds:scores.map(score=>({guesses:[],score}))});
test('progress keys preserve the existing Country, NFL and Pop namespaces',()=>{assert.equal(storageKey('country','THEME-out-of-office',{revision:3}),'go-figure-country-v5-THEME-out-of-office-r3');assert.equal(storageKey('country','RF-001',{}),'go-figure-country-v5-RF-001');assert.equal(storageKey('nfl','NFL-016',{revision:2}),'go-figure-football-v2-NFL-016');assert.equal(storageKey('pop','POP-007',{revision:2}),'go-figure-pop-v2-POP-007');});
test('zero and partial completed scores count as played, unfinished games continue',()=>{assert.deepEqual(progress(saved([0,0,0,0,0])),{status:'played',score:0});assert.deepEqual(progress(saved([1,0,3,2,5])),{status:'played',score:11});assert.deepEqual(progress(saved([1,2,null,null,null],2)),{status:'started',round:3,score:3});assert.deepEqual(progress(saved([1,2,3,4,5],4)),{status:'started',round:5,score:15});});
test('corrupt, impossible and incomplete finished saves cannot fabricate a score',()=>{for(const value of ['broken',null,{},saved([2,2,3,4,5]),saved([1,2,3,4,null]),saved([1,2,3,4,5],6)])assert.equal(progress(value).status,'new');});
test('Pacific midnight changes the selected edition and excludes yesterday’s game',()=>{const d=pacificDate(new Date('2026-12-06T07:59:59Z'));assert.equal(d,'2026-12-05');assert.equal(pacificDate(new Date('2026-12-06T08:00:00Z')),'2026-12-06');const s={releases:[{date:d,id:'NFL-016',file:'day-16.json'}]};assert.equal(releaseFor('nfl',s,d).edition,'NFL-016');assert.equal(releaseFor('nfl',s,'2026-12-06'),null);});
test('game menus read only the current edition, preserve storage and keep zero-score review available',()=>{const key='today',store=new Map([['yesterday',JSON.stringify(saved([1,2,3,4,5]))],[key,JSON.stringify(saved([0,0,0,0,0]))]]);const before=[...store];const storage={getItem:k=>store.get(k)};const games=[{id:'country',name:'Country',status:'available',storageKey:key,href:'/world/',icon:'/x.svg',theme:'A < B'}];const html=cards(games,{storage});assert.match(html,/0\/15/);assert.match(html,/Review Country/);assert.match(html,/A &lt; B/);assert.deepEqual([...store],before);assert.doesNotMatch(cards(games,{storage,exclude:'country'}),/game-tile/);assert.match(cards([{...games[0],storageKey:'not-there'}],{storage}),/Play Country/);});
test('suggestions prioritize unfinished then new games and retain completed scores',()=>{const storage={getItem:k=>k==='done'?JSON.stringify(saved([1,2,3,4,5])):k==='partial'?JSON.stringify(saved([1,null,null,null,null],1)):null};const games=[{id:'pop',name:'Pop',href:'/pop/',icon:'',status:'available',storageKey:'done'},{id:'nfl',name:'NFL',href:'/nfl/',icon:'',status:'available',storageKey:'new'},{id:'country',name:'Country',href:'/world/',icon:'',status:'available',storageKey:'partial'}];const html=cards(games,{storage,prioritize:true});assert.ok(html.indexOf('data-game="country"')<html.indexOf('data-game="nfl"'));assert.ok(html.indexOf('data-game="nfl"')<html.indexOf('data-game="pop"'));assert.match(html,/15\/15/);});

test('daily metadata retries a transient fetch once without inventing unavailable games',async()=>{const fs=require('node:fs'),vm=require('node:vm');let calls=0;const context={Intl,Date,fetch:async()=>{calls++;if(calls<=4)throw TypeError('temporary network failure');return {ok:true,json:async()=>({releases:[],releaseSchedule:[]})};}};context.globalThis=context;vm.runInNewContext(fs.readFileSync(require.resolve('../dist/games'),'utf8'),context);const rows=await context.GoFigureGames.loadDailyGames(new Date('2026-12-08T20:00:00Z'));assert.equal(calls,8);assert.ok(rows.every(g=>g.status==='unavailable'));});

test('pending sync retains known local completions and partial games without claiming unknown totals',()=>{const {dailySummary}=require('../dist/games');const storage={getItem:key=>key==='zero'?JSON.stringify(saved([0,0,0,0,0])):key==='partial'?JSON.stringify(saved([1,null,null,null,null],1)):null};const games=[{id:'country',name:'World',date:'2026-12-08',edition:'RF-001',href:'/world/',status:'available',storageKey:'zero'},{id:'nfl',name:'NFL',href:'/nfl/',status:'available',storageKey:'partial'},{id:'mlb',name:'MLB',href:'/mlb/',status:'available',storageKey:'unknown'}];const html=cards(games,{storage,checkingProgress:true});assert.match(html,/Review World/);assert.match(html,/Continue NFL/);assert.match(html,/Open MLB/);assert.match(html,/0\/15/);assert.equal(dailySummary(games,{storage,checkingProgress:true}).incomplete,true);assert.equal(dailySummary(games.slice(0,1),{storage,checkingProgress:true}).allComplete,true);});
test('loading cards use decorative placeholders without fake scores or playable actions',()=>{const html=cards([{id:'nfl',name:'NFL',status:'loading',href:'/nfl/',icon:'/game-icons/nfl.svg'}]);assert.match(html,/is-loading/);assert.match(html,/aria-busy="true"/);assert.match(html,/skeleton-line/);assert.doesNotMatch(html,/Not played|0\/15|<a |<button/);});

test('Pop Culture theme names remove decorative subtitles consistently without changing other games',()=>{
 const games=require('../dist/games');
 for(const [input,expected]of [['Grammy Night · The Big Winners','Grammy Night'],['Frozen · A Little Snow Magic','Frozen'],['Box Office · 2015 at the Movies','Box Office 2015'],['The Muppets · A Christmas Carol','The Muppet Christmas Carol'],['Pirates · The Black Pearl','Pirates of the Caribbean'],['Lady Gaga','Lady Gaga']])assert.equal(games.themeName('pop',input),expected);
 assert.equal(games.themeName('nfl','Sacks · 2025 regular season'),'Sacks · 2025 regular season');
 const text=games.gameShareText({game:'pop',date:'2026-12-16',theme:'Grammy Night · The Big Winners',rounds:Array.from({length:5},()=>({score:0}))});assert.match(text,/\nGrammy Night\n/);assert.doesNotMatch(text,/The Big Winners/);
});
test('optional remaining-game cards omit completed scores, including zero, without changing normal review cards',()=>{
 const storage={getItem:key=>key==='done'?JSON.stringify(saved([0,0,0,0,0])):key==='partial'?JSON.stringify(saved([1,null,null,null,null],1)):null};
 const games=[{id:'country',name:'World',href:'/world/',icon:'',status:'available',storageKey:'done'},{id:'nfl',name:'NFL',href:'/nfl/',icon:'',status:'available',storageKey:'partial'},{id:'mlb',name:'MLB',href:'/mlb/',icon:'',status:'available',storageKey:'new'}];
 assert.match(cards(games,{storage}),/Review World/);const remaining=cards(games,{storage,excludePlayed:true});assert.doesNotMatch(remaining,/World|Review/);assert.match(remaining,/Continue NFL/);assert.match(remaining,/Play MLB/);assert.equal(cards(games.slice(0,1),{storage,excludePlayed:true}),'');
});

test('signed-in cards use only matching dated scores and retain zeroes across history versions', t => {
 const previous = {social:global.GoFigureSocial,history:global.GoFigureHistory};
 t.after(()=>{global.GoFigureSocial=previous.social;global.GoFigureHistory=previous.history;});
 const history=require('../dist/history');
 const game={id:'nfl',date:'2026-12-07',edition:'NFL-001',status:'available',name:'NFL',storageKey:'fresh'};
 const release='nfl:2026-12-07';
 const raw=JSON.stringify({version:1,records:{old:{release,date:game.date,edition:game.edition,game:'nfl',score:0,completedAt:game.date+'T20:00:00Z'}}});
 const storage={getItem:key=>key===history.STORAGE_KEY ? raw : null};
 global.GoFigureSocial={user:{id:'fixture'},results:{}};
 for(const api of [history,{read:history.read,stats:history.stats}]) {
  global.GoFigureHistory=api;
  assert.match(cards([game],{storage}),/0\/15/);
  assert.match(cards([{...game,edition:'NFL-002'}],{storage}),/Play NFL/);
  assert.match(cards([{...game,date:'2026-12-08'}],{storage}),/Play NFL/);
  global.GoFigureSocial.results[release]={edition:game.edition,score:9};
  assert.match(cards([game],{storage}),/9\/15/);
  delete global.GoFigureSocial.results[release];
 }
 global.GoFigureSocial.user=null;
 assert.match(cards([game],{storage}),/Play NFL/);
});
