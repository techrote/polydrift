import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { makeRace,step } from '../src/game/sim.js';
import { player,worldOf } from '../src/game/state.js';
import { freshDrift } from '../src/game/drift.js';
import { driftCourse,wrapAngle } from '../src/game/ice-kart.js';
import { setRoadMode } from '../src/game/road-modes.js';
import { RELAY,FLOOD_BRAKE_CAISSON as cask,riftCutCourse,floodLead,floodRunout,startBasinRelay,stepBasinRelay,relayObstacleHit,relayHUD } from '../src/game/basin-relay.js';

const middle=(cask.from+cask.to)/2;
assert.equal(relayObstacleHit('rift-tide',cask.from-3,0,cask.from+4,0,1.6),null);
assert.equal(relayObstacleHit('floodgate',cask.from-3,0,cask.from+4,0,1.6)?.brakeCaisson,true);
assert.equal(relayObstacleHit('floodgate',middle,-5,middle+2,5,1.6)?.brakeCaisson,true);
for(const lane of [0,1]){
 for(let s=cask.from-4;s<cask.to+4;s+=2){
  assert.equal(relayObstacleHit('floodgate',s,floodRunout(s,lane),s+2,floodRunout(s+2,lane),1.6),null);
 }
}
assert.equal(relayObstacleHit('floodgate',cask.to+4,-5,cask.to+9,5,1.6),null);
assert.match(relayHUD({...startBasinRelay('floodgate'),splits:[0,1,2,3]},middle,{speed:82}),/BRAKE IN LANE/);

function drive(lane,fast=false,earlyCross=false){
 const state=makeRace({route:RELAY.route,mode:'qual',seed:9});
 state.drift=freshDrift();
 state.drift.handling=state.drift.initialHandling='ice';
 state.route=riftCutCourse(driftCourse(state.route,'basin'));
 state.basinRelay=startBasinRelay('floodgate');
 state.laps=1;state.clock=360;state.lights=60;
 const p=player(state),r=state.basinRelay;
 Object.assign(p,{s:RELAY.spawn,x:0,lap:0});
 let span=null,switchTick=null;
 for(let i=0;i<5000&&!r.result;i++){
  if(lane===1&&switchTick===null&&p.s>=6810){
   setRoadMode(state,'grip');switchTick=state.tick;
  }
  const v=p.speed,now=worldOf(state.route,p.s,p.x),look=p.s+Math.max(22,v*.63);
  const crossover=earlyCross&&!r.brakeCaissonContact&&p.s>=7660&&p.s<7830;
  const bias=crossover?0:p.s<7370?floodLead(look,lane):p.s<7930?floodRunout(Math.min(7905,look),lane):0;
  const aim=worldOf(state.route,look,bias), heading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const steer=.75*wrapAngle(heading-(p.ice&&v>1?Math.atan2(p.ice.vx,p.ice.vz):now.a))+
        .25*wrapAngle(heading-(p.ice?.heading??now.a))-.1*(p.ice?.omega??0);
  const bend=Math.abs(wrapAngle(worldOf(state.route,p.s+v*1.14+25,0).a-now.a));
  const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
  const target=!fast&&p.s>=(lane===0?7650:RELAY.brakeCue)?60:p.s>=6430&&p.s<6720?Math.min(raw,56):raw;
  const move=(steer<-.048?BTN.LEFT:steer>.048?BTN.RIGHT:0)|(v>target+3?BTN.DOWN:0)|(v<target?BTN.UP:0);
  const s0=p.s;
  step(state,move);
  if(r.greenTick===null&&state.lights<=0)r.greenTick=state.tick;
  stepBasinRelay(r,state.tick,p,state.drift.banked,state.events.some(e=>e.mine&&e.t==='wall'));
  if(s0<middle&&p.s>=middle)span={x:p.x,kmh:p.speed*3.6};
 }
 const value={...r.result,span,switchTick,brakeCaissonContact:r.brakeCaissonContact??false};
 console.log(JSON.stringify({lane,fast,earlyCross,...value,final:p.s}));
 assert.ok(r.result&&span);
 if(earlyCross){
  assert.ok(r.brakeCaissonContact&&r.result.walls>0);
  assert.equal(r.result.runout,'SERVICE GANTRY');
  return value;
 }
 assert.ok(!r.brakeCaissonContact&&r.result.walls===0);
 assert.ok(lane===0?span.x<-2.75:span.x>2.75);
 assert.equal(r.result.runout,fast?'ESCAPE APRON':'SERVICE GANTRY');
 return value;
}
const lhs=drive(0),rhs=drive(1),miss=drive(1,true);
assert.ok(lhs.points>rhs.points&&rhs.tidalTicks>0&&lhs.tidalTicks===0);
assert.equal(miss.runoutMiss,'Too fast at gantry');

assert.ok(drive(0,false,true).brakeCaissonContact);
