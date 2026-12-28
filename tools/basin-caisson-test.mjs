import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { makeRace,step } from '../src/game/sim.js';
import { player,worldOf } from '../src/game/state.js';
import { freshDrift } from '../src/game/drift.js';
import { driftCourse,wrapAngle } from '../src/game/ice-kart.js';
import { setRoadMode } from '../src/game/road-modes.js';
import { RELAY,FLOOD_RETURN,FLOOD_SHUNT,floodReturnCleared,FLOOD_BRAKE_CAISSON as cask,riftCutCourse,floodLead,floodRunout,startBasinRelay,stepBasinRelay,relayObstacleHit,relayHUD } from '../src/game/basin-relay.js';

const middle=(cask.from+cask.to)/2;
const sh=FLOOD_SHUNT;
assert.equal(floodReturnCleared(sh.at-1,-18,55,sh.at+1,-18,55),false,'outer apron is not the centre strip');
assert.equal(floodReturnCleared(sh.at-1,-18,55,sh.at+1,-18,55,sh),true);
assert.equal(floodReturnCleared(sh.at-1,-18,59,sh.at+1,-18,59,sh),false,'outer apron requires a slower approach');
assert.equal(floodReturnCleared(sh.at-1,-11,50,sh.at+1,-11,50,sh),false,'the gap is not a third finish');
assert.equal(floodReturnCleared(sh.at+2,-18,50,sh.at,-18,50,sh),false,'reversing is not a finish');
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

assert.equal(floodReturnCleared(8239,0,60,8241,0,60),true);
assert.equal(floodReturnCleared(8270,0,75,8272,0,70),false);
assert.equal(floodReturnCleared(8270,12,55,8272,12,55),false);
assert.equal(floodReturnCleared(8272,0,60,8270,0,60),false);
assert.equal(floodReturnCleared(8260,20,60,8260,0,60),false);
function drive(lane,fast=false,earlyCross=false,skipBrake=false){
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
  const target=fast&&r.runoutMiss&&!skipBrake?60:!fast&&p.s>=(lane===0?7650:RELAY.brakeCue)?60:p.s>=6430&&p.s<6720?Math.min(raw,56):raw;
  const move=(steer<-.048?BTN.LEFT:steer>.048?BTN.RIGHT:0)|(v>target+3?BTN.DOWN:0)|(v<target?BTN.UP:0);
  const s0=p.s;
  step(state,move);
  if(r.greenTick===null&&state.lights<=0)r.greenTick=state.tick;
  stepBasinRelay(r,state.tick,p,state.drift.banked,state.events.some(e=>e.mine&&e.t==='wall'));
  if(s0<middle&&p.s>=middle)span={x:p.x,kmh:p.speed*3.6};
  if(skipBrake&&p.s>FLOOD_RETURN.to+2)break;
 }
 const value={...r.result,span,switchTick,brakeCaissonContact:r.brakeCaissonContact??false};
 console.log(JSON.stringify({lane,fast,earlyCross,...value,final:p.s}));
 if(skipBrake){
  assert.ok(r.apronTick>0&&r.result===null&&p.s>FLOOD_RETURN.to);
  assert.match(relayHUD(r,p.s,p),/RETURN MISSED/);
  return;
 }
 assert.ok(r.result&&span);
 if(earlyCross){
  assert.ok(r.brakeCaissonContact&&r.result.walls>0);
  assert.equal(r.result.runout,'SERVICE GANTRY');
  return value;
 }
 assert.ok(!r.brakeCaissonContact&&r.result.walls===0);
 assert.ok(lane===0?span.x<-2.75:span.x>2.75);
 assert.equal(r.result.runout,fast?'DRAINAGE RETURN':'SERVICE GANTRY');
 if(fast){
  assert.ok(r.result.apronTick>0&&r.result.gridTicks>r.result.apronTick);
  assert.ok(p.s>=FLOOD_RETURN.at&&p.s<=FLOOD_RETURN.to+2&&p.speed*3.6<=FLOOD_RETURN.maxKmh+1);
 }
 return value;
}
const lhs=drive(0),rhs=drive(1),miss=drive(1,true);
assert.ok(lhs.points>rhs.points&&rhs.tidalTicks>0&&lhs.tidalTicks===0);
assert.equal(miss.runoutMiss,'Too fast at gantry');

assert.ok(drive(0,false,true).brakeCaissonContact);

drive(1,true,false,true);
