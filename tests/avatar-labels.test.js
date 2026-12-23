const {test}=require('node:test'),assert=require('node:assert/strict'),a=require('../dist/avatars');
test('every shipped avatar has a consistent name and tier caption; only owned-pack kinds can say Shiny',()=>{
 for(const p of a.allPresets){
  const value={kind:'preset',id:p.id},tier=p.tier||'Free';
  assert.equal(a.caption(value),p.name+' · '+tier);
  assert.equal(a.caption({...value,shiny:true}),p.name+' · '+tier+(a.packPresets.includes(p)?' · Shiny':''));
  assert.equal(a.caption({...value,shiny:'true'}),p.name+' · '+tier);
  assert.match(a.rarityBadge(p),new RegExp('class="store-rarity '+tier+'">'+tier+'<'));
 }
});
test('photos, initials and unknown IDs have no invented avatar name or exposed photo URL',()=>{
 for(const value of [null,undefined,{}, {kind:'initials'}, {kind:'photo',url:'https://example.invalid/private-photo'}, {kind:'preset',id:'missing'}, {kind:'preset',id:'<script>'}])assert.equal(a.caption(value),'');
});
test('shared rarity labels escape markup before entering collection or profile HTML',()=>{
 const html=a.rarityBadge({tier:'"><img src=x onerror=alert(1)>'});
 assert.doesNotMatch(html,/<img|<script/);assert.match(html,/&quot;&gt;&lt;img/);
});
