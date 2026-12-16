const {test}=require('node:test'),assert=require('node:assert/strict');

test('picker rejection categories distinguish ambiguity, empty input and spelling misses without returning raw text',()=>{
 const {catalogGuessResult,resolveCatalogGuess}=require('../dist/text');const catalog=[{name:'United States'},{name:'United Kingdom'},{name:'China'}];
 assert.equal(catalogGuessResult('United',catalog).reason,'ambiguous');assert.equal(catalogGuessResult('Chnia',catalog).reason,'unmatched');assert.equal(catalogGuessResult(' ',catalog).reason,'empty');
 assert.equal(resolveCatalogGuess('United Sta',catalog).name,'United States');assert.equal(catalogGuessResult('United Sta',catalog).entry.name,'United States');
 assert.deepEqual(catalogGuessResult('private typed text',catalog),{reason:'unmatched'});
});
