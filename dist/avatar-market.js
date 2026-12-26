/* Store subviews. No balances or ownership are mutated on the client. */
window.GoFigureMarket=({av,all,esc,fmt,host})=>{
 let id,key,qty=1,price='',tier='',order='',intent=null,fromListing=false;
 const xp=n=>fmt(n)+' XP';
 const btn=(go,label,cls='store-primary',data='',attrs='')=>`<button type="button" class="${cls}" data-go="${go}" data-id="${esc(data)}" ${attrs}>${label}</button>`;
 const link=(go,label,data)=>btn(go,label,'link',data);
 const art=i=>av.render({kind:'preset',id:i},'');
 const card=i=>({name:esc(all.get(i).name),badge:av.rarityBadge(all.get(i)),art:art(i)});
 const supply=(m,i)=>m.listings.filter(x=>!x.sold&&x.id===i);
 const reserved=(m,i)=>supply(m,i).filter(x=>x.mine).length;
 const number=(s,i)=>s.owned.find(x=>x.id===i)?.copies||0;
 const valid=v=>/^\d+$/.test(v)&&+v>0&&Number.isSafeInteger(+v*qty);
 const ledger=rows=>'<div class="ledger">'+rows.map(([k,v])=>`<div class="pair"><span>${k}</span><b>${v}</b></div>`).join('')+'</div>';
 const total=v=>valid(v)?ledger([['Total if sold',xp(+v*qty)]]):'';
 const pair=(a,b)=>'<div class="actions">'+a+b+'</div>';
 const head=c=>`<div class="card-head">${c.art}<div class="name"><b>${c.name}</b>${c.badge}</div></div>`;
 const hero=(c,sub='')=>`<div class="hero">${c.art}<h2 tabindex="-1">${c.name}</h2>${c.badge}${sub?'<p>'+sub+'</p>':''}</div>`;
 const back='<button class="store-secondary" data-view="shop">Back to store</button>';
 const collection='<button class="store-secondary" data-view="collection">Collection</button>';
 function suggested(i,m){
  const base={Common:35,Uncommon:70,Rare:150,Legendary:350}[all.get(i).tier],n=supply(m,i).length;
  return n?Math.round(base*(1+0.2/(1+n))):base;
 }
 function counter(n){
 return n>1?'<div class="quantity" role="group" aria-label="Copies"><span>Quantity<small>'+n+' available</small></span><div>'+btn('minus','<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M2 9H16" stroke="currentColor" stroke-width="2.5"/></svg>','','','aria-label="Decrease quantity" '+(qty===1?'disabled':''))+'<output aria-label="Quantity">'+qty+'</output>'+btn('plus','<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M2 9H16M9 2V16" stroke="currentColor" stroke-width="2.5"/></svg>','','','aria-label="Increase quantity" '+(qty===n?'disabled':''))+'</div></div>':''
 }
 function gates(m,controller,earn){
  return '<div class="market">'+(m?btn('browse','<span class="group">'+art('disco-otter')+art('lawn-shark')+'</span>Marketplace<b aria-hidden="true">→</b>','gateway'):'')+
   (earn?btn('earn','<span class="group">'+controller+'</span>Earn More XP<b aria-hidden="true">→</b>','gateway'):'')+'</div>';
 }
 const title=t=>'<h2 tabindex="-1">'+t+'</h2>';
 const select=(name,values,value)=>'<select aria-label="'+name+'">'+values.map((v,i)=>'<option value="'+(i?v:'')+'" '+(v===value?'selected':'')+'>'+v+'</option>').join('')+'</select>';
 function browse(s,m,mine){
  let rows=m.listings.filter(x=>all.has(x.id)&&x.mine===mine);
  let out=title('Marketplace')+'<div class="tabs">'+['browse','mine'].map((g,j)=>btn(g,j?'My listings':'Browse','','','aria-pressed="'+(!!j===mine)+'"')).join('')+'</div>';
  if(!mine){
   out+='<div class="filter">'+select('Rarity',['All rarities','Legendary','Rare','Uncommon','Common'],tier)+select('Sort',['Newest','Price ↑','Price ↓','Affordable'],order)+'</div>';
   rows=rows.filter(x=>(!tier||all.get(x.id).tier===tier)&&(order!=='Affordable'||x.price<=s.wallet.available));
   if(order.startsWith('Price'))rows.sort((a,b)=>(a.price-b.price)*(order==='Price ↑'?1:-1));
  }
  if(!rows.length)out+='<p class="empty">'+(mine?'You have no listings.':tier||order?'No matching listings.':'No listings yet.')+'</p>';
  out+='<div class="listings">'+rows.map(x=>{
   const c=card(x.id);
   const label=c.art+'<span class="name"><b>'+c.name+'</b>'+c.badge+'</span>';
   if(mine)return '<div class="sales">'+label+'<div class="ask"><span class="marked '+(x.sold?'sold':'')+'">'+(x.sold?'Sold':'Listed')+'</span><strong>'+xp(x.price)+'</strong>'+(x.sold?'':link('cancel','Cancel',x.key))+'</div></div>';
   return btn('detail',label+'<span class="ask"><strong>'+xp(x.price)+'</strong><i>›</i></span>','row',x.key);
  }).join('')+'</div>';
  return out+collection+back;
 }
 function render(view,s,earn){
  const m=s.market;
  if(view==='earn')return title('Earn More XP')+earn+(fromListing?btn('detail','Return to listing','store-secondary',key):back);
  if(!m)return title('Marketplace unavailable')+back;
  if(view==='browse'||view==='mine')return browse(s,m,view==='mine');
  const listing=m.listings.find(x=>x.key===key&&!x.sold),c=all.has(id)&&card(id);
  if(!c||(['detail','buy','cancel'].includes(view)&&!listing))return title('Listing unavailable')+btn('browse','Marketplace');
  const item=m.prices[id],n=item?.available||0,q=item?.quick,held=reserved(m,id),owned=number(s,id)+held;
  const warning=s.avatar?.id===id&&number(s,id)===qty?'<div class="fallback">'+art('cool-globe')+'<div><b>Last available '+(qty===1?'copy':'copies')+'</b><br>Your profile will switch to Cool globe.</div></div>':'';
  const stats='<div class="stat"><div><b>'+fmt(owned)+'</b><span>You own</span></div><div><b>'+fmt(supply(m,id).length)+'</b><span>Listed now</span></div></div><p class="caption">Recorded global pack pulls · '+fmt(item?.pulls||0)+'</p>';
  const funds=s.wallet.available;
  switch(view){
   case 'detail':return hero(c)+stats+btn('buy','Buy · '+xp(listing.price),'store-primary','',funds<listing.price?'disabled':'')+
    (funds<listing.price?'<p>'+xp(listing.price-funds)+' more needed</p>'+(earn?link('earn','Earn More XP'):''):'')+link('browse','Back to marketplace');
   case 'buy':return title('Confirm purchase')+head(c)+ledger([['Copies owned',owned+' → '+(owned+1)],['Price',xp(listing.price)],['Balance after purchase',xp(funds-listing.price)]])+btn('commit','Confirm · '+xp(listing.price))+link('detail','Back',key);
   case 'cancel':return title('Cancel listing?')+head(c)+ledger([['Price',xp(listing.price)]])+pair(btn('mine','Keep listed','outline'),btn('commit','Cancel listing'));
   case 'manage':return hero(c,held?held+' listed':'')+stats+
    (number(s,id)?s.avatar?.id===id&&!s.avatar.shiny?'<p>Equipped</p>':'<button class="store-primary" data-equip="'+esc(id)+'" data-shiny="false">Equip</button>':'')+
    (m.enabled&&n?pair(btn('quick','Quick Sell','outline'),btn('price','List for Sale')):'')+(held?link('mine','Manage listings'):'')+collection;
   case 'quick':return title('Quick Sell')+head(c)+counter(n)+ledger([['Copies owned',owned+' → '+(owned-qty)],['Per copy',xp(q)],['New balance',xp(funds+q*qty)]])+warning+btn('commit','Quick Sell · +'+xp(q*qty))+link('manage','Back',id);
   case 'price':return title('List for sale')+head(c)+counter(n)+'<div class="price"><label for="price">Price per copy</label><div><input type="text" inputmode="numeric" id="price" placeholder="Suggested · '+suggested(id,m)+'" aria-describedby="price-error" value="'+esc(price)+'"> XP</div><p id="price-error" role="alert"></p></div><div id="total" aria-live="polite">'+total(price)+'</div>'+warning+btn('review','Review listing')+link('manage','Back',id);
   case 'review':return title('Confirm listing')+head(c)+ledger([['Available copies',number(s,id)+' → '+(number(s,id)-qty)],['Price per copy',xp(+price)],['Total if sold',xp(+price*qty)]])+warning+btn('commit',qty===1?'List for '+xp(+price):'List '+qty+' · '+xp(+price)+' each')+link('price','Edit price');
  }
 }
 function change(e){
  if(e.target.id==='price'){
   price=e.target.value.trim();host.querySelector('#price-error').textContent='';
   host.querySelector('#total').innerHTML=total(price);
  }
  if(e.target.matches('.filter select')){
   const k=e.target.getAttribute('aria-label');
   if(k==='Rarity')tier=e.target.value;else order=e.target.value;
   return '[aria-label="'+k+'"]';
  }
 }
 function choose(b,view,s){
  const g=b.dataset.go,d=b.dataset.id,m=s.market;
  if(g==='commit')return {intent};
  if(g==='detail'||g==='cancel'){key=d;id=m?.listings.find(x=>x.key===key)?.id}
  if(g==='manage')id=d;
  if(g==='earn')fromListing=view==='detail';
  if(g==='quick'||g==='price'&&view!=='review'){qty=1;price=''}
  if(g==='minus'||g==='plus'){
   qty=Math.min(m.prices[id].available,Math.max(1,qty+(g==='plus'?1:-1)));
   if(view==='quick')intent.quantity=qty;
   return {focus:'[data-go="'+g+'"]:enabled'};
  }
  if(g==='review'&&!valid(price)){
   host.querySelector('#price-error').textContent='Enter a positive whole XP price.';
   host.querySelector('#price').focus();return {};
  }
  if(g==='review'||g==='quick'){
   intent={request:crypto.randomUUID(),id,quantity:qty,revision:s.wallet.revision,version:s.avatarVersion,
    ...g==='quick'?{action:g}:{action:'list',price:+price}};
  }
  if(g==='buy'||g==='cancel')intent={request:crypto.randomUUID(),action:g,listing:key};
  return {next:g};
 }
 return {render,choose,change,gates,reserved,link,returnView:()=>fromListing?'detail':'earn',
  reset(){intent=null;id=key=undefined;price=tier=order='';fromListing=false;qty=1}};
};
