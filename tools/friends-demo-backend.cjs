// Local review only. This file is not imported by deployed API code.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto');
const A='10000000-0000-4000-8000-000000000001',B='10000000-0000-4000-8000-000000000002';
async function demoBackend(){
 const db=new PGlite(),root=path.resolve(__dirname,'..'),sessions=new Map();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;`);
 for(const file of fs.readdirSync(path.join(root,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',file),'utf8'));
 for(const [id,name]of [[A,'Alex'],[B,'Sam']]){
  await db.query('insert into auth.users values($1,$2,now(),false,null)',[id,name.toLowerCase()+'@example.invalid']);
  await db.query('insert into public.gf_profiles(user_id,display_name,name_chosen) values($1,$2,false)',[id,name]);
 }
 await db.query('insert into public.gf_friendships(user_low,user_high) values($1,$2)',[A,B]);
 const userFor=id=>({id,email:(id===A?'alex':'sam')+'@example.invalid',email_confirmed_at:new Date().toISOString(),last_sign_in_at:new Date().toISOString(),role:'authenticated',aud:'authenticated',is_anonymous:false});
 const session=id=>{const sid=crypto.randomUUID(),u=userFor(id),access=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:id,session_id:sid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.local-demo-only';sessions.set(access,u);return {access_token:access,refresh_token:crypto.randomBytes(24).toString('hex'),expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:u};};
 const backend=()=>({
  async user(token){const u=sessions.get(token);if(!u)throw Object.assign(Error('Please sign in again.'),{status:401});return u;},
  async call(actor,action,data={}){try{return await db.transaction(async tx=>{await tx.exec('set local role service_role');return (await tx.query('select public.gf_social($1,$2,$3::jsonb) as value',[actor,action,JSON.stringify(data)])).rows[0].value;});}catch(error){throw Object.assign(Error(error.message.split('\n')[0]),{status:error.message.includes('conflict')?409:400});}},
  async snapshot(id){return (await db.query('select public.gf_release_snapshot($1) as value',[id])).rows[0].value;},
  async publish(r){await db.query('select public.gf_publish_release($1::jsonb)',[JSON.stringify(r)]);},
  async deleteAccount(id){for(const [token,u]of sessions)if(u.id===id)sessions.delete(token);await db.query('delete from auth.users where id=$1',[id]);}
 });
 return {backend,async auth(req,res,data){const part=new URL(req.url,'http://localhost').pathname.split('/').at(-1);res.setHeader('Content-Type','application/json');
  if(part==='otp'){res.end('{}');return;}
  if(part==='verify'){if(data.token!=='123456'||!['alex@example.invalid','sam@example.invalid'].includes(data.email)){res.statusCode=400;res.end(JSON.stringify({msg:'Use alex@example.invalid or sam@example.invalid and code 123456.'}));return;}res.end(JSON.stringify(session(data.email.startsWith('alex')?A:B)));return;}
  const token=(req.headers.authorization||'').replace(/^Bearer /,'');
  if(part==='user'&&sessions.has(token)){res.end(JSON.stringify(sessions.get(token)));return;}
  if(part==='logout'){const u=sessions.get(token);if(u)for(const [key,value]of sessions)if(value.id===u.id)sessions.delete(key);res.end('{}');return;}
  res.statusCode=401;res.end(JSON.stringify({msg:'Please sign in again.'}));
 }};
}
module.exports={demoBackend};
