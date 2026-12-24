const arcade=require('../../dist/store-games');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function invalid(){throw Object.assign(Error('Could not verify this game.'),{status:400,code:'game_invalid'})}
async function play(api,actor,action,data){
 const call=(op,id,payload={})=>api.avatarMiniGame(actor,op,id,payload);
 if(action==='avatar-game-start'){
  if(Object.keys(data).length!==1||!arcade.games.some(a=>a.id===data.game))invalid();
  return call('start',null,{game:data.game});
 }
 const {id,from,ticks,moves,final}=data;
 if(Object.keys(data).length!==5||typeof id!=='string'||!uuid.test(id)||
    !Number.isSafeInteger(from)||from<0||!Number.isSafeInteger(ticks)||ticks<1||ticks>arcade.maxTicks||
    !Number.isSafeInteger(from+ticks)||!Array.isArray(moves)||moves.length>arcade.maxInputs||typeof final!=='boolean')invalid();
 let prev=-1;
 for(const move of moves){
  const step=Math.floor(move/512);
  if(!Number.isSafeInteger(move)||step<=prev||step>=ticks||move%512>360)invalid();
  prev=step;
 }
 const session=await call('read',id);
 if(session.receipt)return session;
 // A lost response can cause a client to repeat an already committed chunk.
 if(!final&&session.tick===from+ticks)return {tick:session.tick};
 if(session.tick!==from||(!from&&moves[0]!==undefined&&moves[0]>=512))invalid();
 if(!from&&!moves.length)invalid();
 const result=arcade.replay(session,data);
 if(final&&!result.xp)invalid();
 const saved=await call('save',id,{from,tick:from+ticks,final,...result});
 // The server-simulated run count belongs to the first verified claim, not retries.
 return saved.receipt&&saved.replayed===false?{...saved,verifiedRuns:result.state.runs}:saved;
}
module.exports={play};
