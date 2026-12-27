import assert from 'node:assert/strict';
import {makeState,worldOf} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,freshIceKart,iceStep} from '../src/game/ice-kart.js';
import {FLOOD_BAFFLES,floodLead,relayObstacleHit,relayUsesRift,relayUsesTide,relayBrief,startBasinRelay} from '../src/game/basin-relay.js';
assert.ok(relayUsesRift('floodgate')&&relayUsesTide('floodgate'));
assert.match(relayBrief('floodgate','off'),/cross from right to left/);
for(const [i,b] of FLOOD_BAFFLES.entries()){
 const mid=(b.from+b.to)/2;
 const targetOutside=floodLead(mid,0), targetCross=floodLead(mid,1);
 assert.ok(targetOutside<b.centre-b.half-2,'outside line remains left of both housings');
 assert.ok(i===0?targetCross>b.centre+b.half+2:targetCross<b.centre-b.half-2,'inner line crosses sides');
 assert.equal(relayObstacleHit('floodgate',b.from-2,targetOutside,b.to+2,targetOutside,1),null);
 assert.equal(relayObstacleHit('floodgate',b.from-2,targetCross,b.to+2,targetCross,1),null);
 assert.equal(relayObstacleHit('floodgate',b.from-2,b.centre,b.from+2,b.centre,1)?.axis,0);
 assert.equal(relayObstacleHit('rift-tide',b.from-2,b.centre,b.from+2,b.centre,1),null);
}
function drive(variant,{from,centre}){
 const s=makeState({route:'pass'});s.route=driftCourse(s.route,'basin');s.drift=freshDrift();
 s.drift.handling=s.drift.initialHandling='grip';s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],at=from-4;
 Object.assign(c,{s:at,x:centre,speed:70,ice:freshIceKart(worldOf(s.route,at,centre).a,70)});
 let walls=0;
 for(let i=0;i<11;i++){s.events.length=0;s.tick++;iceStep(s,c,0,1/60);walls+=s.events.filter(e=>e.t==='wall').length;}
 return {walls,distance:c.s};
}
for(const b of FLOOD_BAFFLES){
 const blocked=drive('floodgate',b), other=drive('rift-tide',b);
 assert.ok(blocked.walls>0&&blocked.distance<b.from&&other.walls===0&&other.distance>b.from+5,{blocked,other});
}
console.log('Floodgate Works: two open lanes, two actual contacts, existing Rift to Tide unaffected.');
