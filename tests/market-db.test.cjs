const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {fixture}=require('../tools/avatar-store-fixture.cjs');
for(const version of [5,6])test('market lifecycle on catalog '+version,async t=>{
 const {db,rpc,player}=await fixture({beforeMarket:async d=>{
  if(version===6)await d.exec('update gf_private.avatar_store_settings set catalog_version=6');
 }});
 t.after(()=>db.close());
 const a=await player(randomUUID()),b=await player(randomUUID()),poor=await player(randomUUID(),0);
 const call=(fn,id,data={})=>rpc('gf_'+fn,{p_actor:id,...data});
 const store=id=>call('avatar_store_state',id),market=id=>call('market_state',id),stats=id=>call('achievement_stats',id);
 const trade=(id,intent,key=randomUUID())=>call('market_trade',id,{p_intent:JSON.stringify(intent),p_request:key});
 const sell=async(user,id,action,quantity=1)=>{const s=await store(user);return {id,action,quantity,price:95,revision:s.wallet.revision,version:s.avatarVersion}};
 const stake=(await store(a)).wallet;
 assert.equal(await market(a),null);
 await assert.rejects(trade(a,{action:'buy',listing:randomUUID()}),/market_paused/);
 for(const role of ['anon','authenticated']){
  const row=(await db.query("select has_function_privilege($1,'public.gf_market_trade(uuid,uuid,jsonb)','EXECUTE') or has_function_privilege($1,'public.gf_market_state(uuid)','EXECUTE') or has_table_privilege($1,'gf_private.market_listings','SELECT') as granted",[role])).rows[0];
  assert.equal(row.granted,false);
 }
 await db.exec('update gf_private.avatar_store_settings set market_enabled=true,purchases_enabled=true');
 assert.equal((await store(a)).catalogVersion,version);
 const q=await call('avatar_store_quote',a,{p_pack:'common',p_avatar:null,p_version:version});
 const pack=await call('avatar_store_purchase',a,{p_quote:q.id});
 const [item,other,third]=pack.receipt.items,id=item.id;
 // Force the first two to legacy standard and the last to a known shiny.
 await db.query('update gf_private.avatar_inventory set shiny=(avatar_id=$1) where user_id=$2',[third.id,a]);
 await db.query('update gf_private.avatar_purchases set items=$1::jsonb where quote_id=$2',[JSON.stringify(pack.receipt.items.map((x,i)=>({id:x.id,tier:x.tier,shiny:i===2}))),q.id]);
 const prices=(await market(a)).prices;
 assert.equal(prices[id].available,1);assert.equal(prices[third.id].available,0);
 for(const blocked of ['cool-globe','stinky',third.id])await assert.rejects(trade(a,await sell(a,blocked,'list')),/market_(invalid|changed)/);
 await call('avatar_store_equip',a,{p_avatar:id,p_shiny:false,p_expected:0});
 const request=await sell(a,id,'list'),key=randomUUID();
 await assert.rejects(trade(a,{...request,quantity:2}),/market_changed/);
 await assert.rejects(trade(a,{...request,price:0}),/market_invalid/);
 await trade(a,request,key);assert.equal((await trade(a,request,key)).replayed,true);
 assert.equal((await store(a)).avatar.id,'cool-globe');
 assert.equal((await market(a)).prices[id].available,0);
 assert.equal((await stats(a)).marketSeller,undefined);
 const listing=(await market(b)).listings[0].key,buy={action:'buy',listing},cancel={action:'cancel',listing};
 await assert.rejects(trade(b,cancel),/market_unavailable/);
 await assert.rejects(trade(a,buy),/market_unavailable/);
 await assert.rejects(trade(poor,buy),/market_funds/);
 const bk=randomUUID();await trade(b,buy,bk);assert.equal((await trade(b,buy,bk)).replayed,true);
 await assert.rejects(trade(a,cancel),/market_unavailable/);
 await assert.rejects(trade(b,buy),/market_unavailable/);
 assert.equal((await stats(a)).marketSeller,1);assert.equal((await stats(b)).marketBuyer,1);
 assert.equal((await db.query("select count(*)::int n from gf_private.achievement_awards where achievement in ('market-buyer','market-seller') and acknowledged_at is not null")).rows[0].n,2);
 assert.equal((await store(b)).wallet.available,985);assert.equal((await store(a)).wallet.available,1095);
 assert.equal((await store(a)).wallet.earned,stake.earned);
 assert.equal((await market(b)).prices[id].pulls,1);
 await trade(b,await sell(b,id,'list'));
 const second=(await market(b)).listings.find(x=>x.mine).key;
 await db.exec('update gf_private.avatar_store_settings set market_enabled=false');
 await trade(b,{action:'cancel',listing:second});
 assert.equal((await store(b)).owned[0].copies,1);
 await db.exec('update gf_private.avatar_store_settings set market_enabled=true');
 const quick=await sell(b,id,'quick'),k=randomUUID();await trade(b,quick,k);await trade(b,quick,k);
 assert.equal((await store(b)).wallet.available,985+prices[id].quick);
 assert.equal((await store(b)).owned.length,0);
 assert.equal((await stats(b)).distinctAvatars,1); // retained after quick selling a market purchase
 assert.equal((await stats(a)).distinctAvatars,3); // a sold pack design still counts
 assert.equal((await stats(b)).packsOpened,0);
 assert.equal((await stats(b))[item.tier.toLowerCase()+'Avatars'],1);
 assert.equal((await market(b)).prices[id].pulls,1);
 assert.equal((await store(a)).lastReceipt.items.length,3);
});

test('retained pulls, direct unlocks, mixed variants and permanent copy milestones',async t=>{
 const a=randomUUID(),id='party-bat';
 const {db,rpc}=await fixture({beforeMarket:async d=>{
  await d.query('insert into auth.users(id)values($1)',[a]);
  await d.query("insert into public.gf_profiles(user_id,display_name,name_chosen)values($1,'Fixture',true)",[a]);
  await d.query('insert into gf_private.avatar_wallets(user_id)values($1)',[a]);
  for(const [i,shiny] of [false,false,true,false].entries()){
   const k=randomUUID();
   await d.query("insert into gf_private.avatar_quotes(id,user_id,catalog_version,inventory_revision,pack,avatar_id,cost,plan) values($1,$2,5,0,'uncommon',$3,55,'{}')",[k,a,i===0?id:null]);
   await d.query("insert into gf_private.avatar_purchases(quote_id,user_id,cost,items,earned_at_purchase,available_after)values($1,$2,55,$3,500,100)",[k,a,JSON.stringify([{id,shiny,tier:'Uncommon',...i>0?{copies:i+1,hadShiny:i===3}:{}}])]);
   if(i===0)await d.query("insert into gf_private.avatar_inventory(user_id,avatar_id,shiny,purchase_id,copies)values($1,$2,true,$3,4)",[a,id,k]);
  }
 }});
 t.after(()=>db.close());
 await db.exec('update gf_private.avatar_store_settings set purchases_enabled=true,market_enabled=true');
 const item=async()=> (await rpc('gf_market_state',{p_actor:a})).prices[id];
 const quick=quantity=>rpc('gf_market_trade',{p_actor:a,p_request:randomUUID(),p_intent:JSON.stringify({action:'quick',id,revision:0,version:0,quantity})});
 assert.deepEqual(await item(),{pulls:3,available:2,quick:30});
 await assert.rejects(quick(3),/market_changed/);
 const balance=async()=> (await rpc('gf_avatar_store_state',{p_actor:a})).wallet.available;
 const before=await balance();
 await quick(2);
 assert.equal(await balance(),before+60);
 assert.deepEqual(await item(),{pulls:3,available:0,quick:30});
 const owned=(await rpc('gf_avatar_store_state',{p_actor:a})).owned[0];
 assert.equal(owned.copies,2);assert.equal(owned.shiny,true);
 assert.equal((await rpc('gf_achievement_stats',{p_actor:a})).mostCopies,4);
});

test('listing a duplicate preserves the worn copy and the earned milestone',async t=>{
 const {db,rpc,player}=await fixture();
 t.after(()=>db.close());
 const a=await player(randomUUID()),id='slug-life';
 await db.exec('update gf_private.avatar_store_settings set purchases_enabled=true,market_enabled=true');
 for(let i=0;i<2;i++){
  const q=await rpc('gf_avatar_store_quote',{p_actor:a,p_pack:'common',p_avatar:null,p_version:5});
  await db.query('insert into gf_private.avatar_purchases(quote_id,user_id,cost,items,earned_at_purchase,available_after)values($1,$2,80,$3,1080,920)',[q.id,a,JSON.stringify([{id,tier:'Common',shiny:false}])]);
  await db.query('insert into gf_private.avatar_inventory as i(user_id,avatar_id,purchase_id)values($1,$2,$3)on conflict(user_id,avatar_id)do update set copies=i.copies+1',[a,id,q.id]);
 }
 await rpc('gf_avatar_store_equip',{p_actor:a,p_avatar:id,p_shiny:false,p_expected:0});
 const intent={action:'list',id,revision:0,version:1,quantity:1,price:42};
 const trade=data=>rpc('gf_market_trade',{p_actor:a,p_request:randomUUID(),p_intent:JSON.stringify(data)});
 await trade(intent);
 const s=await rpc('gf_avatar_store_state',{p_actor:a});
 assert.equal(s.avatar.id,id);assert.equal(s.owned[0].copies,1);
 await assert.rejects(trade({...intent,revision:s.wallet.revision,quantity:2}),/market_changed/);
 assert.equal((await rpc('gf_achievement_stats',{p_actor:a})).mostCopies,2);
 await trade({...intent,revision:s.wallet.revision,action:'quick'});
 assert.equal((await rpc('gf_avatar_store_state',{p_actor:a})).avatar.id,'cool-globe');
 assert.equal((await rpc('gf_market_state',{p_actor:a})).listings.length,1);
});

test('Quick Sell scales by eligible designs and stays below pack cost in expectation at minimum stock',async t=>{
 const {db,player}=await fixture();
 t.after(()=>db.close());
 const a=await player(randomUUID());
 const rows=(await db.query("select tier,count(*)::int n,gf_private.quick_value(tier) payout from gf_private.avatar_catalog where drop_enabled and gf_private.quick_value(tier) is not null group by tier")).rows;
 assert.deepEqual(Object.fromEntries(rows.map(r=>[r.tier,r.n])),{Common:32,Uncommon:24,Rare:18,Legendary:9});
 const value=Object.fromEntries(rows.map(r=>[r.tier,r.payout]));
 for(const {n,payout} of rows)assert.equal(payout,10*Math.round(80*9/n/10));
 assert.equal(2*value.Common+value.Legendary,120); // possible profitable single Common pack
 const plan=async pack=>(await db.query('select gf_private.avatar_store_plan($1,$2) p',[a,pack])).rows[0].p;
 const packs={common:[80,64.7745],uncommon:[125,73.033],rare:[200,85.968],legendary:[500,132.335]};
 const plans={};
 for(const [pack,[cost,mean]] of Object.entries(packs)){
  const p=plans[pack]=await plan(pack);
  assert.equal(p.cost,cost);
  const wild=Object.entries(p.weights).reduce((s,[tier,w])=>s+w*value[tier],0)/Object.values(p.weights).reduce((s,w)=>s+w,0);
  const gross=p.slots.reduce((s,slot)=>s+(slot==='Wildcard'?wild:value[slot]),0);
  assert.ok(gross<cost);
  assert.equal(+(gross*0.995).toFixed(4),mean);
 }
 await db.exec("with stock as (select id,row_number() over(partition by tier order by id) n from gf_private.avatar_catalog where drop_enabled and gf_private.quick_value(tier) is not null) update gf_private.avatar_catalog c set drop_enabled=false from stock where c.id=stock.id and stock.n>3");
 for(const pack of Object.keys(packs))assert.deepEqual(await plan(pack),plans[pack]);
 await db.exec("update gf_private.avatar_catalog set drop_enabled=false where id=(select id from gf_private.avatar_catalog where tier='Legendary' and drop_enabled limit 1)");
 for(const pack of Object.keys(packs))assert.equal(await plan(pack),null);
});
