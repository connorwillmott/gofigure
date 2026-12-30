const fs=require('fs'),assert=require('node:assert/strict')
const api=require('../curated-2026-12-20-publication/browser-common.cjs')
const entries=require('./changes.json').entries.map(a=>({...a,game:'nfl',file:'dist/nfl/'+a.file}))
const {rankingIndices}=require('../../dist/formats')
const receipts=[]
const {grade}=api.scorer
function orders(xs){if(!xs.length)return [[]];return xs.flatMap(v=>orders(xs.filter(x=>x!==v)).map(rest=>[v,...rest]));}
const permutations=orders([0,1,2,3]);
assert.equal(permutations.length,24);
let transcripts=0;
for(const item of entries){const {id,game}=item;
  const d=api.candidate(item),qns=api.canonical(item,d),bk=qns[4]
  const pool=api.catalog(d,game)
  const key=s=>game==='country'?api.text.canonicalCountry(s):api.norm(s)
  const picker=api.text.boardPicker(pool,bk,api.answers.menuNames(d,game),api.answers.enabled(d,game))
  const face=new Set(bk.rows.map(r=>key(r[1])))
  assert.equal(api.digest(fs.readFileSync(api.root+"/"+item.file)),item.sha256,id);
  const p={id,game,checks:0,aliases:0,misses:0,pickerSize:pool.length,board:face.size,hash:api.digest(d)}
  assert.equal(face.size,bk.boardLimit,id)
  assert.ok(pool.length>bk.boardLimit+4,id)
  for(const [j,q] of qns.entries()){
    if(j<2)assert.equal(new Set(q.options).size,4,id)
    if(j<2)assert.ok(q.options.includes(q.answer),id)
    if(j===2)assert.equal(new Set(q.rows.map(r=>r[1]).concat(q.oddOut.country)).size,5,id)
    if(j===3)assert.equal(new Set(q.rows.map(r=>r[1])).size,4,id)
    assert.ok(q.source?.startsWith("http")&&q.tidbit?.trim()&&q.sourceKeys?.length&&q.sourceVersions[q.sourceKeys[0]],id+' missing evidence '+j)
    for(const extra of q.evidenceSources||[])assert.ok(extra.label&&extra.url?.startsWith('http'),id+' broken source '+j)
  }
  for(const name of face){
    const item=pool.find(p=>key(p.name)===name)
    assert.ok(item,id+' '+name)
    for(const alias of [item.name,...(item.aliases||[]),...(item.literalAliases||[])]){
      const target=picker.resolve(alias)
      if(key(target?.entry?.name||'')!==name){ console.log('UNRESOLVED',id,alias,name,target.reason,target.entry?.name);process.exitCode=1 }
      if(alias===item.name)p.checks++;else p.aliases++;
    }
  }
  for (const r of pool.filter(t=>!face.has(key(t.name))).filter((_,i)=>pool.length<300||i%Math.max(1,Math.floor(pool.length/12))===0)){
    const entry=picker.resolve(r.name).entry
    if(entry){assert.ok(!face.has(key(entry.name)),id+' decoy '+r.name);p.misses++}
  }
  receipts.push(p)

  const attempts=qns.slice(0,3).map((q,i)=>({attempts:[i===2?'odd-out':q.answer],gaveUp:false}));
  const correct=rankingIndices(qns[3]),board=bk;
  const run=(a=attempts,r={order:correct,gaveUp:false},b={guesses:[0,1,2,3,4],gaveUp:false})=>{
    ++transcripts;
    return grade(game,d,{version:2,rounds:[...a,r,b]}).roundPoints;
  };
  assert.deepEqual(run(),[2,2,2,4,5]);
  const giveups=attempts.map(()=>({attempts:[],gaveUp:true}));
  assert.deepEqual(run(giveups,{order:[],gaveUp:true},{guesses:[],gaveUp:true}),[0,0,0,0,0]);
  for(const [i,entry] of attempts.entries()){
    const choices=i===2?[0,1,2,3]:qns[i].options.filter(x=>x!==entry.attempts[0]);
    for(const first of choices){
      for(const retry of [undefined,...choices.filter(x=>x!==first),entry.attempts[0]]){
        const clone=structuredClone(attempts);
        clone[i]={gaveUp:retry===undefined,attempts:retry===undefined?[first]:[first,retry]};
        assert.equal(run(clone)[i],retry===entry.attempts[0]?1:0);
      }
    }
  }
  for(const order of permutations){
    const inversions=order.reduce((n,x,j)=>n+order.slice(j+1).filter(y=>correct.indexOf(x)>correct.indexOf(y)).length,0);
    assert.equal(run(attempts,{order,gaveUp:false})[3],Math.round((6-inversions)*4/6));
  }
  for(let hits=0;hits<=5;hits++){
    const guesses=Array.from({length:5},(_,j)=>j<hits?board.boardLimit-1-j:'miss-'+j);
    assert.equal(run(attempts,undefined,{guesses,gaveUp:false})[4],hits);
    if(hits<5)assert.equal(run(attempts,undefined,{guesses:guesses.slice(0,hits),gaveUp:true})[4],hits);
  }
  assert.throws(()=>run(attempts,undefined,{guesses:[0,0,1,2,3],gaveUp:false}),/Invalid answers/);
  assert.throws(()=>run(attempts,undefined,{guesses:[0,1,2,3,board.boardLimit],gaveUp:false}),/Invalid answers/);
}
console.log('Server scorer assertions passed for',transcripts,'transcripts.');

fs.writeFileSync(__dirname+'/score-checks.json',JSON.stringify({transcripts,receipts},null,2)+'\n');
