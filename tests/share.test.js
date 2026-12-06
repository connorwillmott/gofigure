const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../dist/share.js'),'utf8');
function setup(navigator){const c=vm.createContext({navigator});vm.runInContext(code,c);return c.GoFigureShare;}
test('native share and clipboard receive the identical complete message before copy resolves',async()=>{
 const text='Go Figure\nCountry: 12/15\nNFL: 9/15\nTotal: 21/45\nhttps://playgofigure.com/';
 let resolveCopy,shared,copied;const api=setup({clipboard:{writeText:value=>{copied=value;return new Promise(r=>resolveCopy=r);}},share:data=>{shared=data;return Promise.resolve();}});
 const status={textContent:'',isConnected:true};const pending=api.shareText({text,status,label:'Scores'});
 assert.equal(shared.text,text);assert.equal(copied,text);assert.deepEqual(Object.keys(shared),['text']);resolveCopy();await pending;assert.equal(status.textContent,'Scores copied.');
});
test('clipboard-only browsers still copy the whole message',async()=>{
 let value;const api=setup({clipboard:{writeText:async text=>value=text}}),status={textContent:''};await api.shareText({text:'whole message',status});assert.equal(value,'whole message');assert.equal(status.textContent,'Score copied.');
});
test('blocked clipboard exposes selectable text without discarding the score',async()=>{
 const api=setup({}),status={textContent:''},field={hidden:true,value:'',select(){this.selected=true;}};
 await api.shareText({text:'all game scores',status,field});assert.equal(field.hidden,false);assert.equal(field.value,'all game scores');assert.equal(field.selected,true);assert.equal(status.textContent,'Score ready to copy.');
});
test('cancelling native share preserves a successful clipboard copy',async()=>{
 const error=Object.assign(new Error('cancelled'),{name:'AbortError'});const api=setup({clipboard:{writeText:async()=>{}},share:async()=>{throw error;}}),status={textContent:''};await api.shareText({text:'score',status});assert.equal(status.textContent,'Score copied.');
});
