const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const games=require('../../dist/games');
const root=path.resolve(__dirname,'../../dist');
function read(file){const location=path.resolve(root,'.'+file);if(!location.startsWith(root+path.sep))throw Error('Invalid content path');return JSON.parse(fs.readFileSync(location,'utf8'));}
// Sports loaders attach a picker to the payload. Match the browser submission
// fingerprint, which excludes that client-side list but retains all game facts.
function fingerprint(payload,game){const copy={...payload};if(['nfl','mlb'].includes(game))delete copy.guessNames;return crypto.createHash('sha256').update(JSON.stringify(copy)).digest('hex');}
function release(game,date){const definition=games.definitions.find(g=>g.id===game);if(!definition)throw Error('Invalid game');const found=games.releaseFor(game,read(definition.calendar),date);if(!found)throw Error('Not scheduled');const payload=read(found.file);const hash=fingerprint(payload,game);return {id:game+':'+date,game,date,edition:found.edition,payload,hash};}
module.exports={release,fingerprint};
