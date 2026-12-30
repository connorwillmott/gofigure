const path=require('node:path'),base=path.resolve(__dirname,'../../../curated-2026-12-20-publication'),c=require(base+'/browser-common.cjs');
c.entries=()=>require('../release.json').entries.map(({game,id,release:r,file})=>({game,key:id,id,date:r.date,file:path.join(c.root,file),group:game}));
require(base+'/browser.cjs');
