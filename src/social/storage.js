// Keep guest games and each account in separate namespaces on shared devices.
function scopedStorage(storage,user){
 const prefix=user?`gf-account:${user}:`:'';
 const allowed=k=>user?k.startsWith(prefix):!k.startsWith('gf-account:');
 const keys=()=>Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>typeof k==='string'&&allowed(k));
 // Take a fresh snapshot per scan. Writes from another tab can change
 // the visible keys without changing the underlying storage length.
 const snapshotKeys=()=>keys().map(k=>k.slice(prefix.length));
 return {snapshotKeys,getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,value),removeItem:key=>storage.removeItem(prefix+key),key:i=>{const k=keys()[i];return k==null?null:k.slice(prefix.length);},get length(){return keys().length;}};
}
module.exports={scopedStorage};
