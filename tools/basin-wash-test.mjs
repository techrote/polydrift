import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { makeRace } from '../src/game/sim.js';
import { player,worldOf } from '../src/game/state.js';
import { freshDrift } from '../src/game/drift.js';
import { driftCourse,freshIceKart,iceStep } from '../src/game/ice-kart.js';
import { FLOOD_WASH as wash,floodWashAt } from '../src/game/basin-current.js';
import { RELAY,riftCutCourse,startBasinRelay } from '../src/game/basin-relay.js';

for(const [s,x] of [[wash.from,8],[wash.to,8],[7750,wash.left],[7750,wash.right],[7750,-8]])assert.equal(floodWashAt(s,x),0);
assert.equal(floodWashAt(7750,8),1);
assert.ok(floodWashAt(wash.from+2,8)<floodWashAt(wash.from+6,8));
assert.ok(floodWashAt(wash.to-2,8)<floodWashAt(wash.to-6,8));
function measure(variant,x,mask,{ticks=22,sideways=0}={}){
 const st=makeRace({route:RELAY.route,mode:'qual',seed:9});
 st.drift=freshDrift();
 st.drift.handling=st.drift.initialHandling='ice';
 st.route=riftCutCourse(driftCourse(st.route,'basin'));
 st.basinRelay=startBasinRelay(variant);
 const car=player(st), s=7750;
 const a=worldOf(st.route,s,x).a;
 Object.assign(car,{s,x,speed:90,ice:freshIceKart(a,90)});
 car.ice.vx+=Math.cos(a)*sideways;
 car.ice.vz-=Math.sin(a)*sideways;
 for(let tick=0;tick<ticks;tick++){
  st.tick++;
  iceStep(st,car,mask,1/60);
 }
 assert.ok(!st.events.some(e=>e.t==='wall'),variant+' unexpectedly contacted solid geometry');
 return {speed:car.speed*3.6,distance:car.s-s,x:car.x,lateral:car.ice.vx*Math.cos(car.ice.heading)-car.ice.vz*Math.sin(car.ice.heading)};
}
const wet=measure('floodgate',8,BTN.DOWN),control=measure('rift-tide',8,BTN.DOWN);
const dry=measure('floodgate',-8,BTN.DOWN),dryControl=measure('rift-tide',-8,BTN.DOWN);
assert.ok(wet.speed>control.speed+10);
assert.ok(wet.distance>control.distance+0.5);
assert.deepEqual(dry,dryControl);
const wetSlip=measure('floodgate',8,0,{ticks:1,sideways:9});
const drySlip=measure('rift-tide',8,0,{ticks:1,sideways:9});
assert.ok(wetSlip.lateral>drySlip.lateral+.02);
console.log(JSON.stringify({brakeDurationSeconds:22/60,wet,control,dry,wetSlip:wetSlip.lateral,drySlip:drySlip.lateral}));

