import assert from 'node:assert/strict';
import {tidalAt} from '../src/game/basin-current.js';
import {startBasinRelay,RELAY_ISLAND,relayIslandHit} from '../src/game/basin-relay.js';
import {makeState,worldOf} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,freshIceKart,iceStep} from '../src/game/ice-kart.js';

assert.equal(tidalAt(7480,13),0);
assert.equal(tidalAt(7595,-13),0);
assert.equal(tidalAt(7595,24),0);
assert.equal(tidalAt(7595,13),1);
function coast(variant,x){
 const s=makeState({route:'pass'});s.route=driftCourse(s.route,'basin');
 s.drift=freshDrift();s.drift.handling=s.drift.initialHandling='grip';
 s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],heading=worldOf(s.route,7510,x).a;
 Object.assign(c,{s:7510,x,speed:75,ice:freshIceKart(heading,75)});
 for(let i=0;i<60;i++){s.tick++;iceStep(s,c,0,1/60);}
 return {speed:c.speed,charge:c.ice.charge,offset:c.x,distance:c.s};
}
const open=coast('open',13),right=coast('tidal-reach',13),left=coast('tidal-reach',-13),control=coast('open',-13);
assert.deepEqual(left,control);
assert.ok(right.speed>open.speed+13&&right.distance>open.distance+5,JSON.stringify({right,open}));
assert.equal(right.charge,open.charge);
assert.deepEqual(coast('rift-tide',13),right);
assert.deepEqual(coast('rift-tide',-13),left);
console.log(JSON.stringify({open,right,left}));

const {from,to,centre}=RELAY_ISLAND;
for(const x of [-6,12]) assert.equal(relayIslandHit(from-5,x,to+5,x,1),null);
assert.equal(relayIslandHit(from-1,centre,from+1,centre,1).axis,0);
assert.equal(relayIslandHit(from+20,10,from+24,2,1).axis,1);
assert.equal(relayIslandHit(to+5,centre,to-5,centre,1).side,1);
function nose(variant) {
 const s=makeState({route:'pass'}); s.route=driftCourse(s.route,'basin');
 s.drift=freshDrift();s.drift.handling=s.drift.initialHandling='grip';
 s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],before=from-3,heading=worldOf(s.route,before,centre).a;
 Object.assign(c,{s:before,x:centre,speed:80,ice:freshIceKart(heading,80)});
 let contacts=0;
 for(let i=0;i<12;i++){
  s.events.length=0;s.tick++;iceStep(s,c,0,1/60);
  contacts+=s.events.filter(e=>e.t==='wall').length;
 }
 return {after:c.s,contacts,speed:c.speed};
}
const solid=nose('rift-tide'), empty=nose('tidal-reach');
assert.ok(solid.after<from&&solid.contacts>0&&solid.speed<empty.speed*.6,JSON.stringify({solid,empty}));
assert.ok(empty.after>from+4&&empty.contacts===0);
console.log('spillway physical nose, both open lanes, side and reverse contacts verified');
