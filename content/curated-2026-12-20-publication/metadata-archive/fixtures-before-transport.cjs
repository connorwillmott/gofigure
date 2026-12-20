/* Actual dated public fixtures. No catalog injection or private draft URLs. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),games=require('../../dist/games');
const read=f=>JSON.parse(fs.readFileSync(path.resolve(root,f))),digest=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
function uiHash(){return digest(['game.js','formats.js','text.js','scoring.js','game.css','arcade.css','games.js','daily-selection.js','country-helpers.js'].filter(n=>fs.existsSync(path.join(root,'dist',n))).map(n=>[n,digest(fs.readFileSync(path.join(root,'dist',n)))]));}
function entries(){const p=read('content/curated-2026-12-20-publication/release.json');if(!p.ready)throw Error('Final holiday/source admission pending');return p.admissions.map(e=>{const payload=read(e.payload.public);return {key:e.key,group:e.group,game:e.game,id:e.id,theme:e.release.themeLabel||e.theme,payloadTheme:e.theme,themeLabel:e.release.themeLabel,file:path.resolve(root,e.payload.public),date:e.release.date,instant:e.release.date+'T20:00:00.000Z',url:games.definitions.find(g=>g.id===e.game).href,candidateHash:digest(payload),payload};});}
function candidate(item){return read(item.file);}
module.exports={root,entries,candidate,prepare:candidate,digest,read,uiHash,meaning:'Use a browser clock fixed to item.instant, then navigate to item.url on a static dist server. Real catalog.js resolves the actual dated schedule. Do not replace GoFigureCatalog.'};
