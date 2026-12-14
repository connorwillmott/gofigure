const {test}=require('node:test');const assert=require('node:assert/strict');const {resolveCatalogGuess}=require('../dist/text.js');
const countries=[{name:'United States',code:'US'},{name:'United Kingdom',code:'GB'},{name:'Turkey (Türkiye)',code:'TR'}];
test('board resolution distinguishes exact aliases, unique prefixes and uncertain spelling',()=>{
 for(const query of ['United Sta','United States','USA'])assert.equal(resolveCatalogGuess(query,countries)?.code,'US');
 assert.equal(resolveCatalogGuess('Turkey',countries)?.code,'TR');
 for(const query of ['United','Untied States','Atlantis',''])assert.equal(resolveCatalogGuess(query,countries),null);
 const players=[{name:'Dalton Schultz'},{name:'Dalton Kincaid'},{name:'Patrick Mahomes',aliases:['mahomes']}];
 assert.equal(resolveCatalogGuess('Dalton Sch',players)?.name,'Dalton Schultz');assert.equal(resolveCatalogGuess('Mahom',players)?.name,'Patrick Mahomes');assert.equal(resolveCatalogGuess('Dalton',players),null);
});
test('explicit symbol aliases distinguish blood types and accept Greek letters',()=>{
 const {countrySuggestions}=require('../dist/text.js');
 const types=[{name:'A positive',literalAliases:['A+']},{name:'A negative',literalAliases:['A-','A−']},{name:'AB positive',literalAliases:['AB+']},{name:'AB negative',literalAliases:['AB-','AB−']}];
 for(const [query,name]of [['A+','A positive'],['a-','A negative'],['A−','A negative'],['AB+','AB positive'],['AB−','AB negative']])assert.equal(resolveCatalogGuess(query,types)?.name,name);
 assert.equal(resolveCatalogGuess('A',types),null);assert.equal(resolveCatalogGuess('AB',types),null);
 assert.equal(countrySuggestions('a+',types)[0]?.name,'A positive');
 const letters=[{name:'Alpha',literalAliases:['α','Α']},{name:'Beta',literalAliases:['β','Β']}];
 assert.equal(resolveCatalogGuess('α',letters)?.name,'Alpha');assert.equal(countrySuggestions('β',letters)[0]?.name,'Beta');
 assert.equal(resolveCatalogGuess('γ',letters),null);assert.deepEqual(countrySuggestions('γ',letters),[]);
 assert.equal(resolveCatalogGuess('x',[{name:'One',literalAliases:['x']},{name:'Two',literalAliases:['x']}]),null);
});

test('mistyped meaningful symbols never become a different valid answer',()=>{
 const languages=[{name:'C'},{name:'C# (C sharp)',literalAliases:['C#']},{name:'C++ (C plus plus)',literalAliases:['C++']}];
 for(const query of ['C+','C+++','C##'])assert.equal(resolveCatalogGuess(query,languages),null);
 assert.equal(resolveCatalogGuess('C + +',languages)?.name,'C++ (C plus plus)');
 assert.equal(resolveCatalogGuess('C',languages)?.name,'C');
 assert.equal(resolveCatalogGuess('C# (C sharp)',languages)?.name,'C# (C sharp)');
 assert.equal(resolveCatalogGuess('A -',[{name:'A negative',literalAliases:['A-']}])?.name,'A negative');
});
