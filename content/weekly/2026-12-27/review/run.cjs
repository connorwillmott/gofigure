const path=require('node:path'),fs=require('node:fs'),base=path.resolve(__dirname,'../../../curated-2026-12-20-publication'),c=require(base+'/browser-common.cjs');
c.entries=()=>require('../release.json').entries.map(({game,release:r})=>({game,key:r.edition,id:r.edition,date:r.date,file:path.join(c.root,'dist',game,r.file),group:game}));
process.env.GF60_LABEL='weekly-'+(process.env.GF60_MOTION==='1'?'motion':'reduce');
require(base+'/browser.cjs');
