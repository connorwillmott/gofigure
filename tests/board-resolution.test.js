const {test}=require('node:test');const assert=require('node:assert/strict');const {resolveCatalogGuess}=require('../dist/text.js');
const countries=[{name:'United States',code:'US'},{name:'United Kingdom',code:'GB'},{name:'Turkey (Türkiye)',code:'TR'}];
test('board resolution distinguishes exact aliases, unique prefixes and uncertain spelling',()=>{
 for(const query of ['United Sta','United States','USA'])assert.equal(resolveCatalogGuess(query,countries)?.code,'US');
 assert.equal(resolveCatalogGuess('Turkey',countries)?.code,'TR');
 for(const query of ['United','Untied States','Atlantis',''])assert.equal(resolveCatalogGuess(query,countries),null);
 const players=[{name:'Dalton Schultz'},{name:'Dalton Kincaid'},{name:'Patrick Mahomes',aliases:['mahomes']}];
 assert.equal(resolveCatalogGuess('Dalton Sch',players)?.name,'Dalton Schultz');assert.equal(resolveCatalogGuess('Mahom',players)?.name,'Patrick Mahomes');assert.equal(resolveCatalogGuess('Dalton',players),null);
});
