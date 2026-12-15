const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../../..'),review=path.resolve(__dirname,'..');
const text=require(root+'/dist/text'),games=require(root+'/dist/games'),scorer=require(root+'/lib/social/scorer');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=v=>crypto.createHash('sha256').update(typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v)).digest('hex');
const norm=text.normalize;
function entries(){const result=[];for(const group of ['world','pop','history','nature','nfl','mlb']){
 let index=0;function visit(value){if(Array.isArray(value))return value.forEach(visit);if(!value||typeof value!=='object')return;if(Array.isArray(value.questions)){const key=group+'-'+String(++index).padStart(2,'0');result.push({group,game:group==='world'?'country':group,key,original:value,file:group+'-10.json'});}else Object.values(value).forEach(visit);}
 visit(read(path.join(review,'..',group+'-10.json')));if(index!==10)throw Error(group+' has '+index+' editions');
 }return result;}
function candidate(item){const file=path.join(review,'candidates',item.group,item.key+'.json');const g=fs.existsSync(file)?read(file):structuredClone(item.original);g.id=g.id?.startsWith('GF60-')?g.id:'GF60-'+item.key.toUpperCase();g.reviewKey=item.key;return g;}
function number(value){const m=String(value).replaceAll(',','').trim().match(/^(?:about\s+)?(?:[$£€])?(-?\d+(?:\.\d+)?)\s*([KMBT])?(?:\b|$)/);return m?Number(m[1])*({K:1e3,M:1e6,B:1e9,T:1e12}[m[2]?.toUpperCase()]||1):null;}
function prepare(item,input=candidate(item)){
 const g=structuredClone(input),q=g.questions;g.revision||=1;
 g.entity||=['nfl','mlb'].includes(item.game)?'player':'answer';g.entities||=['nfl','mlb'].includes(item.game)?'players':'answers';
 g.guessNames||=q[4]?.guessNames||[];g.aliases={...g.aliases,...q[4]?.aliases};g.literalAliases={...g.literalAliases,...q[4]?.literalAliases};
 const boardEntities={'pop-01':['song','songs'],'pop-02':['film','films'],'pop-04':['film','films'],'pop-05':['film','films'],'pop-10':['game','games'],'history-04':['astronaut','astronauts'],'nature-01':['mountain','mountains'],'nature-02':['river','rivers'],'nature-03':['island','islands']};
 if(boardEntities[item.key])[g.entity,g.entities]=boardEntities[item.key];
 if(['pop','history','nature'].includes(item.game))q[4].prompt='Find up to 5 of '+q[4].boardLimit+' '+g.entities;
 if(item.key==='nature-01'){q[4].boardTitle='Highest mountain on each continent';q[4].boardContext='Mainland Australia counts for Oceania.';}
 if(item.key==='nature-02'){q[4].boardTitle='7 longest rivers with a U.S. section';q[4].boardContext='Full river lengths in the USGS reference.';}
 if(item.key==='nature-03'){q[4].boardTitle='7 largest islands by land area';q[4].boardContext='Continents, including Australia, are excluded.';}
 if(item.key==='nature-04'){q[4].boardTitle="8 most common elements in Earth’s crust";q[4].boardContext='By weight, in the outer rocky layer of Earth.';}
 const odd=q[2],prompt=odd?.prompt||'';
 if(odd?.oddOut&&!odd.comparisonPrompt){
  const match=prompt.match(/^(?:Which (?:country|player) (?:has|had)|Who had) (?:the )?(?:lowest|fewest):?\s*(.+?)\??$/i);
  if(match){const metric=match[1].replace(/\?$/,'');odd.comparisonPrompt=['nfl','mlb'].includes(item.game)?'Who had the fewest?':'Which is lowest?';odd.comparisonLabel=metric[0].toUpperCase()+metric.slice(1)+(odd.questionNote?' · '+odd.questionNote:'');odd.comparisonOrderLabel='Highest to lowest';odd.comparisonResult=['nfl','mlb'].includes(item.game)?'Fewest':'Lowest';const values=odd.rows.map(r=>number(r[2]));if(values.every(v=>v!==null))odd.oddThreshold=Math.min(...values);}
  else odd.comparisonPrompt=prompt||'Find the odd one out';
 }
 if(item.game==='country'){
  for(const question of q.slice(0,3)){if(question.questionNote){const parts=question.questionNote.split(' · ').filter(part=>norm(part)!==norm(question.answer)&&part.trim()!==String(question.year));if(parts.length)question.questionNote=parts.join(' · ');else delete question.questionNote;}}
  if(item.key==='world-06'){g.theme='People, then and now';q[3].answer='Children and seniors per 100 people aged 15–64';q[3].rankingTitle=q[3].answer+' · '+q[3].year;q[3].detail='Based on age, not employment: children under 15 plus people aged 65 or older, for every 100 people aged 15–64.';}
  if(norm(q[3].questionNote||'')==='highest to lowest'){q[3].rankingTitle=q[3].answer;q[3].questionNote=String(q[3].year)+' data';}
  const rows=[...odd.rows,['',odd.oddOut.country,odd.oddOut.value]],values=rows.map(r=>number(r[2]));
  if(!values.every(v=>v!==null))throw Error('Numeric World comparison lacks values '+item.key);
  odd.rows=odd.rows.map((r,i)=>[...r.slice(0,3),1+values.filter(v=>v>values[i]).length]);
  odd.oddOut.rank=1+values.filter(v=>v>values.at(-1)).length;odd.oddRule=false;
  odd.oddThreshold=Math.min(...values.slice(0,-1));odd.comparisonPrompt='Which is lowest?';odd.comparisonOrderLabel='Highest to lowest';odd.comparisonLabel='Lowest of these countries';odd.comparisonResult=odd.oddOut.country+' is lowest among these countries.';
 }
 if(['nfl','mlb'].includes(item.game))g.playerCatalog='players/gf60-'+item.key+'.json';
 if(item.game==='country')return {...g,questions:[q[0],q[1],{...q[2],type:'free'},{...q[4],type:'free'},q[3]],countryGames:{oddOneOut:q[2]}};
 return g;
}
function canonical(item,payload=prepare(item)){return scorer.puzzlesFor(item.game,payload);}
function countryCatalog(){
 // Read the shipped picker data, avoiding a second hand-maintained country list.
 const source=fs.readFileSync(root+'/dist/game.js','utf8'),codes=source.match(/const countryCodes = `([^`]+)`/)[1].split(/\s+/),overrides=require('node:vm').runInNewContext('('+source.match(/const countryNameOverrides = (\{[\s\S]*?\});/)[1]+')'),names=new Intl.DisplayNames(['en'],{type:'region'});
 return codes.map(code=>({code,name:overrides[code]||names.of(code),flag:String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))}));
}
function catalog(g,game){if(game==='country')return countryCatalog();return (g.guessNames||[]).map(name=>({name,aliases:Object.entries(g.aliases||{}).filter(([,v])=>norm(v)===norm(name)).map(([k])=>k),literalAliases:Object.entries(g.literalAliases||{}).filter(([,v])=>norm(v)===norm(name)).map(([k])=>k)}));}
function calendars(){return Object.fromEntries(games.definitions.map(d=>[d.id,read(root+'/dist'+d.calendar)]));}
function active(){const result=[],seen=new Set;for(const definition of games.definitions){const c=read(root+'/dist'+definition.calendar),releases=definition.id==='country'?[...(c.releaseHistory||[]),...(c.releaseSchedule||[])]:c.releases;for(const row of releases){const date=row.date,calendar=definition.id==='country'?{...c,releaseSchedule:[row]}:c,release=games.releaseFor(definition.id,calendar,date);if(!release)continue;const key=definition.id+':'+date+':'+release.edition;if(seen.has(key))continue;seen.add(key);const payload=read(root+'/dist'+release.file);payload.id||=release.edition;result.push({game:definition.id,date,edition:release.edition,file:'dist'+release.file,payload});}}return result;}
function uiDependencies(){return Object.fromEntries(require('node:child_process').execFileSync('git',['ls-files','dist'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(file=>/\.(?:js|css|html)$/.test(file)).sort().map(file=>[file,digest(fs.readFileSync(root+'/'+file))]));}
function uiHash(){const files=['game.js','formats.js','text.js','scoring.js','game.css','arcade.css','games.js','daily-selection.js','country-helpers.js'];return digest(files.filter(f=>fs.existsSync(root+'/dist/'+f)).map(file=>[file,digest(fs.readFileSync(root+'/dist/'+file))]));}
module.exports={root,review,read,digest,norm,number,entries,candidate,prepare,canonical,catalog,countryCatalog,calendars,active,uiHash,uiDependencies,text,games,scorer};
