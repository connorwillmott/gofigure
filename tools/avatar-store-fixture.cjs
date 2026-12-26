// Isolated PostgreSQL-compatible test database. Never reads hosted credentials.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path');
async function fixture({beforeStore,beforeAchievements,beforeWildcards,beforeMarket}={}){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz default now());
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;`);
 const folder=path.resolve(__dirname,'../supabase/migrations');
 for(const file of fs.readdirSync(folder).filter(f=>f.endsWith('.sql')).sort()){
  if(file.endsWith('_avatar_store.sql')&&beforeStore)await beforeStore(db);
  if(file.endsWith('_avatar_collection_achievements.sql')&&beforeAchievements)await beforeAchievements(db);
  if(file.endsWith('_wildcard_avatar_packs.sql')&&beforeWildcards)await beforeWildcards(db);
  if(file.endsWith('_avatar_market.sql')&&beforeMarket)await beforeMarket(db);
  await db.exec(fs.readFileSync(path.join(folder,file),'utf8'));
 }
 const rpc=async(name,args)=>db.transaction(async tx=>{await tx.exec('set local role service_role');return (await tx.query('select public.'+name+'('+Object.keys(args).map((k,i)=>k+'=> $'+(i+1)).join(',')+') as value',Object.values(args))).rows[0].value;});
 return {db,rpc,async player(id,xp=1080){await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,'store@example.invalid']);await db.query("insert into public.gf_profiles(user_id,display_name,name_chosen)values($1,'Alex',true)",[id]);await db.query('insert into gf_private.player_experience(user_id,xp)values($1,$2)',[id,xp]);return id;}};
}
module.exports={fixture};
