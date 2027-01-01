const crypto=require('node:crypto');
const prize=require('./private-prize');
const {allPresets:presets}=require('../../dist/avatars');
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const MAX=98304,maintenance=new Map();
function jpeg(value){
 if(typeof value!=='string'||!value.length||value.length>Math.ceil(MAX/3)*4||value.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))fail('Choose a JPEG, PNG or WebP photo and try again.');
 const b=Buffer.from(value,'base64');if(b.length<4||b.length>MAX||b.toString('base64')!==value||b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)fail('Could not read that photo.');
 let pos=2,dimensions=false,scan=false;
 while(pos<b.length-2){
  if(b[pos++]!==255)fail('Could not read that photo.');while(b[pos]===255)pos++;
  const marker=b[pos++];if(marker===0xda){scan=true;break;}
  if(![0xe0,0xe2,0xdb,0xc4,0xc0,0xc2,0xdd].includes(marker)||pos+2>b.length)fail('Could not read that photo.');
  const len=b.readUInt16BE(pos);if(len<2||pos+len>b.length-2)fail('Could not read that photo.');
  if(marker===0xc0||marker===0xc2){if(len<8||b.readUInt16BE(pos+3)!==256||b.readUInt16BE(pos+5)!==256)fail('Could not resize that photo.');dimensions=true;}
  pos+=len;
 }
 if(!dimensions||!scan)fail('Could not read that photo.');return b;
}
function input(data){
 if(!Number.isSafeInteger(data.version)||data.version<0||data.version>2147483647||!['initials','preset','photo'].includes(data.kind))fail('Invalid picture.');
 if(data.kind==='preset'&&!presets.some(p=>p.id===data.id))fail('Choose one of the pictures shown.');
 return {kind:data.kind,version:data.version,...data.kind==='preset'&&{id:data.id},...data.kind==='photo'&&{bytes:jpeg(data.jpeg)}};
}
function avatarService({rpc,storage,maintenanceKey,allowPrivateArt=false}){
 const bucket=storage.from('gf-avatars');let nextPrune=0;
 const call=async(name,args)=>{const {data,error}=await rpc(name,args);if(error){const code=['avatar_conflict','avatar_locked','avatar_limit'].find(c=>error.message?.includes(c));const messages={avatar_conflict:'Your picture changed in another tab. Close this and try again.',avatar_locked:'Your account is being deleted.',avatar_limit:'Too many photo uploads. Try again in 10 minutes.'};fail(messages[code]||'Could not save your picture. Try again.',code==='avatar_limit'?429:code?409:503);}return data;};
 async function remove(paths,required=false){if(!paths.length)return;try{const {error}=await bucket.remove(paths);if(error)throw error;}catch{if(required)fail('Could not remove your photos. Try again.',503);}}
 async function prune(){if(Date.now()<(maintenanceKey?maintenance.get(maintenanceKey)||0:nextPrune))return;nextPrune=Date.now()+300000;if(maintenanceKey)maintenance.set(maintenanceKey,nextPrune);try{const paths=await call('gf_avatar_orphans',{});await remove(Array.isArray(paths)?paths:[]);}catch{/* Retry on a later picture change; cleanup failure never fails the saved picture. */}}

 async function present(values){
  const entries=Object.entries(values),paths=[...new Set(entries.filter(([,a])=>a.kind==='photo').map(([,a])=>a.path))],signed=new Map();
  if(paths.length)try{const {data,error}=await bucket.createSignedUrls(paths,300);if(!error)for(const item of data||[])if(item.signedUrl)signed.set(item.path,item.signedUrl);}catch{/* A picture delivery failure falls back to initials. */}
  const special=a=>a?.kind==='preset'&&a.id===prize.id;
  const art=allowPrivateArt&&entries.some(([,a])=>special(a))?await prize.equipped(rpc):null;
  return Object.fromEntries(entries.map(([id,a])=>{
   if(special(a))return [id,art?{...a,prize:art}:{kind:'initials'}];
   if(a.kind!=='photo')return [id,a];
   return [id,signed.has(a.path)?{kind:'photo',url:signed.get(a.path)}:{kind:'initials'}];
  }));
 }
 async function preferences(actor){return call('gf_avatar_preferences',{p_actor:actor});}
 return {
  async beginAvatarDelete(actor){return call('gf_avatar_delete_state',{p_actor:actor,p_begin:true});},
  async cancelAvatarDelete(actor){return call('gf_avatar_delete_state',{p_actor:actor,p_begin:false});},
  async clearAvatarFiles(playerId){
   if(!/^[a-f0-9-]{36}$/.test(playerId||''))fail('Could not remove your photos.',503);
   for(let page=0;page<20;page++){const {data,error}=await bucket.list(playerId,{limit:100,offset:0});if(error)fail('Could not remove your photos. Try again.',503);if(!data?.length)return;const paths=data.filter(f=>/^[a-f0-9-]{36}\.jpg$/.test(f.name)).map(f=>playerId+'/'+f.name);if(!paths.length)fail('Could not remove your photos.',503);await remove(paths,true);}
   fail('Could not remove all photos. Try again.',503);
  },
  pruneAvatars:prune,
  presentAvatars:present,
  async avatars(actor,ids){return present(await call('gf_player_avatars',{p_actor:actor,p_ids:ids}));},
  async avatarNotice(actor,claim,today){return call('gf_avatar_notice',{p_actor:actor,p_claim:claim,p_today:today});},
  async avatarSettings(actor){const p=await preferences(actor);return {playerId:p.playerId,name:p.name,version:p.version,avatar:(await present({self:p.avatar})).self};},
  async saveStoreAvatar(actor,choice){
   const {data:p,error}=await rpc('gf_avatar_store_equip',{p_actor:actor,p_avatar:choice.id,p_shiny:choice.shiny,p_expected:choice.version});
   if(error){const code=['avatar_conflict','avatar_locked','avatar_unowned','invalid_avatar'].find(k=>error.message?.includes(k));
    fail(code==='avatar_unowned'?'Unlock that avatar first.':code==='avatar_conflict'?'Your picture changed in another tab. Refresh and try again.':code==='avatar_locked'?'Your account is being deleted.':'Could not change your picture. Try again.',code==='avatar_unowned'?403:code?409:503);}
   if(p.previousPath)await remove([p.previousPath]);await prune();
   return {playerId:p.playerId,name:p.name,version:p.version,avatar:(await present({self:p.avatar})).self};
  },
  async saveAvatar(actor,choice){
   const old=await preferences(actor);if(old.locked)fail('Your account is being deleted.',409);if(choice.version!==old.version)fail('Your picture changed in another tab. Close this and try again.',409);
   let key=null;
   if(choice.kind==='photo'){await call('gf_avatar_upload_allowed',{p_actor:actor});key=old.playerId+'/'+crypto.randomUUID()+'.jpg';const {error}=await bucket.upload(key,choice.bytes,{contentType:'image/jpeg',upsert:false,cacheControl:'300'});if(error)fail('Could not upload your photo. Try again.',503);}
   let p;try{p=await call('gf_avatar_preferences',{p_actor:actor,p_kind:choice.kind,p_value:choice.kind==='preset'?choice.id:key,p_expected:choice.version});}catch(e){if(key)await remove([key]);throw e;}
   if(p.previousPath)await remove([p.previousPath]);await prune();
   return {playerId:p.playerId,name:p.name,version:p.version,avatar:(await present({self:p.avatar})).self};
  }
 };
}
module.exports={input,jpeg,avatarService,MAX};
