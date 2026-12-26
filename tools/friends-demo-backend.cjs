// Local review only. This file is not imported by deployed API code.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto');
const A='10000000-0000-4000-8000-000000000001',B='10000000-0000-4000-8000-000000000002';
async function demoBackend({avatarStore=false}={}){
 const db=new PGlite(),root=path.resolve(__dirname,'..'),sessions=new Map(),photos=new Map();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz default now());
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;`);
 for(const file of fs.readdirSync(path.join(root,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',file),'utf8'));
 for(const [id,name]of [[A,'Alex'],[B,'Sam']]){
  await db.query('insert into auth.users values($1,$2,now(),false,null)',[id,name.toLowerCase()+'@example.invalid']);
  await db.query('insert into public.gf_profiles(user_id,display_name,name_chosen) values($1,$2,false)',[id,name]);
 }
 await db.query('insert into public.gf_friendships(user_low,user_high) values($1,$2)',[A,B]);
 // Clearly fictional review fixtures; this server never contacts hosted Auth/database.
 const demoPeople=[[B,'Sam',46],['10000000-0000-4000-8000-000000000003','Maya',50],['10000000-0000-4000-8000-000000000004','Jordan',44]];
 for(const [id,name] of demoPeople){if(id!==B){await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous) values($1,$2,now(),false)',[id,name.toLowerCase()+'@example.invalid']);await db.query('insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible) values($1,$2,true,true)',[id,name]);}else await db.query('update public.gf_profiles set name_chosen=true,world_visible=true where user_id=$1',[id]);}
 await db.exec("update public.gf_profiles set share_achievements=true,name_chosen=true,world_visible=true; select public.gf_players('10000000-0000-4000-8000-000000000004','request',jsonb_build_object('id',(select player_id from public.gf_profiles where user_id='10000000-0000-4000-8000-000000000001')));");
 const date=require('../dist/games').pacificDate(),catalog=require('../lib/social/catalog');let gameIndex=0;
 for(const game of ['country','pop','nfl','mlb']){let r;try{r=catalog.release(game,date);}catch{continue;}await db.query('select public.gf_publish_release($1::jsonb)',[JSON.stringify(r)]);
  for(const [id,,total] of demoPeople){const points=Math.floor(total/4)+(gameIndex<total%4?1:0);await db.query('insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash) values($1,$2,$3,$4,$5)',[id,r.id,points,[2,2,2,4,points-10],'a'.repeat(64)]);}gameIndex++;
 }
 const userFor=id=>({id,email:(id===A?'alex':'sam')+'@example.invalid',email_confirmed_at:new Date().toISOString(),last_sign_in_at:new Date().toISOString(),role:'authenticated',aud:'authenticated',is_anonymous:false});
 const session=id=>{const sid=crypto.randomUUID(),u=userFor(id),access=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:id,session_id:sid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.local-demo-only';sessions.set(access,u);return {access_token:access,refresh_token:crypto.randomBytes(24).toString('hex'),expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:u};};
  const rpc=async(name,args)=>{try{return {data:(await db.query('select public.'+name+'('+Object.keys(args).map((k,i)=>k+'=> $'+(i+1)).join(',')+') as value',Object.values(args))).rows[0].value};}catch(error){return {error};}};
 const storage={from:()=>({list:async(prefix,{limit=100,offset=0}={})=>({data:[...photos.keys()].filter(k=>k.startsWith(prefix+'/')).slice(offset,offset+limit).map(k=>({name:k.slice(prefix.length+1)}))}),upload:async(key,bytes)=>{photos.set(key,bytes);return {};},remove:async(keys)=>{for(const key of keys)photos.delete(key);return {};},createSignedUrls:async keys=>({data:keys.map(key=>({path:key,signedUrl:'/demo-avatars/'+key}))})})};
 const avatars=require('../lib/social/avatars').avatarService({rpc,storage});
 if(avatarStore){
  await db.exec('update gf_private.avatar_store_settings set purchases_enabled=true,market_enabled=true');
  await db.query("insert into gf_private.avatar_gifts(avatar_id,user_id)values('stinky',$1)",[B]);
  await db.query('insert into gf_private.player_experience(user_id,xp)values($1,1080)on conflict(user_id)do update set xp=1080',[A]);
  // A fictional, disclosed shiny fixture for visual review; no production roll
  // controls exist. Its receipt, owned item and cost stay internally consistent.
  await db.query('insert into gf_private.player_experience(user_id,xp)values($1,1080)on conflict(user_id)do update set xp=1080',[B]);
  await db.exec("create function gf_private.demo_shiny()returns trigger language plpgsql as $$begin new.shiny:=not exists(select 1 from gf_private.avatar_inventory where user_id=new.user_id);return new;end$$;create trigger demo_shiny before insert on gf_private.avatar_inventory for each row execute function gf_private.demo_shiny();");
  const q=(await rpc('gf_avatar_store_quote',{p_actor:B,p_pack:'common',p_avatar:null,p_version:5})).data;
  const r=(await rpc('gf_avatar_store_purchase',{p_actor:B,p_quote:q.id})).data;
  await db.exec('drop trigger demo_shiny on gf_private.avatar_inventory;drop function gf_private.demo_shiny()');
  await db.query('update gf_private.avatar_inventory set shiny=(avatar_id=$2) where user_id=$1',[B,r.receipt.items[0].id]);
  await db.query('update gf_private.avatar_purchases set items=$2::jsonb where quote_id=$1',[q.id,JSON.stringify(r.receipt.items.map((item,i)=>({...item,shiny:i===0})))]);
 }
 for(const [id,,]of demoPeople){const p=(await db.query('select public.gf_avatar_preferences($1) as value',[id])).rows[0].value;await avatars.saveAvatar(id,{kind:'preset',id:id===B?'lucky-duck':id.endsWith('3')?'space-cadet':'good-egg',version:p.version});}
 const backend=()=>({
  ...avatars,
  ...require('../lib/social/avatar-store').avatarStoreService({rpc}),
  async user(token){const u=sessions.get(token);if(!u)throw Object.assign(Error('Please sign in again.'),{status:401});return u;},
  async call(actor,action,data={}){try{return await db.transaction(async tx=>{await tx.exec('set local role service_role');return (await tx.query('select public.gf_social($1,$2,$3::jsonb) as value',[actor,action,JSON.stringify(data)])).rows[0].value;});}catch(error){throw Object.assign(Error(error.message.split('\n')[0]),{status:error.message.includes('conflict')?409:400});}},
  async dailySelection(actor,date,games=null){return (await db.query('select public.gf_daily_selection($1,$2,$3) as value',[actor,date,games])).rows[0].value;},
  async setupProfile(actor,name,globalVisible){return (await db.query('select public.gf_profile_setup($1,$2,$3) as value',[actor,name,globalVisible])).rows[0].value;},
  async worldLeaderboard(actor,date,game){return (await db.query('select public.gf_world_leaderboard($1,$2,$3) as value',[actor,date,game])).rows[0].value;},
  async achievementNotices(actor,earned,ack){return (await db.query('select public.gf_achievement_notices($1,$2,$3) as value',[actor,earned,ack])).rows[0].value;},
  async podiumRewards(actor,ack=[]){return (await db.query('select public.gf_podium_rewards($1,$2) as value',[actor,ack])).rows[0].value;},
  async achievements(actor){return (await db.query('select public.gf_achievement_stats($1) as value',[actor])).rows[0].value;},
  async players(actor,action,data={}){try{return (await db.query('select public.gf_players($1,$2,$3::jsonb) as value',[actor,action,JSON.stringify(data)])).rows[0].value;}catch{throw Object.assign(Error('Could not update players.'),{status:400});}},
  async deliverFriendMail(){return {status:'preview_disabled'};},
  async achievementActivity(actor,kind,release,round){return (await db.query('select public.gf_achievement_activity($1,$2,$3,$4) as value',[actor,kind,release,round??null])).rows[0].value;},
  async worldPreference(actor,enabled){return (await db.query('select public.gf_world_preference($1,$2) as value',[actor,enabled])).rows[0].value;},
  async snapshot(id){return (await db.query('select public.gf_release_snapshot($1) as value',[id])).rows[0].value;},
  async publish(r){await db.query('select public.gf_publish_release($1::jsonb)',[JSON.stringify(r)]);},
  async deleteAccount(id){const locked=await avatars.beginAvatarDelete(id);if(locked)await avatars.clearAvatarFiles(locked.playerId);for(const [token,u]of sessions)if(u.id===id)sessions.delete(token);await db.query('delete from auth.users where id=$1',[id]);}
 });
 return {backend,photo:key=>photos.get(key),async auth(req,res,data){const part=new URL(req.url,'http://localhost').pathname.split('/').at(-1);res.setHeader('Content-Type','application/json');
  if(part==='otp'){res.end('{}');return;}
  if(part==='verify'){if(data.token!=='123456'||!['alex@example.invalid','sam@example.invalid'].includes(data.email)){res.statusCode=400;res.end(JSON.stringify({msg:'Use alex@example.invalid or sam@example.invalid and code 123456.'}));return;}res.end(JSON.stringify(session(data.email.startsWith('alex')?A:B)));return;}
  const token=(req.headers.authorization||'').replace(/^Bearer /,'');
  if(part==='user'&&sessions.has(token)){res.end(JSON.stringify(sessions.get(token)));return;}
  if(part==='logout'){const u=sessions.get(token);if(u)for(const [key,value]of sessions)if(value.id===u.id)sessions.delete(key);res.end('{}');return;}
  res.statusCode=401;res.end(JSON.stringify({msg:'Please sign in again.'}));
 }};
}
module.exports={demoBackend};
