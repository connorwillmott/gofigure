// The browser supplies intent only. Prices, drops, ownership and XP live in SQL.
const {allPresets}=require('../../dist/avatars');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=message=>{throw Object.assign(Error(message),{status:400});};
function input(action,data={}){
 const keys={start:[],claim:['viewId'],quote:['pack','avatarId','catalogVersion'],purchase:['quoteId'],equip:['id','shiny','version']}[action];
 if(!keys||!data||Array.isArray(data)||Object.keys(data).some(k=>!keys.includes(k)))fail('Invalid store request.');
 if(action==='start')return null;
 if(action==='claim'){
  if(typeof data.viewId!=='string'||!UUID.test(data.viewId))fail('Invalid view.');
  return data.viewId;
 }
 if(action==='quote'){
  if(!['common','rare','legendary','uncommon'].includes(data.pack)||!Number.isSafeInteger(data.catalogVersion)||data.catalogVersion<1)fail('Choose a pack and try again.');
  if(data.avatarId!==undefined&&!(data.catalogVersion<5&&data.pack==='uncommon'&&allPresets.some(p=>p.id===data.avatarId&&p.tier==='Uncommon')))fail('Choose an available avatar.');
  return {pack:data.pack,avatarId:data.avatarId||null,catalogVersion:data.catalogVersion};
 }
 if(action==='purchase'){if(typeof data.quoteId!=='string'||!UUID.test(data.quoteId))fail('Choose a pack and try again.');return {quoteId:data.quoteId};}
 if(!(allPresets.some(p=>p.id===data.id)||data.id===require("./private-prize").id&&!data.shiny)||typeof data.shiny!=='boolean'||!Number.isSafeInteger(data.version)||data.version<0||data.version>2147483647)fail('Choose an owned avatar.');
 return {id:data.id,shiny:data.shiny,version:data.version};
}
function marketInput(data){
 const {request,action,id,listing,price,quantity,version,revision}=data;
 const validId=v=>typeof v==='string'&&UUID.test(v);
 const natural=v=>Number.isSafeInteger(v)&&v>=0;
 const keys={buy:['listing'],cancel:['listing'],list:['id','quantity','price','version','revision'],quick:['id','quantity','version','revision']};
 if(!validId(request)||typeof action!=='string'||!Object.hasOwn(keys,action)||
  Object.keys(data).some(k=>!['request','action',...keys[action]].includes(k)))fail('Invalid market request.');
 if(action==='buy'||action==='cancel'){
  if(!validId(listing))fail('Choose an available listing.');
 }else if(!allPresets.some(p=>p.id===id&&['Common','Uncommon','Rare','Legendary'].includes(p.tier))||
  !natural(version)||version>2147483647||!natural(revision)||!natural(quantity)||quantity<1||quantity>2147483647||
  (action==='list'&&(!natural(price)||!price||!Number.isSafeInteger(price*quantity))))fail('Check your price and quantity.');
 const {request:_,...intent}=data;
 return {request,intent};
}
const errors={
 market_invalid:[400,'Check the avatar, price and quantity.'],
 market_changed:[409,'Your collection changed. Review it again.'],
 market_funds:[409,'You need more XP.'],
 market_unavailable:[409,'This listing is no longer available.'],
 market_paused:[409,'Trading is paused.'],
 game_invalid:[400,'Could not verify this game.'],
 game_replaced:[409,'Another game started on this account.'],
 store_spot_expired:[409,'This ad expired or another one started. Try a new ad.'],
 store_spot_early:[409,'Your reward isn’t ready. Check again in a moment.'],
 store_paused:[409,'Pack openings are paused. Your avatars and XP are saved.'],
 store_catalog_changed:[409,'Packs have changed. Refresh the store.'],
 store_pack_unavailable:[409,'This pack is unavailable. Refresh the store.'],
 store_quote_unavailable:[404,'That pack preview is not available.'],
 store_quote_expired:[409,'This preview expired. Preview the pack again.'],
 store_quote_stale:[409,'Your collection changed. Preview the pack again.'],
 store_insufficient_xp:[409,'You don’t have enough XP for this pack.'],
 store_quote_limit:[429,'Too many pack previews. Try again in a few minutes.'],
 avatar_locked:[409,'Your account is being deleted.'],profile_required:[400,'Finish setting up your profile first.']
};
function avatarStoreService({rpc}){
 const call=async(name,args)=>{const {data,error}=await rpc(name,args);if(error){const code=Object.keys(errors).find(c=>error.message?.includes(c)),[status,message]=errors[code]||[503,'Could not reach the avatar store. Try again.'];throw Object.assign(Error(message),{status,code:code||'store_unavailable'});}return data;};
 return {
  marketState:actor=>call('gf_market_state',{p_actor:actor}),
  marketTrade:(actor,d)=>call('gf_market_trade',{p_actor:actor,p_request:d.request,p_intent:d.intent}),
  avatarMiniGame:(actor,action,id,data)=>call('gf_avatar_mini_game',{p_actor:actor,p_action:action,p_id:id,p_data:data}),
  avatarStoreSpot:(actor,claim)=>call('gf_avatar_store_spot',{p_actor:actor,p_claim:claim}),
  avatarStoreState:actor=>call('gf_avatar_store_state',{p_actor:actor}),
  avatarStoreNotice:(actor,claim)=>call('gf_avatar_store_notice',{p_actor:actor,p_action:claim?'claim':'check'}),
  avatarStoreVisit:actor=>call('gf_avatar_store_notice',{p_actor:actor,p_action:'visit'}),
  avatarStoreQuote:(actor,d)=>call('gf_avatar_store_quote',{p_actor:actor,p_pack:d.pack,p_avatar:d.avatarId,p_version:d.catalogVersion}),
  avatarStorePurchase:(actor,d)=>call('gf_avatar_store_purchase',{p_actor:actor,p_quote:d.quoteId})
 };
}
module.exports={input,avatarStoreService,marketInput};
