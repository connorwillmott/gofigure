const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../dist/analytics.js'),'utf8');
function scenario({navigator={}, social={}, optedOut=false, configured=true}={}){
 const events=[];
 let configuration;
 const window={GO_FIGURE_ANALYTICS_CONFIG: configured?{projectKey:'test-not-a-real-key'}:{},
  GoFigureSocial:social,posthog:{__SV:1,init(key,config){configuration=config;},capture(name,props){events.push({name,props});},has_opted_out_capturing(){return optedOut;}}};
 vm.runInNewContext(source,{window,document:{},navigator,URL});
 return {window,events,configuration,track:window.GoFigureAnalytics.track};
}
test('known signed-in players, guests, and uncertain identity remain distinct',()=>{
 const social={user:{id:'not-an-analytics-property',email:'private@example.invalid'}};
 const {track,events}=scenario({social});
 track('game_started',{game_id:'world',signed_in:false});social.user=null;
 track('game_completed');social.identityUncertain=true;track('game_started');
 assert.deepEqual(events.map(e=>e.props.signed_in),[true,false,null]);
 assert.deepEqual(Object.keys(events[0].props).sort(),['game_id','signed_in']);
});
test('analytics respects privacy signals, SDK opt-out, review mode, and unconfigured use',()=>{
 for(const context of [{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}},{optedOut:true},{configured:false}]){
  const {track,events,configuration}=scenario(context);
  track('game_started');assert.equal(events.length,0);assert.equal(configuration,undefined);
 }
 const {track,events,window}=scenario();window.GoFigureUrlContext={reviewMode:true};
 track('game_started');assert.equal(events.length,0);
});
test('keeps gameplay running with SDK unavailable and strips URL query and fragment',()=>{
 const {configuration,window,track}=scenario();
 const event={properties:{$current_url:'https://playgofigure.com/auth/confirm/?code=private#token', $referrer:'https://other.test/search?q=private',$set_once:{$initial_current_url:'https://playgofigure.com/puzzles/#hidden'}}};
 assert.equal(configuration.before_send(event),event);
 assert.equal(event.properties.$current_url,'https://playgofigure.com/auth/confirm/');
 assert.equal(event.properties.$referrer,'https://other.test/search');
 assert.equal(event.properties.$set_once.$initial_current_url,'https://playgofigure.com/puzzles/');
 window.posthog.capture=()=>{throw Error('offline');};assert.doesNotThrow(()=>track('game_started'));
 assert.equal(configuration.autocapture,false);assert.equal(configuration.disable_session_recording,true);
});
