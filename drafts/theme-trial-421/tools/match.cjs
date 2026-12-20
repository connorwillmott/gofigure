const fs=require('fs'),assert=require('node:assert/strict'),html=fs.readFileSync('.preview/index.html','utf8');
const {all,js,batch,originals}=JSON.parse(html.slice(html.indexOf('js}=')+4,html.indexOf(';\nconst $=')));
const moduleObj={exports:{}};new Function('module',js[0])(moduleObj);const t=moduleObj.exports,s=js.at(-1);
const mkWorld=new Function('canonicalCountry','payload',s.slice(s.indexOf('const countryRegionNames'),s.indexOf('function countryCodeForName'))+'return countryCatalog');
const build=new Function('payload','normalize','entityGame',s.slice(s.indexOf('const extraPhrases ='),s.indexOf('const footballNames ='))+'return footballGuessCatalog');
let logs={},problems=[],names=0,aliases=0,exact=0,invalid=0;
for(const [id,d] of Object.entries(all)){
 const w=d.gameFamily==='country',i=w?3:4,q=d.questions[i],mode=q.suggestions;

 const catalog=w?mkWorld(t.canonicalCountry,d):build(d,t.normalize,true),key=w?t.canonicalCountry:t.normalize,lookup=new Map(catalog.map(r=>[key(r.name),r]));
 const g=v=>t.catalogGuessResult(v,catalog,mode,q.askForDetail),show=v=>t.boardSuggestions(v,catalog,q.boardLimit,mode,q.askForDetail);
 if (batch[id].group==='repaired') {
  if(w)for(const [code,words] of Object.entries(d.countryAliases))for(const s of words){if(g(s).entry?.code!==code)problems.push([id,s,code,g(s).entry?.code||g(s).reason])}
  for(const [alias,v] of Object.entries(d.literalAliases||{}))if(g(alias).entry?.name!==v)problems.push([id,alias,v,g(alias).entry?.name||g(alias).reason]);
  for(const [alias,v] of Object.entries(d.aliases)){assert(lookup.has(v),id+' '+alias+' '+v);if(g(alias).entry!==lookup.get(v))problems.push([id,alias,v,g(alias).entry?.name||g(alias).reason])}
  if(id==='nature56'){assert.equal(catalog.length,193);assert.equal(g('Congo').reason,'specific');assert.equal(g('Congo-Brazzaville').entry.name,'Republic of the Congo');assert.equal(g('Congo-Kinshasa').entry.name,'DR Congo')}

 }
 logs[mode]=(logs[mode]||0)+1;
 assert(!q.boardCandidates);assert.equal(mode,/^(mlb|nfl|country)/.test(id)?'browse':'spelling');
 assert.equal(show('').length,0);
 for (let row of q.rows){
  const e=lookup.get(key(row[1]));assert(e,id+' '+row[1]);
  for(const x of [row[1],...e.aliases||[],...e.literalAliases||[]]){
   if(x===row[1])names++;else aliases++;
   if(g(x).entry!==e)problems.push([id,x,g(x).entry?.name||g(x).reason,e.name]);
  }
 }
 for(const x of 'abcdefghijklmnopqrstuvwxyz0123456789'){
  const z=g(x);if(z.entry)assert.equal(z.match,'exact');
  if(mode==='spelling')assert.equal(show(x).length,g(x).match==='exact'?1:0);
 }
 for(const e of catalog){
  if(g(e.name).reason==='specific'){assert(!q.rows.some(r=>r[1]===e.name));continue}if(g(e.name).entry!==e)problems.push([id,e.name,g(e.name).reason]);else exact++;
  for(const n of [1,2]){const q1=t.normalize(e.name).slice(0,n);if(g(q1).match==='prefix')invalid++}
  if(mode==='spelling'){
    const a=t.normalize(e.name);assert.equal(show(a.slice(0,2)).length,g(a.slice(0,2)).match==='exact'?1:0);
    for(let j=3;j<=a.length;j++){const v=a.slice(0,j),h=show(v);assert(h.length<=1);if(h.length===1&&h[0]!==e&&g(v).entry===e)throw Error(id+v)}
  }
 }
 if(id==='country53'){assert(!g('Congo').entry);assert.equal(g('Congo Republic').entry.code,'CG')}
 if(q.askForDetail)for(const term of q.askForDetail){assert(!g(term).entry)}
 if (['nature20','country53','history30','pop59','pop46','nature23','nature22','nature25'].includes(id)){
  const cases={nature20:['esp','espress','espresso','espresso m','macciato','latet','latt','latte'],country53:['co','congo','congo b','drc'],history30:['ar','a','ara','arabci','arabc','Portugese'],pop59:['c','ca','cam','camlo','camil','mirable'],nature25:['arm','upper arm'],nature22:['whale','beluga'],pop46:['i','j'],nature23:['A+','A-','O+','AB−']};
  console.log(id,cases[id].map(x=>[x,g(x).entry?.name||g(x).reason,show(x).map(e=>e.name).slice(0,2)]));
 }
}
console.log({logs,names,aliases,exact,invalid,problems:problems.length},problems.slice(0,10));assert.equal(invalid+problems.length,0);
