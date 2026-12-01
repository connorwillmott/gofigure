const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../dist/board-assists.js');
const fresh = () => ({score:null, hits:[], guesses:[]});

test('miss feedback gives a real source rank and never invents one for missing data', () => {
  const data={countries:{BR:{name:'Brazil',rank:10}}};
  assert.match(api.missFeedback(data,'BR',9), /Brazil is #10/);
  assert.equal(api.missFeedback(data,'XX',9),'Not on the board.');
});
test('continent metadata matches every board position without offering a shortlist', () => {
  const root=path.resolve(__dirname,'../dist');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'theme-content/manifest.json')));
  for(const theme of manifest.themes) {
    const data=JSON.parse(fs.readFileSync(path.join(root,'assist-content',theme.file)));
    const board=JSON.parse(fs.readFileSync(path.join(root,'theme-content',theme.file))).questions[3];
    assert.equal(Object.hasOwn(data,'shortlist'),false);
    assert.deepEqual(board.assistData, data, "Standard themed preview carries the agreed continent and rank context");
    for(const row of board.rows.slice(0,board.boardLimit)) {
      const code=[...row[0]].map(c=>String.fromCharCode(c.codePointAt(0)-127397)).join('');
      assert.equal(data.countries[code].rank,row[3]);
      assert.ok(data.countries[code].continent);
    }
  }
  assert.equal(api.use,undefined);
  assert.equal(api.cost,undefined);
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
