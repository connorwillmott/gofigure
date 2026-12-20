const fs=require('node:fs'),assert=require('node:assert/strict'),{grade,puzzlesFor}=require('../../../lib/social/scorer');
const s=fs.readFileSync('.preview/index.html','utf8'),{all}=JSON.parse(s.split('js}=')[1].split(';\nconst $=')[0]);
let n=0;
for(const [k,d]of Object.entries(all)){
const q=puzzlesFor(d.gameFamily,d),t=q[4];
const grade5=guesses=>grade(d.gameFamily,d,{version:2,rounds:[...Array.from({length:3},()=>({attempts:[],gaveUp:true})),{order:[],gaveUp:true},{guesses,gaveUp:false}]}).roundPoints[4];
assert.equal(t.type,'country-board');assert.equal(t.rows.length,t.boardLimit);assert(t.boardLimit>=5&&t.boardLimit<=15);
for(let j=0;j<=5;j++){
const guesses=Array.from({length:5},(_,i)=>i<j?t.boardLimit-1-i:'miss-'+i);
assert.equal(grade5(guesses),j,k);n++}
assert.throws(()=>grade5([0,1,2,3,3]));assert.throws(()=>grade5([0,1,2,3,4,5]));n+=2
}console.log(n,'score assertions')
