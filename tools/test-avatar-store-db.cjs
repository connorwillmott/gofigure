const {fixture}=require('./avatar-store-fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const f=await fixture(),{db,rpc}=f,a='10000000-0000-4000-8000-000000000011';await f.player(a);
 let s=await rpc('gf_avatar_store_state',{p_actor:a});assert.equal(s.purchasesEnabled,false);assert.equal(s.wallet.available,1080);
 await db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');
 const q=await rpc('gf_avatar_store_quote',{p_actor:a,p_pack:'rare',p_avatar:null,p_version:2});assert.equal(q.cost,200);
 const r=await rpc('gf_avatar_store_purchase',{p_actor:a,p_quote:q.id});assert.equal(r.receipt.items.length,3);assert.equal(r.wallet.available,880);
 console.log('PASS store smoke',JSON.stringify({wallet:r.wallet,items:r.receipt.items}));await db.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
