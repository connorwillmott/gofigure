const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..');
// Native tools can stall on macOS Documents access. Build in temporary storage.
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gofigure-social-'));
try{
 fs.cpSync(path.join(root,'src'),path.join(temp,'src'),{recursive:true});
 fs.cpSync(path.join(root,'node_modules'),path.join(temp,'node_modules'),{recursive:true});
 process.chdir(temp);
 require(path.join(temp,'node_modules/esbuild')).buildSync({entryPoints:['src/social/client.js'],bundle:true,platform:'browser',format:'iife',target:['safari15'],outfile:'social.js',minify:true,legalComments:'eof'});
 fs.copyFileSync(path.join(temp,'social.js'),path.join(root,'dist/social.js'));
}finally{process.chdir(root);fs.rmSync(temp,{recursive:true,force:true});}
