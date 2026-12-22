const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
 testDir:'./tests/browser',testMatch:/avatar-store(?:-notice|-achievements)?\.spec\.js/,workers:1,retries:0,timeout:45000,
 outputDir:'outputs/avatar-store-tests',reporter:'list',
 use:{baseURL:'http://127.0.0.1:8771',channel:process.env.AVATAR_STORE_BROWSER==='chrome'?'chrome':undefined,headless:true,reducedMotion:'reduce',trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:{command:'node tools/friends-server.js --demo --avatar-store --port=8771',url:'http://127.0.0.1:8771/profile/store/',reuseExistingServer:false,timeout:20000}
});
