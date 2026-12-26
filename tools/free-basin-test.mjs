import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { freshDrift } from '../src/game/drift.js';
import { rocketBasin, wrapAngle } from '../src/game/ice-kart.js';
import { makeRace, step } from '../src/game/sim.js';
import { player, worldOf } from '../src/game/state.js';

function session(freeBasin,clock){
 const state=makeRace({mode:'qual',route:'pass',seed:9});
 state.route=rocketBasin(state.route);
 Object.assign(state,{drift:freshDrift(),freeBasin,clock,laps:1,lights:0});
 Object.assign(player(state),{s:0,x:0,speed:0});
 return state;
}
function drive(s,c){
 const now=worldOf(s.route,c.s,c.x),v=c.speed, future=worldOf(s.route,c.s+Math.max(24,v*.61),0);
 const wish=Math.atan2(future.x-now.x,future.z-now.z);
 const yaw=wrapAngle(wish-(c.ice?.heading??now.a));
 const vector=wrapAngle(wish-(c.ice?Math.atan2(c.ice.vx,c.ice.vz):now.a));
 const steer=vector*.75+yaw*.25-(c.ice?.omega??0)*.10;
 const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.2+25,0).a-now.a));
 const target=bend<.27?118:bend<.55?99:bend<.8?85:64;
 return (v>target+3?BTN.DOWN:v<target?BTN.UP:0)|(Math.abs(steer)>.048?(steer>0?BTN.RIGHT:BTN.LEFT):0);
}
const timed=session(false,1/60), free=session(true,1/60);
step(timed,BTN.UP);step(free,BTN.UP);
assert.equal(timed.reason,'time');assert.equal(timed.over,true);assert.equal(free.over,false);
const ordinary=session(false,360), practice=session(true,360);
let firstFinish=null,walls=0;
for(let i=0;i<22000;i++){
 const car=player(practice), out=drive(practice,car);
 step(practice,out);step(ordinary,out);
 if(ordinary.finished&&firstFinish===null)firstFinish=ordinary.tick;
 if(firstFinish===null){
   const stock=player(ordinary);
   assert.deepEqual([car.s,car.x,car.speed,car.ice],[stock.s,stock.x,stock.speed,stock.ice]);
 }
 walls+=practice.events.filter(e=>e.t==='wall').length;
 assert.equal(practice.finished,false);assert.equal(practice.over,false);assert.equal(practice.events.some(e=>['finish','time','lap'].includes(e.t)),false);
}
assert.ok(firstFinish>0&&firstFinish<practice.tick);
const distance=player(practice).s;
assert.ok(distance>practice.route.metres);
assert.equal(practice.clock,360);assert.equal(practice.elapsed,22000);
console.log(JSON.stringify({firstFinish,practiceTicks:practice.tick,lapsDistance:distance/practice.route.metres,walls}));
