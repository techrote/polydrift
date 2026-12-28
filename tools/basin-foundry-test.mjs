import assert from 'node:assert/strict';
import {makeState,worldOf} from '../src/game/state.js';
import {foundryCollectorAt,foundryVentAt,foundryVentPulse} from '../src/game/basin-current.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,freshIceKart,iceStep,NITRO} from '../src/game/ice-kart.js';
import {FOUNDRY_BED, relayObstacleHit, foundryLead,startBasinRelay,stepBasinRelay,relayUsesRift,relayUsesTide,relayBrief} from '../src/game/basin-relay.js';
const {from,to,centre,half}=FOUNDRY_BED;
assert.equal(relayObstacleHit('foundry',from-2,-10,to+4,-10,1),null);
assert.equal(relayObstacleHit('foundry',from-2,12,to+4,12,1),null);
const nose=relayObstacleHit('foundry',from-3,0,from+10,0,1);
assert.ok(nose?.ns<0&&nose?.nx<0,'left slope deflects left');
const right=relayObstacleHit('foundry',from-3,4,from+10,4,1);
assert.ok(right?.ns<0&&right?.nx>0,'right slope deflects right');
assert.equal(relayObstacleHit('rift-tide',from-2,0,from+2,0,1),null);
assert.equal(relayObstacleHit('foundry',from+50,13,from+50,6,1)?.axis,1);
assert.ok(foundryLead(from,-1)<centre-half-2&&foundryLead(from,1)>centre+half+2);
assert.equal(foundryLead(6810,-1),0);assert.equal(foundryLead(6810,1),0);
assert.ok(relayUsesRift('foundry')&&relayUsesTide('foundry'));
assert.match(relayBrief('foundry','off'),/casting bed/);
for(const [x,expected] of [[-11,'CASTING BED LEFT'],[12,'CASTING BED RIGHT']]){
 const run=startBasinRelay('foundry');run.previous=(from+to)/2-1;run.previousX=x;run.splits=[30];
 stepBasinRelay(run,31,{s:run.previous+2,x,speed:55},0,false);
 assert.equal(run.foundrySide,expected);
}
function contact(variant){
 const s=makeState({route:'pass'});s.route=driftCourse(s.route,'basin');s.drift=freshDrift();
 s.drift.handling=s.drift.initialHandling='grip';s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],at=from-3,heading=worldOf(s.route,at,0).a;
 Object.assign(c,{s:at,x:0,speed:75,ice:freshIceKart(heading,75)});
 let walls=0;
 for(let i=0;i<12;i++){s.events.length=0;s.tick++;iceStep(s,c,0,1/60);walls+=s.events.filter(e=>e.t==='wall').length;}
 return {walls,s:c.s};
}
const old=contact('rift-tide'),foundry=contact('foundry');
assert.ok(old.walls===0&&old.s>from+2&&foundry.walls>0&&foundry.s<from+15,{old,foundry});
console.log(JSON.stringify({old,foundry}));

assert.equal(foundryCollectorAt(6640,-10),1);
assert.equal(foundryCollectorAt(6640,11),0);
assert.equal(foundryCollectorAt(6700,-10),0);
function collector(variant,x,sign=1,front=0,mask=0){
 const s=makeState({route:'pass'});s.route=driftCourse(s.route,'basin');s.drift=freshDrift();
 s.drift.handling=s.drift.initialHandling='grip';s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],at=6630,angle=worldOf(s.route,at,x).a;
 Object.assign(c,{s:at,x,speed:50,ice:freshIceKart(angle,50*sign)});
 c.ice.charge=.18;s.basinRelay.collectorFront=front;
 for(let i=0;i<15;i++){s.tick++;iceStep(s,c,mask,1/60);}
 return {s:c.s,charge:c.ice.charge,extra:s.basinRelay.collectorCharge??0};
}
const plus=collector('foundry',-10);
assert.ok(plus.extra>.05,plus);
assert.equal(collector('foundry',12).extra,0);
assert.equal(collector('floodgate',-10).extra,0);
assert.equal(collector('foundry',-10,-1).extra,0);
assert.equal(collector('foundry',-10,1,6672).extra,0);
assert.equal(collector('foundry',-10,1,0,NITRO).extra,0);
console.log('Foundry collector one-way / non-jet / scoped charge',plus);

assert.equal(foundryVentAt(7540,-9,.4),0);
assert.equal(foundryVentAt(7485,13,.4),0);
assert.equal(foundryVentAt(7606,13,.4),0);
assert.ok(foundryVentPulse(.385)>.9&&foundryVentPulse(1.154)<.35);
function exhaust(variant,x){
 const s=makeState({route:'pass'});s.route=driftCourse(s.route,'basin');s.drift=freshDrift();
 s.drift.handling=s.drift.initialHandling='grip';s.basinRelay=startBasinRelay(variant);s.lights=0;
 const c=s.cars[0],at=7506,angle=worldOf(s.route,at,x).a;
 Object.assign(c,{s:at,x,speed:55,ice:freshIceKart(angle,55)});
 for(let i=0;i<45;i++){s.tick++;iceStep(s,c,0,1/60);}
 return [c.s,c.x,c.speed];
}
const lee=exhaust('foundry',-11),leeControl=exhaust('rift-tide',-11);
assert.deepEqual(lee,leeControl);
const gust=exhaust('foundry',13),gustControl=exhaust('rift-tide',13);
assert.ok(gust[1]-gustControl[1]>1,{gust,gustControl});
console.log({gust,gustControl,lee});
