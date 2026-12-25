// The catalog controls the label and image. Never infer either from a client request.
const id='p-7c09e4b15fc2';
// Hosted previews must never resolve private content, even on a shared database.
function enabled(env){
 return env.VERCEL_ENV==='production';
}
const maxBytes=2*1024*1024;
function decode(picture){
 if(typeof picture!=='string'||!picture.length||picture.length>4*Math.ceil(maxBytes/3))return null;
 const bytes=Buffer.from(picture,'base64');
 if(bytes.length>maxBytes||bytes.length<33||bytes.toString('base64')!==picture)return null;
 if(bytes.toString('hex',0,8)!=='89504e470d0a1a0a'||bytes.toString('ascii',12,16)!=='IHDR')return null;
 return bytes;
}
function metadata(data){
 return data?.id===id&&typeof data.name==='string'&&data.name.trim()&&data.name.length<=80?{id,name:data.name}:null;
}
async function equipped(rpc){
 try{
  const {data,error}=await rpc('gf_prize_metadata',{p_actor:null});
  const item=!error&&metadata(data);
  return item?{...item,picture:'/api/social?action=equipped-art'}:null;
 }catch{return null;}
}
async function artwork(api,actor){
 const item=metadata(await api.prizeMetadata(actor));
 const png=item&&await api.prizePicture(actor);
 if(!decode(png))throw Error('Picture unavailable');
 return {...item,picture:'data:image/png;base64,'+png};
}
module.exports={id,enabled,decode,equipped,artwork};
