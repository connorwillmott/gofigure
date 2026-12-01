const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../dist/board-assists.js');
const fresh = () => ({score:null, hits:[], guesses:[]});

test('one shortlist unlock costs one point for the entire round and cannot charge again', () => {
  const round = fresh();
  assert.equal(api.use(round, 'shortlist'), true);
  assert.equal(api.cost(round), 1);
  for (let i=0;i<5;i++) {
    assert.equal(api.use(round, 'shortlist'), false);
    round.guesses.push(`guess-${i}`);
    assert.equal(api.cost(round),1);
  }
  assert.equal(api.use(fresh(),'continents'),false);
  assert.equal(api.use(fresh(),'reveal'),false);
  assert.equal(api.use({...fresh(),score:0},'shortlist'),false);
});
test('default continent descriptions are free and only a shortlist unlock changes the score', () => {
  for (let hits=0;hits<=5;hits++) for (const paid of [false,true]) {
    const round={...fresh(),hits:Array.from({length:hits},(_,i)=>i),assistUsed:{shortlist:paid}};
    assert.equal(api.score(round),Math.max(0,hits-(paid?1:0)));
  }
  assert.equal(api.score({...fresh(),hits:[0,0,1]}),2);
  assert.equal(api.score({...fresh(),hits:[0,1,2,3,4,5,6]}),5);
});
test('miss feedback gives a real source rank and never invents one for missing data', () => {
  const data={countries:{BR:{name:'Brazil',rank:10}}};
  assert.match(api.missFeedback(data,'BR',9), /Brazil is #10/);
  assert.equal(api.missFeedback(data,'XX',9),'Not on the board.');
});
test('all prototype shortlists include every valid answer plus plausible source-backed decoys', () => {
  const root=path.resolve(__dirname,'../dist');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'theme-content/manifest.json')));
  for (const theme of manifest.themes) {
    const data=JSON.parse(fs.readFileSync(path.join(root,'assist-content',theme.file)));
    const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content',theme.file))).questions[3];
    assert.ok(data.shortlist.length>=15 && data.shortlist.length<=18);
    assert.equal(new Set(data.shortlist).size,data.shortlist.length);
    assert.equal(data.shortlist.filter(code=>data.countries[code].rank<=board.boardLimit).length,board.boardLimit);
    assert.ok(data.shortlist.every(code=>data.countries[code]?.continent));
  }
});

test('source country names with and match the browser country names with ampersands', () => {
  const {canonicalCountry,countrySuggestions}=require('../dist/text.js');
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  for (const [code,source] of [['TT','Trinidad and Tobago'],['AG','Antigua and Barbuda'],['BA','Bosnia and Herzegovina'],['ST','Sao Tome and Principe'],['KN','St. Kitts and Nevis'],['VC','St. Vincent and the Grenadines']]) {
    const country={code,name:names.of(code),key:canonicalCountry(names.of(code))};
    assert.equal(canonicalCountry(source),country.key);
    assert.equal(countrySuggestions(source,[country])[0].code,code);
  }
});
