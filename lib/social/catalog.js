const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const games=require('../../dist/games');
const root=path.resolve(__dirname,'../../dist');
function read(file){const location=path.resolve(root,'.'+file);if(!location.startsWith(root+path.sep))throw Error('Invalid content path');return JSON.parse(fs.readFileSync(location,'utf8'));}
function release(game,date){const definition=games.definitions.find(g=>g.id===game);if(!definition)throw Error('Invalid game');const found=games.releaseFor(game,read(definition.calendar),date);if(!found)throw Error('Not scheduled');const payload=read(found.file);const hash=crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');return {id:game+':'+date,game,date,edition:found.edition,payload,hash};}
module.exports={release};
