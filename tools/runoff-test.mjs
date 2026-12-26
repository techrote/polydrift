import assert from 'node:assert/strict';
import {makeRace} from '../src/game/sim.js';
import {worldOf, ROUTES} from '../src/game/state.js';
import {carSurfaceY,carTerrainPose} from '../src/render/renderer.js';
import {RALLY_BODIES} from '../src/render/rally-bodies.js';
import {iceStep,runoffGrip} from '../src/game/ice-kart.js';
import {freshDrift} from '../src/game/drift.js';
import {BTN,RUMBLE} from '../src/constants.js';
let count=0,oldBuried=0,maxOld=0;
for(const key of Object.keys(ROUTES)){
 const route=makeRace({route:key,mode:'qual',seed:8}).route;
 for(let i=0;i<route.nodes.length;i+=7){
  const n=route.nodes[i],s=i*(route.seg??6)+.31;
  const centre=worldOf(route,s,0);
  assert.equal(carTerrainPose(route,s,0,.2,.5,'r34',centre,.1,.2),null);
  assert.equal(runoffGrip(route,s,0),1);
  assert.ok(Math.abs(carSurfaceY(route,s,0)-centre.y)<1e-7);
  for(const sign of [-1,1]){
   const x=sign*(n.half+RUMBLE+1.8);
   const road=worldOf(route,s,x),skin=RALLY_BODIES.r34;
   const d=carSurfaceY(route,s,x)-road.y;
   if(d>.15){oldBuried++;maxOld=Math.max(maxOld,d);}
   for(const yaw of [-.8,0,.8]){
    const p=carTerrainPose(route,s,x,yaw,.5,'r34',road,0,-Math.atan(road.slope));
    assert.ok(p&&Object.values(p).every(Number.isFinite));
    const scale=.5*(skin.drawScale??.82);
    const half=(Math.max(skin.wheelX,skin.rearWheelX??skin.wheelX)+skin.wheelWidth*.55)*scale;
    for(const sx of [-half,half])for(const z of [skin.wheelZ*scale,skin.rearWheelZ*scale]){
     const surface=carSurfaceY(route,s-sx*Math.sin(yaw)+z*Math.cos(yaw),x+sx*Math.cos(yaw)+z*Math.sin(yaw));
     assert.ok(p.y+sx*Math.sin(p.roll)*Math.cos(p.pitch)-z*Math.sin(p.pitch)>=surface-1e-6);
    }
    count++;
   }
  }
 }
}
assert.ok(oldBuried>100);
// Run the actual physics step with identical velocity on a wide, flat segment.
const started=()=>Object.assign(makeRace({route:'monza',mode:'qual',seed:8}),{drift:freshDrift(),lights:0});
const out=started(),road=started();
const a=out.cars[0],b=road.cars[0];
const i=out.route.nodes.findIndex(n=>n.wall>n.half+RUMBLE+3 && Math.abs(n.curve)<.001);
assert.ok(i>=0);
for(const c of [a,b]){c.s=i*(out.route.seg??6);c.speed=18;const {a}=worldOf(out.route,c.s,0);c.ice={vx:18*Math.sin(a)+5*Math.cos(a),vz:18*Math.cos(a)-5*Math.sin(a),heading:a,wheel:0,omega:0,brake:0,boost:0,charge:1};}
a.x=out.route.nodes[i].half+RUMBLE+1;
iceStep(out,a,BTN.UP,1/60);iceStep(road,b,BTN.UP,1/60);
assert.ok(runoffGrip(out.route,b.s,a.x)>1&&runoffGrip(out.route,b.s,a.x)<=1.1);
const lat=c=>Math.abs(c.ice.vx*Math.cos(c.ice.heading)-c.ice.vz*Math.sin(c.ice.heading));
assert.ok(lat(a)<lat(b));
assert.ok(Math.abs(a.ice.vx*Math.sin(a.ice.heading)+a.ice.vz*Math.cos(a.ice.heading)-(b.ice.vx*Math.sin(b.ice.heading)+b.ice.vz*Math.cos(b.ice.heading)))<1e-8);
console.log({groundedPoses:count,oldPlaneUnderRunoff:oldBuried,maxOld,roadLateral:lat(b),runoffLateral:lat(a)});
