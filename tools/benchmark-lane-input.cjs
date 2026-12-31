// Run from this checkout with node tools/benchmark-lane-input.cjs /path/to/base.
// No network calls. Use the real mounted controls and a private PGlite database.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {setTimeout:delay} = require('node:timers/promises');
const {fixture} = require('./avatar-store-fixture.cjs');
if (!process.argv[2]) throw Error('Pass the baseline checkout path');
const builds = [path.resolve(process.argv[2]), process.cwd()];
const seed = 1373;

function record(root, seconds, tap = false) {
  // Synthetic 60 Hz frames. Keep the actual simulation, event handling and
  // claim callback. Omit drawing because only claim processing is timed.
  let frame, now = 0, log;
  const element = () => Object.assign(new EventTarget(), {
    classList:{toggle(){}}, setAttribute(){}, getAttribute(){return '';},
    focus(){}, scrollIntoView(){}, getContext(){return {scale(){}};}
  });
  const host = element(), canvas = element(), claim = element();
  host.querySelector = sel => sel === 'canvas' ? canvas : sel === '.claim' ? claim : element();
  const context = {
    document:element(),window:{},devicePixelRatio:1,AbortController,
    matchMedia:()=>({matches:true}),performance:{now:()=>now},
    requestAnimationFrame(fn){return frame=fn;},
    cancelAnimationFrame(fn){if (frame===fn) frame=null;}
  };
  vm.runInNewContext(fs.readFileSync(path.join(root,'dist/store-games.js'),'utf8'),context);
  const arcade = context.window.GoFigureArcade;
  const make = arcade.games[0].make;
  arcade.games[0].make = options => {
    const game = make(options);
    game.draw = ()=>{};
    return game;
  };
  arcade.mount({firstElementChild:host},0,{seed,complete:run=>{log=run;}});
  const keyEvent = (type,key) => canvas.dispatchEvent(Object.assign(new Event(type),{key}));
  let key;
  for (let i=0; i<seconds*60; i++) {
    if (i%60===0) {
      if (key && !tap) keyEvent('keyup',key);
      key = i%120===0 ? 'ArrowRight' : 'ArrowLeft';
      keyEvent('keydown',key);
      if (tap) keyEvent('keyup',key);
    }
    now = (i+1)*1000/60;
    const fn = frame;
    frame = null;
    if (fn) fn(now);
  }
  claim.dispatchEvent(new Event('click'));
  const parts = JSON.parse(JSON.stringify([...arcade.chunks(log)]));
  let session = {game:'plus-ones',seed};
  const server = require(path.join(root,'dist/store-games'));
  for (const part of parts) {
    assert.ok(part.ticks<=36000 && part.moves.length<=1200);
    session = {...session,...JSON.parse(JSON.stringify(server.replay(session,part)))};
  }
  return {session,parts,inputs:log.inputs.length,play:require(path.join(root,'lib/social/mini-games')).play};
}

async function measure() {
  let runs;
  for (const [seconds,tap] of [[60,false],[120,false],[300,true],[300,false]]) {
    runs = builds.map(root=>record(root,seconds,tap));
    assert.deepEqual(runs[0].session,runs[1].session);
    if (tap) assert.deepEqual(runs[0].parts,runs[1].parts);
    else assert.equal(runs[1].parts.length,1);
    console.log({seconds,tap,inputs:runs.map(r=>r.inputs),claims:runs.map(r=>r.parts.length),xp:runs[0].session.xp,runs:runs[0].session.state.runs});
  }
  const f = await fixture();
  try {
    await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');
    const actor = await f.player('10000000-0000-4000-8000-000000000010',100);
    const api = {avatarMiniGame:(user,action,id,data)=>f.rpc('gf_avatar_mini_game',
      {p_actor:user,p_action:action,p_id:id,p_data:data})};

    // A compact first checkpoint still has to wait for the simulated time.
    const {id} = await runs[1].play(api,actor,'avatar-game-start',{game:'plus-ones'});
    await assert.rejects(runs[1].play(api,actor,'avatar-game-claim',{id,...runs[1].parts[0]}),/store_spot_early/);

    async function claim(run,lag,loseFinal) {
      const {id} = await run.play(api,actor,'avatar-game-start',{game:'plus-ones'});
      // Recreate the already elapsed game in the disposable test database.
      await f.db.query(`update gf_private.avatar_wallets set mini_session=mini_session||
        jsonb_build_object('started',clock_timestamp()-interval '5 minutes','seed',$2::integer)
        where user_id=$1`,[actor,seed]);
      const balance = (await f.rpc('gf_avatar_store_state',{p_actor:actor})).wallet.available;
      let bytes=0, posts=0, result;
      const start = performance.now();
      for (const part of run.parts) {
        const body = {id,...part};
        const post = async()=>{
          const size = Buffer.byteLength(JSON.stringify(body));
          assert.ok(size<=16384);
          bytes+=size;
          posts++;
          if (lag) await delay(lag);
          return run.play(api,actor,'avatar-game-claim',body);
        };
        result = await post();
        if (loseFinal && part.final) {
          // Simulate loss after settlement by resending the same claim.
          const retry = await post();
          assert.equal(retry.replayed,true);
          assert.deepEqual(retry.receipt,result.receipt);
          assert.equal(retry.wallet.available,result.wallet.available);
        }
      }
      const ms = +(performance.now()-start).toFixed(2);
      const {xp,best,score,state} = run.session;
      assert.deepEqual(result.receipt,{id,game:'plus-ones',xp,best,score});
      assert.equal(result.verifiedRuns,state.runs);
      assert.equal(result.wallet.available,balance+xp);
      assert.equal(result.wallet.earned,100);
      return {ms,posts,bytes};
    }
    // Old clients can still claim after a server upgrade, and vice versa.
    await claim({...runs[0],play:runs[1].play},0,false);
    await claim({...runs[1],play:runs[0].play},0,false);
    for (const [lag,loseFinal,count] of [[0,false,5],[50,false,3],[100,true,1]]) {
      const times = [[],[]];
      for (let i=0;i<count+(lag===0?1:0);i++) {
        for (const j of i%2 ? [1,0] : [0,1]) {
          const result = await claim(runs[j],lag,loseFinal);
          if (lag || i) times[j].push(result);
        }
      }
      console.log({lag,loseFinal,medians:times.map(rows=>rows.sort((a,b)=>a.ms-b.ms)[count>>1])});
    }
  } finally {await f.db.close();}
}
measure().catch(error=>{console.error(error);process.exitCode=1;});
