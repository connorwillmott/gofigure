const crypto=require('node:crypto');
const scoring=require('../../dist/scoring');
const {rankingIndices,rankingScore}=require('../../dist/formats');
function puzzlesFor(game,payload){const q=payload.questions;return game==='country'?[q[0],q[1],{...payload.countryGames.oddOneOut,type:'odd-one-out'},q[4],{...q[3],type:'country-board',boardLimit:Math.min(q[3].rows.length,Math.max(1,Math.trunc(Number(q[3].boardLimit)||7)))}]:q;}
function fail(){throw Object.assign(Error('Invalid answers'),{status:400});}
function grade(game,payload,input){
 if(!input||input.version!==2||!Array.isArray(input.rounds)||input.rounds.length!==5)fail();
 const puzzles=puzzlesFor(game,payload),clean=[],points=[];
 for(let i=0;i<5;i++){
  const p=puzzles[i],r=input.rounds[i];if(!r||typeof r.gaveUp!=='boolean')fail();
  if(i<3){
   if(!Array.isArray(r.attempts)||r.attempts.length>2||new Set(r.attempts).size!==r.attempts.length)fail();
   const odd=p.type==='odd-one-out',allowed=odd?[...p.rows.keys(),'odd-out']:p.options;
   if(!r.attempts.every(x=>allowed.includes(x)))fail();
   const answer=odd?'odd-out':p.answer,hit=r.attempts.indexOf(answer);
   if(hit>=0&&(hit!==r.attempts.length-1||r.gaveUp))fail();
   if(hit<0&&!r.gaveUp&&r.attempts.length!==2)fail();
   const round={options:allowed,guesses:[],score:null};
   for(const selection of r.attempts)scoring.submitChoice({round,roundIndex:i,selection,answer,scoringVersion:2});
   points.push(round.score??0);clean.push({attempts:r.attempts,gaveUp:r.gaveUp});
  }else if(i===3){
   const correct=rankingIndices(p);
   if(r.gaveUp){if(!Array.isArray(r.order)||r.order.length)fail();points.push(0);clean.push({order:[],gaveUp:true});continue;}
   if(!Array.isArray(r.order)||r.order.length!==correct.length||new Set(r.order).size!==correct.length||!r.order.every(x=>correct.includes(x)))fail();
   points.push(rankingScore(r.order,correct).points);clean.push({order:r.order,gaveUp:false});
  }else{
   if(!Array.isArray(r.guesses)||r.guesses.length>5||new Set(r.guesses).size!==r.guesses.length||(!r.gaveUp&&r.guesses.length!==5))fail();
   if(!r.guesses.every((x,j)=>Number.isInteger(x)&&x>=0&&x<p.rows.length||x===`miss-${j}`))fail();
   points.push(scoring.scoreCountryBoard(4,r.guesses.filter(x=>Number.isInteger(x)&&x<p.boardLimit).length));clean.push({guesses:r.guesses,gaveUp:r.gaveUp});
  }
 }
 const transcript={version:2,rounds:clean};return {transcript,roundPoints:points,points:points.reduce((a,b)=>a+b,0),hash:crypto.createHash('sha256').update(JSON.stringify(transcript)).digest('hex')};
}
module.exports={grade,puzzlesFor};
