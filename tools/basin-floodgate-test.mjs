import assert from 'node:assert/strict';
import {makeState,worldOf} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,freshIceKart,iceStep} from '../src/game/ice-kart.js';
import {FLOOD_BAFFLES,floodLead,floodRunout,RELAY_ISLAND,relayObstacleHit,relayUsesRift,relayUsesTide,relayBrief,startBasinRelay,relayHUD,relayResult,stepBasinRelay} from '../src/game/basin-relay.js';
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
// Both natural leads hold left until the second housing really clears.
assert.ok(floodLead(6730,0)<-7 && floodLead(6730,1)<-7);
assert.ok(floodLead(6810,0)<-7 && floodLead(6810,1)<0);
assert.ok(floodLead(6990,0)<-5 && floodLead(6990,1)>5);
assert.ok(floodLead(7365,0)<-5 && floodLead(7365,1)>5);
assert.equal(floodLead(7500,0),0);
assert.equal(floodLead(7500,1),0);
function drive(variant,{from,centre}){
 const s=makeState({route:'pass'});s.route=driftCourse(s.route,'basin');s.drift=freshDrift();
 s.drift.handling=s.drift.initialHandling='grip';s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],at=from-4;
 Object.assign(c,{s:at,x:centre,speed:70,ice:freshIceKart(worldOf(s.route,at,centre).a,70)});
 let walls=0;
 for(let i=0;i<11;i++){s.events.length=0;s.tick++;iceStep(s,c,0,1/60);walls+=s.events.filter(e=>e.t==='wall').length;}
 return {walls,distance:c.s,hit:s.basinRelay.floodContact,hud:relayHUD({...s.basinRelay,splits:[1]},c.s,c)};
}
for(const b of FLOOD_BAFFLES){
 const blocked=drive('floodgate',b), other=drive('rift-tide',b);
 assert.ok(blocked.hit===FLOOD_BAFFLES.indexOf(b)+1&&blocked.hud.includes('FLOODGATE HIT')&&blocked.walls>0&&blocked.distance<b.from&&other.walls===0&&other.distance>b.from+5,{blocked,other});
}
for(const [xs,label] of [[[-12,-9],'OUTSIDE ARC'],[[11,-9],'CROSS-CUT']]){
 const r=startBasinRelay('floodgate');
 r.splits=[1];
 FLOOD_BAFFLES.forEach((b,i)=>{
  const mid=(b.from+b.to)/2;
  r.previous=mid-1;r.previousX=xs[i];
  stepBasinRelay(r,20+i,{s:mid+1,x:xs[i],speed:55},0,false);
 });
 Object.assign(r,{floodContact:1,splits:[1,30,60,90],previous:7929,previousX:0,previousSpeed:55});
 stepBasinRelay(r,100,{s:7931,x:0,speed:55},0,false);
 assert.ok(relayResult(r).text.includes(label+' (AFTER CONTACT)'));
}
console.log('Floodgate Works: two open lanes, two actual contacts, existing Rift to Tide unaffected.');

for (const lane of [0,1]){
 for(let s=RELAY_ISLAND.from-3;s<RELAY_ISLAND.to+3;s+=2){
  const x=floodRunout(s,lane),next=floodRunout(s+2,lane);
  assert.ok(lane===0?x<0:x>8);
  assert.equal(relayObstacleHit('floodgate',s,x,s+2,next,1.6),null);
 }
 assert.ok(Math.abs(floodRunout(7910,lane))<11);
}
