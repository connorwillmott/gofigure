const test=require('node:test'),assert=require('node:assert/strict');
const {release}=require('../lib/social/catalog'),{grade,puzzlesFor}=require('../lib/social/scorer');
const {rankingIndices,rankingScore}=require('../dist/formats');
const {scopedStorage}=require('../src/social/storage');
function answers(game,payload){const p=puzzlesFor(game,payload);return {version:2,rounds:[...p.slice(0,3).map((q,i)=>({attempts:[i===2?'odd-out':q.answer],gaveUp:false})),{order:rankingIndices(p[3]),gaveUp:false},{guesses:[0,1,2,3,4],gaveUp:false}]};}
for(const game of ['country','pop','nfl','mlb'])test(game+' server scoring matches the game and rejects forged/replayed answers',()=>{
 const r=release(game,'2026-12-07'),t=answers(game,r.payload),p=puzzlesFor(game,r.payload);
 assert.equal(grade(game,r.payload,t).points,15);
 const bad=structuredClone(t);bad.rounds[0].attempts=['made up'];assert.throws(()=>grade(game,r.payload,bad));
 const repeat=structuredClone(t);repeat.rounds[4].guesses=[0,0,1,2,3];assert.throws(()=>grade(game,r.payload,repeat));
 const wrong=structuredClone(t);wrong.rounds[0].attempts=[p[0].options.find(x=>x!==p[0].answer),p[0].answer];assert.equal(grade(game,r.payload,wrong).roundPoints[0],1);
 const order=[...t.rounds[3].order].reverse();const reverse=structuredClone(t);reverse.rounds[3].order=order;assert.equal(grade(game,r.payload,reverse).roundPoints[3],rankingScore(order,rankingIndices(p[3])).points);
 const giveup=structuredClone(t);giveup.rounds[4]={guesses:[0,'miss-1'],gaveUp:true};assert.equal(grade(game,r.payload,giveup).roundPoints[4],1);
 const rankingGiveup=structuredClone(t);rankingGiveup.rounds[3]={order:[],gaveUp:true};assert.equal(grade(game,r.payload,rankingGiveup).roundPoints[3],0);
 const forged=structuredClone(t);forged.points=900;forged.rounds[0].score=99;assert.equal(grade(game,r.payload,forged).points,15);
});
test('account storage never reads another account or claims guest data',()=>{
 const values=new Map([['game','guest'],['gf-account:a:game','A'],['gf-account:b:game','B']]);const raw={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),key:i=>[...values.keys()][i]??null,get length(){return values.size;}};
 const a=scopedStorage(raw,'a'),b=scopedStorage(raw,'b'),guest=scopedStorage(raw,null);assert.equal(a.getItem('game'),'A');assert.equal(b.getItem('game'),'B');assert.equal(guest.getItem('game'),'guest');assert.equal(guest.length,1);assert.equal(a.key(0),'game');a.setItem('next','private');assert.equal(b.getItem('next'),null);assert.equal(guest.getItem('next'),null);
});
module.exports={answers};

test('all entry pages load the same optional account client before gameplay',()=>{const fs=require('node:fs');for(const f of ['dist/index.html','dist/world/index.html','dist/pop/index.html','dist/nfl/index.html','dist/mlb/index.html']){const html=fs.readFileSync(f,'utf8');assert(html.includes('/social-config.js'),f);assert(html.includes('/social.js'),f);assert(html.indexOf('/social.js')<html.indexOf(f==='dist/index.html'?'/home.js':'/game.js'),f);}});
test('every scheduled dataset can be graded with first tries, second tries and give-up',()=>{
 const fs=require('node:fs'),path=require('node:path'),games=require('../dist/games');let count=0;
 for(const def of games.definitions){const calendar=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist',def.calendar),'utf8'));const entries=def.id==='country'?calendar.releaseSchedule:calendar.releases;
  for(const entry of entries){const r=release(def.id,entry.date),p=puzzlesFor(def.id,r.payload),t=answers(def.id,r.payload);assert.equal(grade(def.id,r.payload,t).points,15,r.id);const next=structuredClone(t);for(let i=0;i<2;i++)next.rounds[i].attempts=[p[i].options.find(x=>x!==p[i].answer),p[i].answer];next.rounds[2].attempts=[0,'odd-out'];assert.equal(grade(def.id,r.payload,next).points,12,r.id);const zero=structuredClone(t);zero.rounds=zero.rounds.map((r,i)=>i<3?{attempts:[],gaveUp:true}:i===3?{order:[],gaveUp:true}:{guesses:[],gaveUp:true});assert.equal(grade(def.id,r.payload,zero).points,0,r.id);count++;}
 }assert(count>=100);
});

test('sports submission fingerprints ignore only the attached picker, matching the browser',()=>{
 const {fingerprint}=require('../lib/social/catalog'),crypto=require('node:crypto');
 const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const base={id:'TEST',questions:[{answer:'Rushing yards',rows:[[1,'A','123']]}],aliases:{a:'A'}};
 for(const game of ['nfl','mlb']){
  const payload={...base,guessNames:['A','B']};assert.equal(fingerprint(payload,game),hash(base));
  assert.equal(fingerprint(base,game),hash(base));assert.deepEqual(payload.guessNames,['A','B']);
  assert.notEqual(fingerprint({...payload,questions:[{answer:'Receiving yards'}]},game),fingerprint(payload,game));
  assert.notEqual(fingerprint({...payload,aliases:{a:'B'}},game),fingerprint(payload,game));
 }
 for(const game of ['country','pop','history','nature'])assert.equal(fingerprint({...base,guessNames:['A']},game),hash({...base,guessNames:['A']}));
});
