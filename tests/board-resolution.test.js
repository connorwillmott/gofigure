const {test}=require('node:test');const assert=require('node:assert/strict');const {resolveCatalogGuess}=require('../dist/text.js');
const countries=[{name:'United States',code:'US'},{name:'United Kingdom',code:'GB'},{name:'Turkey (Türkiye)',code:'TR'}];
test('one or two letters cannot accidentally submit a unique prefix',()=>{
 const cats=[{name:'Leopard',aliases:['Amur leopard']},{name:'Jaguar',aliases:['onca']}];
 for(const query of ['A','Am','O','on'])assert.equal(resolveCatalogGuess(query,cats),null);
 assert.equal(resolveCatalogGuess('Amu',cats)?.name,'Leopard');
 assert.equal(resolveCatalogGuess('O',[{name:'Oxygen',aliases:['O']}])?.name,'Oxygen');
});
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

test('small board catalogs do not become a menu of winning answers',()=>{
 const {boardSuggestionMode,boardSuggestions}=require('../dist/text.js');
 const dense=Array.from({length:20},(_,i)=>({name:'Food '+i}));
 assert.equal(boardSuggestionMode(dense,10),'recall');
 for(const query of ['f','Food','Food 1'])assert.deepEqual(boardSuggestions(query,dense,10),[]);
 // Suppressing a menu never suppresses exact names or unique typed prefixes.
 assert.equal(resolveCatalogGuess('Food 1',dense).name,'Food 1');
 const broad=[...dense,...Array.from({length:20},(_,i)=>({name:'Other '+i}))];
 assert.equal(boardSuggestionMode(broad,10),'spelling');
 assert.deepEqual(boardSuggestions('f',broad,10),[]);
 assert.deepEqual(boardSuggestions('fo',broad,10),[]);
 assert.ok(boardSuggestions('Foo',broad,10).length);
 const large=Array.from({length:195},(_,i)=>({name:'Country '+i}));
 assert.equal(boardSuggestionMode(large,10),'browse');
 assert.ok(boardSuggestions('c',large,10).length);
 assert.deepEqual(boardSuggestions('Country',large,10,false),[]);
});
test('spelling help confirms short real names and aliases without listing their neighbors',()=>{
 const {boardSuggestions}=require('../dist/text.js');
 const pool=[{name:'Oxygen',aliases:['O']},{name:'Hydrogen',aliases:['H']},{name:'Helium',aliases:['He']},...Array.from({length:30},(_,i)=>({name:'Other '+i}))];
 assert.deepEqual(boardSuggestions('H',pool,10).map(x=>x.name),['Hydrogen']);
 assert.deepEqual(boardSuggestions('He',pool,10).map(x=>x.name),['Helium']);
 assert.deepEqual(boardSuggestions('o',pool,10).map(x=>x.name),['Oxygen']);
 assert.equal(resolveCatalogGuess('Heli',pool).name,'Helium');
});

test('a topic can request spelling-only assistance without changing broad country search',()=>{
 const {boardSuggestionMode,boardSuggestions}=require('../dist/text');
 const catalog=[{name:'Bananas'},{name:'Blueberries'},...Array.from({length:65},(_,i)=>({name:'Fruit '+i}))];
 assert.equal(boardSuggestionMode(catalog,10,'spelling'),'spelling');
 assert.deepEqual(boardSuggestions('b',catalog,10,'spelling'),[]);
 assert.deepEqual(boardSuggestions('ba',catalog,10,'spelling'),[]);
 assert.equal(boardSuggestions('Bana',catalog,10,'spelling')[0].name,'Bananas');
 assert.equal(boardSuggestionMode(catalog,10,true),'browse');
 assert.ok(boardSuggestions('b',catalog,10,true).length);
});

test('an exact surname alias appears before first-name prefix suggestions',()=>{
 const text=require('../dist/text.js');
 const catalog=[...Array.from({length:10},(_,i)=>({name:'Chase Player '+i})),{name:"Ja'Marr Chase",aliases:['Chase']}];
 assert.equal(text.resolveCatalogGuess('Chase',catalog)?.name,"Ja'Marr Chase");
 assert.equal(text.countrySuggestions('Chase',catalog)[0]?.name,"Ja'Marr Chase");
});
test("East Timor resolves to Timor-Leste without consuming a wrong guess",()=>{
 const text=require("../dist/text.js"),catalog=[{name:"Timor-Leste"},{name:"Portugal"}];
 assert.equal(text.canonicalCountry("East Timor"),text.canonicalCountry("Timor-Leste"));
 assert.equal(text.resolveCatalogGuess("East Timor",catalog)?.name,"Timor-Leste");
});


test('question-specific clarification protects real catalog names without hiding precise answers',()=>{
 const {catalogGuessResult,boardSuggestions}=require('../dist/text.js');
 const pool=[{name:'DR Congo',aliases:['congo']},{name:'Republic of the Congo',aliases:['congo brazzaville']},{name:'Japan'}];
 const protectedTerms=['congo'];
 assert.equal(catalogGuessResult('CONGO',pool,protectedTerms).reason,'clarification');
 assert.equal(resolveCatalogGuess('congo',pool,protectedTerms),null);
 assert.deepEqual(boardSuggestions('congo',pool,7,true,protectedTerms),[]);
 assert.equal(resolveCatalogGuess('DR Congo',pool,protectedTerms)?.name,'DR Congo');
 assert.equal(resolveCatalogGuess('congo brazzaville',pool,protectedTerms)?.name,'Republic of the Congo');
 assert.equal(resolveCatalogGuess('congo',pool)?.name,'DR Congo');
 const clouds=[{name:'Mammatus'},{name:'Cumulus'}];
 assert.equal(catalogGuessResult('mammatus',clouds,['mammatus']).reason,'clarification');
 assert.equal(resolveCatalogGuess('Cumulus',clouds,['mammatus'])?.name,'Cumulus');
});

test('Czechia and its combined display label identify the same country',()=>{
 const text=require('../dist/text.js');
 assert.equal(text.canonicalCountry('Czech Republic (Czechia)'),text.canonicalCountry('Czechia'));
 assert.equal(resolveCatalogGuess('Czechia',[{name:'Czech Republic (Czechia)',code:'CZ'}])?.code,'CZ');
});
