/* Explicit metadata restoration; no monkey-patching or absent-plan fallback. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),child=require('node:child_process');
const digest=body=>crypto.createHash('sha256').update(body).digest('hex'),validated=new Map();
function ensure(base=__dirname){
 const lock=JSON.parse(fs.readFileSync(path.join(base,'publication-lock.json'))),pin=lock.metadataArchive;
 assert.ok(pin&&pin.manifest==='metadata-archive/manifest.json','Metadata archive admission pin missing');
 assert.deepEqual(Object.keys(pin.readerSha256).sort(),['metadata-reader.cjs','metadata_archive.py']);
 for(const[name,h]of Object.entries(pin.readerSha256))assert.equal(digest(fs.readFileSync(path.join(base,name))),h,'Metadata reader changed');
 const directory=path.join(base,'metadata-archive'),raw=fs.readFileSync(path.join(directory,'manifest.json'));assert.equal(digest(raw),pin.sha256,'Metadata archive index changed');
 const index=JSON.parse(raw),chunks=[];assert.equal(index.schemaVersion,1);assert.equal(index.encoding,'base64');assert.equal(index.archiveFormat,'tar.gz');assert.ok(index.parts.length>0&&index.parts.length<=20);
 index.parts.forEach((p,i)=>{assert.equal(p.file,`part-${String(i+1).padStart(4,'0')}.b64`);const body=fs.readFileSync(path.join(directory,p.file));assert.equal(body.length,p.bytes);assert.equal(digest(body),p.sha256,'Metadata archive part changed');assert.equal(body.at(-1),10);chunks.push(body.subarray(0,-1).toString('ascii'));});
 const archive=Buffer.from(chunks.join(''),'base64');assert.equal(archive.length,index.archiveBytes);assert.equal(digest(archive),index.archiveSha256,'Metadata archive changed');
 const names=index.members.map(m=>m.file).sort();assert.deepEqual(names,['release.json','revisions/before-team-spacing-release.json']);
 let missing=false;for(const member of index.members){const file=path.join(base,member.file);if(!fs.existsSync(file)){missing=true;continue;}assert.ok(!fs.lstatSync(file).isSymbolicLink());assert.equal(digest(fs.readFileSync(file)),member.sha256,'Existing metadata differs; refusing replacement');}
 const key=path.resolve(base),signature=pin.sha256+':'+index.archiveSha256;
 if(missing||validated.get(key)!==signature){child.execFileSync('python3',[path.join(__dirname,'metadata_archive.py'),'--base',key],{stdio:'pipe'});validated.set(key,signature);}
 return true;
}
module.exports={ensure};
