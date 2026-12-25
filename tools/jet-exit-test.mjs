import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {freshDrift} from '../src/game/drift.js';
import {NITRO,rocketBasin,wrapAngle} from '../src/game/ice-kart.js';
import {JET_EXIT as C,startJetExit,stepJetExit,jetExitResult} from '../src/game/jet-exit.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
function arm(kind){
 const s=makeRace({route:C.route,mode:'qual',tier:'normal',seed:9});
 const car=player(s),run=startJetExit();s.route=rocketBasin(s.route);s.drift=freshDrift();
 s.drift.initialHandling=s.drift.handling='grip';s.lights=0;s.clock=360;car.s=C.spawn;car.lap=0;
 for(let j=0;j<1800&&!run.result;j++){
  const now=worldOf(s.route,car.s,car.x),v=car.speed;
  const aim=worldOf(s.route,car.s+Math.max(22,v*.63),0),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const steer=.75*wrapAngle(heading-(car.ice&&v>1?Math.atan2(car.ice.vx,car.ice.vz):now.a))+.25*wrapAngle(heading-(car.ice?.heading??now.a))-.1*(car.ice?.omega??0);
  const bend=Math.abs(wrapAngle(worldOf(s.route,car.s+v*1.14+25,0).a-now.a));
  const target=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.77;
  let mask=v>target+3?BTN.DOWN:v<target?BTN.UP:0;
  if(Math.abs(steer)>.048)mask|=steer>0?BTN.RIGHT:BTN.LEFT;
  if(kind==='early'&&car.s>=C.entry&&car.s<C.release||kind==='late'&&car.s>=C.release+3&&car.s<C.release+90)mask|=NITRO;
  step(s,mask);stepJetExit(run,s.tick,car,s.events.some(e=>e.mine&&e.t==='wall'));
 }
 assert.ok(run.result,kind+' reaches the finish');
 console.log(kind,JSON.stringify(run.result));
 return run;
}
const early=arm('early'), late=arm('late'), none=arm('none');
assert.equal(late.result.qualified,true);
assert.equal(late.result.walls,0);
assert.equal(early.result.qualified,false);
assert.ok(early.result.charge<.5);
assert.equal(none.result.qualified,false);
assert.equal(none.result.jetTicks,0);
assert.match(jetExitResult(none).text,/Hold jet/);
const invalid=startJetExit();
stepJetExit(invalid,1,{s:C.finish,speed:90,ice:{charge:1,boost:1}});
assert.equal(invalid.result,null,'teleport is not a valid finish');
