const {chromium}=require('../../../node_modules/@playwright/test'),fs=require('fs'),assert=require('node:assert/strict');
const addr=require('url').pathToFileURL(require('path').resolve('.preview/index.html')).href;
(async()=>{
 const b=await chromium.launch({...(process.env.GF421_BROWSER==='chromium'?{}:{channel:'chrome'}),headless:true}),errors=[],rows={},bad=[];
 try{
 async function test(group){
 const pg=await b.newPage({viewport:{width:360,height:790},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 pg.setDefaultTimeout(4500);pg.on('pageerror',e=>errors.push(e.message));await pg.route('**/*',r=>r.request().url().startsWith(addr)?r.continue():r.abort());
 await pg.goto(addr+'?batch=all');const games=await pg.evaluate(()=>allIDs);
 for(const id of games.filter((x,i)=>i%3===group&&new RegExp(process.argv[2]||'.').test(x))){
  try{
   const ready=pg.waitForEvent('framenavigated',f=>f.url()==='about:srcdoc');
   await pg.evaluate(k=>{go(k);play(false)},id);const frame=await ready;
   await frame.waitForSelector('#start',{state:'attached'});
   const stats=await frame.evaluate(async()=>{
    const d=(await window.GoFigureCatalog).payload, w=d.gameFamily==='country',z=d.questions,qs=w?[z[0],z[1],d.countryGames.oddOneOut,z[4],z[3]]:z;
    const el=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],check=(ok,msg)=>{if(!ok)throw Error(msg)},click=s=>{check(el(s),s+' missing');el(s).click()};
    const result=[],titles=[];
    click('#start');
    for(const [i,q]of qs.entries()){
      const title=el('.round h2')?.innerText;check(title===(q.clue||q.prompt),'heading '+i+' '+title);titles.push(title);
      check(!el('.context-note, .question-period, .question-context h3'),'subtitle '+i);
      check(document.documentElement.scrollWidth<=innerWidth+1,'overflow '+i);
      if(i<2){
       if(w){
         check(all('.football-choice-figures:not(#extra-countries) li').length===4,'initial rows');
         check(el('#extra-countries').hidden,'open at start');click('#expand');check(!el('#extra-countries').hidden&&all('#extra-countries li').length===q.rows.length-4,'expanded');click('#expand');check(el('#extra-countries').hidden,'collapse');
       }
       const answer=all('[data-choice]').find(o=>o.textContent.trim()===q.answer);check(answer,'no answer '+i);answer.click()
      }else if(i===2){
        const answer=all('[data-odd-choice]').find(o=>o.textContent.includes(q.oddOut.country));check(answer,'no odd '+q.oddOut.country);answer.click()
      }else if(i===3){check(all('.sort-row').length===4,'rank count');click('#commit')}
      else{
       const clues=all('.country-answer .continent-clue').map(l=>l.textContent);
       const expected=w?Object.values(q.assistData.countries).map(c=>c.continent):q.boardClues||[];
       check(JSON.stringify(clues)===JSON.stringify(expected),'continent mismatch');
       check(all('.country-answer .country-slot').length===q.rows.length,'hidden slots');
       const form=el('#country-guess-form');for(const [index,entry] of q.rows.slice(0,5).entries()){
        form.elements.guess.value=entry[1];form.elements.guess.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit();
        if(index<4){check(all('.country-answer.is-hit').length===index+1,'found');if(expected.length)check(all('.country-answer .continent-clue').length===expected.length-1-index,'remaining clues')}
       }
       check(el('#game').innerText.includes('Five hits'),'board failed');check(!el('.continent-clue'),'remaining on reveal');return {titles,continents:clues.length,expand:w}
      }
      click('#next')
    }
   });
   rows[id]=stats;
  }catch(e){bad.push([id,e.message.slice(0,250)]);if(bad.length<6)console.log('ERROR',bad.at(-1));if(bad.length>15)break}
 if(Object.keys(rows).length%60===0)console.log(Object.keys(rows).length);
 }
 }
 await Promise.all([0,1,2].map(test));console.log('checked',Object.keys(rows).length,'countries',Object.values(rows).filter(v=>v.continents).length,'expanded',Object.values(rows).filter(v=>v.expand).length*2,'failures',bad.length,'errors',errors.slice(0,2));fs.writeFileSync('.preview/every.json',JSON.stringify({rows,errors,bad}));if(bad.length||errors.length)process.exitCode=1
 }finally{await b.close()}
})()
