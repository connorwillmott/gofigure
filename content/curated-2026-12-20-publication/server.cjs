/* Static real dist catalogs/pages. No catalog injection, analytics or accounts. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../../dist'),port=Number(process.env.PORT||4322);
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{const reply=(status,body,type='text/plain')=>{res.writeHead(status,{'content-type':type,'cache-control':'no-store'});res.end(req.method==='HEAD'?undefined:body);};try{
 if(!['GET','HEAD'].includes(req.method))return reply(405,'Read-only offline public browser server');
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/analytics.js')return reply(200,'window.GoFigureAnalytics={track(){},getFeatureFlag(){return null}};','text/javascript');
 if(u.pathname==='/social-config.js')return reply(200,'window.GoFigureSocialConfig={enabled:false,googleEnabled:false};','text/javascript');
 if(u.pathname.startsWith('/api/'))return reply(404,JSON.stringify({error:'Hosted/account APIs disabled for offline public browser verification'}),'application/json');
 let file=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!file.startsWith(root+path.sep)&&file!==root)return reply(404,'Not found');if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');if(!fs.existsSync(file)||!fs.statSync(file).isFile())return reply(404,'Not found');return reply(200,fs.readFileSync(file),types[path.extname(file)]||'application/octet-stream');
 }catch(e){reply(500,String(e.message));}});
if(require.main===module)server.listen(port,'127.0.0.1',()=>console.log('Offline actual public catalogs: http://127.0.0.1:'+port));
module.exports={server};
