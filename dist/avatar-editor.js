/* Shared, optional picture editor. Drafts stay local until Save picture. */
(()=>{
 const avatars=window.GoFigureAvatars,social=window.GoFigureSocial;if(!avatars||!social?.enabled)return;
 let active=null;
 async function decode(file){
  if(typeof createImageBitmap==='function')try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
  return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('image_decode'));};img.src=url;});
 }

 async function open(){
  if(active){active.focus();return;}await social.ready;if(!social.user)return;
  const owner=social.user.id,previous=document.activeElement,d=document.createElement('dialog');active=d;d.className='avatar-editor';d.setAttribute('aria-labelledby','avatar-title');
  d.innerHTML='<header><h2 id="avatar-title">Your picture</h2><button type="button" class="avatar-close" aria-label="Close picture editor">×</button></header><div class="avatar-editor-body"><div class="avatar-current"><div data-current></div><div><button type="button" class="avatar-upload">Upload photo</button><p class="avatar-subtext">Shown with your name</p></div></div><input type="file" accept="image/jpeg,image/png,image/webp" hidden><div class="avatar-crop" hidden><canvas width="256" height="256" tabindex="0" aria-label="Photo crop. Drag or use arrow keys to position"></canvas><label>Zoom<input type="range" aria-label="Photo zoom" min="1" max="3" step="0.01" value="1"></label></div><p class="avatar-grid-title">Or pick one</p><div class="avatar-grid"></div><p class="avatar-status" role="status" aria-live="polite">Loading your picture…</p></div><footer><button type="button" class="avatar-cancel">Cancel</button><button type="button" class="avatar-save" disabled>Save picture</button></footer>';
  let settings=null,choice=null,image=null,zoom=1,x=0,y=0,saving=false,fileSequence=0,drag=null;
  const note=d.querySelector('[role=status]'),save=d.querySelector('.avatar-save'),crop=d.querySelector('.avatar-crop'),canvas=d.querySelector('canvas'),ctx=canvas.getContext('2d'),slider=d.querySelector('[type=range]'),current=d.querySelector('[data-current]'),grid=d.querySelector('.avatar-grid');
  const close=()=>{if(saving)return;fileSequence++;d.close();d.remove();active=null;image?.close?.();if(previous?.isConnected)previous.focus({preventScroll:true});};
  d.querySelector('.avatar-close').onclick=d.querySelector('.avatar-cancel').onclick=close;
  d.addEventListener('cancel',e=>{e.preventDefault();close();});let outside=false;
  const isOutside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  d.addEventListener('pointerdown',e=>outside=e.target===d&&isOutside(e));d.addEventListener('click',e=>{if(outside&&e.target===d&&isOutside(e))close();outside=false;});
  const mark=()=>{grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(choice?.kind===b.dataset.kind&&(choice.kind==='initials'||choice.id===b.dataset.id))));};
  function preview(){if(choice.kind==='photo'&&image)return;current.innerHTML=avatars.render(choice,settings.name);avatars.bind(current);mark();}
  function draw(){
   if(!image)return;const scale=Math.max(256/image.width,256/image.height)*zoom,w=image.width*scale,h=image.height*scale;
   x=Math.max(-(w-256)/2,Math.min((w-256)/2,x));y=Math.max(-(h-256)/2,Math.min((h-256)/2,y));
   ctx.fillStyle='#fff8e7';ctx.fillRect(0,0,256,256);ctx.drawImage(image,(256-w)/2+x,(256-h)/2+y,w,h);
   current.innerHTML='<span class="gf-avatar"><img alt="" src="'+canvas.toDataURL('image/jpeg',.85)+'"></span>';mark();
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:x,startY:y};};
  canvas.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const scale=256/canvas.getBoundingClientRect().width;x=drag.startX+(e.clientX-drag.x)*scale;y=drag.startY+(e.clientY-drag.y)*scale;draw();};
  canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
  canvas.onkeydown=e=>{const move={ArrowLeft:[-4,0],ArrowRight:[4,0],ArrowUp:[0,-4],ArrowDown:[0,4]}[e.key];if(move){e.preventDefault();x+=move[0];y+=move[1];draw();}};
  slider.oninput=()=>{zoom=Number(slider.value);draw();};
  d.querySelector('.avatar-upload').onclick=()=>{if(settings&&!saving)d.querySelector('[type=file]').click();};
  d.querySelector('[type=file]').onchange=async e=>{
   const file=e.target.files?.[0],seq=++fileSequence;e.target.value='';if(!file)return;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){note.textContent='Choose a JPEG, PNG or WebP under 8 MB.';return;}
   note.textContent='Opening photo…';save.disabled=true;
   try{const img=await decode(file);
    if(seq!==fileSequence||!d.isConnected){img.close();return;}if(!img.width||!img.height)throw Error();image?.close?.();image=img;zoom=1;x=y=0;slider.value='1';choice={kind:'photo'};crop.hidden=false;draw();save.disabled=false;note.textContent='Drag to position. Use zoom to crop.';
   }catch{if(seq===fileSequence&&d.isConnected){note.textContent='Couldn’t open that photo. Try another.';save.disabled=!settings;}}
  };
  // Decode honors orientation. Canvas exports pixels without source metadata.
  document.body.append(d);d.showModal();
  try{settings=await social.api('avatar');if(!d.isConnected||social.user?.id!==owner){close();return;}choice=settings.avatar;preview();
   const options=[{id:'',name:'Initials',kind:'initials'},...avatars.presets.map(p=>({...p,kind:'preset'}))];
   for(const item of options){const b=document.createElement('button');b.type='button';b.dataset.kind=item.kind;b.dataset.id=item.id;b.setAttribute('aria-label',item.name);b.innerHTML=avatars.render(item,settings.name)+'<span>'+item.name+'</span>';b.onclick=()=>{fileSequence++;choice={kind:item.kind,...item.kind==='preset'&&{id:item.id}};crop.hidden=true;preview();note.textContent='';save.disabled=false;};grid.append(b);}mark();save.disabled=false;note.textContent='';
  }catch{if(d.isConnected)note.textContent='Couldn’t load your picture. Close this and try again.';}
  save.onclick=async()=>{
   if(!settings||!choice||saving)return;if(social.user?.id!==owner){note.textContent='Your account changed. Close this and try again.';return;}
   const payload={kind:choice.kind,version:settings.version,...choice.kind==='preset'&&{id:choice.id}};
   if(choice.kind==='photo'){if(!image){close();return;}payload.jpeg=canvas.toDataURL('image/jpeg',.85).split(',')[1];}
   saving=true;d.querySelectorAll('button,input').forEach(b=>b.disabled=true);note.textContent='Saving…';
   try{const result=await social.api('avatar',{method:'POST',data:payload});saving=false;close();if(social.user?.id===owner)window.dispatchEvent(new CustomEvent('gf-avatar-changed',{detail:result}));}
   catch(e){saving=false;d.querySelectorAll('button,input').forEach(b=>b.disabled=false);note.textContent=e.message||'Couldn’t save. Try again.';}
  };
 }
 window.GoFigureAvatarEditor={open};
})();
