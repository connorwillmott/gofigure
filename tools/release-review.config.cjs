// Verify the combined staged release in installed Chrome against a local server.
const path=require('node:path');
const base=require('../playwright.config');
module.exports={...base,testDir:path.resolve(__dirname,'../tests/browser'),workers:2,webServer:undefined,use:{...base.use,baseURL:process.env.RELEASE_REVIEW_URL||'http://127.0.0.1:4258',channel:'chrome'},outputDir:process.env.RELEASE_REVIEW_OUTPUT||'/tmp/gofigure-combined-browser-results'};
