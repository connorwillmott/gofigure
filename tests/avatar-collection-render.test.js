const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const avatars = require('../dist/avatars');

// Run the shipped view with a synthetic signed-in snapshot. Read the markup
// written by the renderer without needing a browser or a network connection.
async function collection(market, pending=false) {
  const host = {addEventListener(){},setAttribute(){}};
  const events = {};
  const state = {
    wallet:{available:20,earned:100,level:2},catalogVersion:6,
    avatar:{kind:'preset',id:'good-egg'},name:'Fixture',
    owned:[{id:'snappy',copies:2,shiny:true}],gifts:['stinky'],market
  };
  const window = {
    GoFigureAvatars:avatars, GoFigureSocialConfig:{avatarStoreEnabled:true},
    GoFigureSocial:{user:{id:'fixture'},subscribe(){},async api(action){
      if(action==='avatar-store')return state;
      assert.equal(action,'avatar-store-visit');
    }},
    addEventListener(type,callback){events[type]=callback;}
  };
  const context = vm.createContext({
    window,location:{hash:'#collection'},matchMedia:()=>({addEventListener(){}}),
    document:{addEventListener(){},querySelector:selector=>selector==='#store-content'?host:{}},
    sessionStorage:{getItem:key=>pending&&key.startsWith('gf-avatar-purchase-')?'a'.repeat(36):null}
  });
  for(const file of ['avatar-market','avatar-store']){
    vm.runInContext(fs.readFileSync(require.resolve('../dist/'+file+'.js'),'utf8'),context);
  }
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(host.innerHTML,/Your collection/);
  return {
    redraw:()=>events.popstate(),
    tile(id,shiny=false){
      const button=host.innerHTML.split('<button ').find(x=>x.includes('data-equip="'+id+'" data-shiny="'+shiny+'"'));
      assert.ok(button,id);
      return button.split('</button>')[0];
    },
    position:id=>host.innerHTML.indexOf('data-equip="'+id+'"')
  };
}

test('collection counts active personal listings once and refreshes reserved copies on redraw',async()=>{
  const market={enabled:true,prices:{},listings:[
    {id:'wizard-lizard',mine:true},{id:'wizard-lizard',mine:true},
    {id:'snappy',mine:true},{id:'snappy',mine:true,sold:true},
    {id:'dino-mite',mine:true,sold:true},{id:'eye-spy',mine:false}
  ]};
  let reads=0;
  // A listing should be read once even while sorting 83 designs.
  const first=market.listings[0];
  Object.defineProperty(market.listings,0,{get(){reads++;return first;}});
  const view=await collection(market);
  assert.equal(reads,1);
  assert.match(view.tile('wizard-lizard'),/2 copies .*Available.*data-go="manage".*2 listed/);
  assert.match(view.tile('snappy'),/3 copies .*Available.*data-go="manage".*1 listed/);
  assert.doesNotMatch(view.tile('snappy',true),/listed|copies|data-go|disabled/);
  for(const id of ['dino-mite','eye-spy','star-player'])assert.match(view.tile(id),/Locked.*disabled/);
  assert.ok(view.position('wizard-lizard')<view.position('dino-mite'));
  market.listings=[];
  view.redraw();
  assert.match(view.tile('wizard-lizard'),/Locked.*disabled/);
  assert.match(view.tile('snappy'),/2 copies/);
  assert.doesNotMatch(view.tile('snappy'),/listed|data-go/);
  assert.ok(view.position('wizard-lizard')>view.position('dino-mite'));
});

test('no market or a pending purchase keeps management and reservation counts hidden',async()=>{
  const market={enabled:true,prices:{snappy:{available:2}},listings:[{id:'snappy',mine:true}]};
  for(const view of [await collection(null),await collection(market,true)]){
    assert.match(view.tile('snappy'),/2 copies/);
    assert.doesNotMatch(view.tile('snappy'),/listed|data-go/);
    for(const id of ['good-egg','stinky'])assert.doesNotMatch(view.tile(id),/disabled|listed|data-go/);
  }
});
