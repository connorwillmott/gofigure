const test = require('node:test');
const assert = require('node:assert/strict');
const {boardPicker, editDistance, normalize} = require('../dist/text');

function picker(catalog) {
  return boardPicker(catalog, {boardLimit: 8}, [], true);
}

test('spelling suggestions agree with full edit distance for words and phrases', () => {
  for (const name of ['Abel','Jane Lee','Anderson','Alonzo García','A B Walker Jr.']) {
    const entry = {name};
    const menu = picker([entry]);
    const full = normalize(name);
    const targets = [full, ...full.split(' ')];
    for (const term of targets) {
      for (let i=0; i<term.length; i++) {
        const first=term.slice(0,i), rest=term.slice(i+1);
        for (const typo of [first+rest,first+'x'+rest,first+'xy'+rest,first+'xyz'+rest,first+'x'+term.slice(i)]) {
          const query = normalize(typo);
          if (query.length<3) continue;
          const distance = Math.min(...targets.map(target=>editDistance(query,target)));
          const show = full.includes(query) || distance <= (query.length>=7 ? 2 : 1);
          assert.deepEqual(menu.suggest(query), show ? [entry] : [], JSON.stringify({query,name}));
        }
      }
    }
  }
});

test('late direct matches displace fuzzy suggestions and retain alphabetical ties', () => {
  const catalog = ['Bromn','Z Brown','Y Brown','X Brown','W Brown','V Brown','U Brown','T Brown',
    'S Brown','A Brown','Brownman','Brown'].map(name=>({name}));
  const names = picker(catalog).suggest('brown').map(item=>item.name);
  assert.deepEqual(names,['Brown','Brownman','A Brown','S Brown','T Brown','U Brown','V Brown','W Brown']);
});

test('prepared names preserve alias priority, symbols, spelling ranks and clarification', () => {
  const catalog = [
    {name:'Anderxon'}, {name:'Andexxon'}, {name:'M Anderson'}, {name:'McAnderson'},
    {name:'Andersons'}, {name:'Zed',aliases:['Andérson']},
    {name:'United States'}, {name:'Plus',literalAliases:['+']}
  ];
  const menu = boardPicker(catalog, {boardLimit:8,askForDetail:['McAnderson']}, [], true);
  assert.deepEqual(menu.suggest('anderson').map(item=>item.name),
    ['Zed','Andersons','M Anderson','McAnderson','Anderxon','Andexxon']);
  assert.deepEqual(menu.suggest('mcanderson'),[]);
  assert.equal(menu.suggest('USA')[0],catalog[6]);
  assert.equal(menu.suggest('+')[0],catalog[7]);
  assert.equal(menu.resolve('Andersun').reason,'unmatched');
});
