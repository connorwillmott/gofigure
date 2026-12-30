const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const manifest=require('../dist/content/manifest.json');
const approval=require('../content/daily-lineups.json');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,'dist/content',file)));
async function load(instant,search='') {
  class Clock extends Date {constructor(...args){super(...(args.length?args:[instant]));}}
  const files=[];
  const context=vm.createContext({window:{},document:{querySelector:()=>({innerHTML:''})},location:{hostname:'playgofigure.com',pathname:'/',hash:'',search},history:{replaceState(){}},Date:Clock,Intl,URLSearchParams,console,
    fetch:async url=>{files.push(url);return {ok:true,json:async()=>read(url.replace(/^\.?\/content\//,''))};}});
  vm.runInContext(fs.readFileSync(path.join(root,'dist/week.js'),'utf8'),context);
  return {game:await context.window.GoFigureCatalog,files};
}
test('approved country themes are served at the Country route starting at Pacific midnight',async()=>{
  const before=await load('2026-12-01T07:59:59.999Z');
  assert.equal(before.game.edition,'RF-002');
  const after=await load('2026-12-01T08:00:00.000Z','?game=RF-001&review=1');
  assert.equal(after.game.edition,'THEME-connected-world');
  assert.equal(after.game.payload.theme,'Connected World');
  assert.equal(after.game.gameDate,'2026-12-01');
  assert.equal(after.files.length,2,'only the manifest and daily payload are fetched');
});
test('all fifteen approved country themes have consecutive dates, complete context and matching public payloads',async()=>{
  const source=require('../content/theme-editions/manifest.json');
  const curated=require('../lib/curated-publication').plan();
  assert.equal(manifest.themeEditions.length,require('../content/weekly/2026-12-29/release.json').entries.filter(e=>e.game==='country').length+15+(approval.countryExtensions||[]).length+require('../content/gofigure-60-publication/release.json').editions.filter(e=>e.game==='country').length+(curated?.ready?curated.admissions.filter(e=>e.game==='country').length:0));
  assert.equal(manifest.editions.length,100,'legacy editorial catalog is preserved');
  for(const [i,themeId] of approval.countryThemes.entries()){
    const day=new Date(Date.UTC(2026,11,1+i)).toISOString().slice(0,10);
    const {game}=await load(day+'T20:00:00Z');
    const override=approval.countryDateOverrides?.[day];
    const original=override
      ? JSON.parse(fs.readFileSync(path.join(root,override.payload)))
      : JSON.parse(fs.readFileSync(path.join(root,'content/theme-editions',source.themes.find(t=>t.themeId===themeId).file)));
    assert.equal(game.payload.themeId,original.themeId);
    assert.equal(game.payload.status,'approved');
    const serialized=JSON.parse(JSON.stringify(game.payload));
    assert.deepEqual(serialized,{...original,status:'approved'});
    const board=game.payload.questions[3];
    assert.ok(Object.keys(board.assistData.countries).length>=board.boardLimit);
  }
  const last=new Date(manifest.releaseSchedule.at(-1).date+'T12:00:00Z');const after=await load(new Date(+last+86400000).toISOString());
  assert.equal(after.game.payload,null,'no repeats after the approved runway');
});

test('December 3 replacement switches at Pacific midnight and leaves adjacent games intact',async()=>{
  assert.equal((await load('2026-12-03T07:59:59.999Z')).game.edition,'THEME-what-we-eat');
  const atMidnight=(await load('2026-12-03T08:00:00.000Z')).game;
  assert.equal(atMidnight.edition,'THEME-big-and-small');
  assert.equal(atMidnight.gameDate,'2026-12-03');
  assert.equal(atMidnight.payload.theme,'Big and Small');
  assert.deepEqual(Array.from(atMidnight.payload.questions.slice(0,2),q=>q.answer),['Population','Land area']);
  assert.equal((await load('2026-12-04T08:00:00Z')).game.edition,'THEME-breakfast-table');
});
