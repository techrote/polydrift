
import assert from 'node:assert/strict';
import {RALLY_BODIES,HERITAGE_DIMENSIONS,bodyChoice} from '../src/render/rally-bodies.js';
import {garageFaces} from '../src/rally-garage.js';
import {makeRace,step} from '../src/game/sim.js';
import {player} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {BTN} from '../src/constants.js';
const ids=Object.keys(RALLY_BODIES);
assert.equal(ids.length,22);
assert.equal(ids.filter(x=>RALLY_BODIES[x].group==='Group B').length,12);
assert.equal(ids.filter(x=>RALLY_BODIES[x].group==='Pikes Peak').length,4);
assert.deepEqual(ids.filter(x=>RALLY_BODIES[x].group==='JDM Icons'&&RALLY_BODIES[x].style==='chibi'),['mr2-aw11','ae86','r34']);
assert.equal(bodyChoice('__proto__'),'original');
const meshes=new Set(),sideProfiles=new Set();
for(const id of ids){
 const faces=garageFaces(id),m=RALLY_BODIES[id];
 if(m.meterShell){
   const previous={'r34-heritage':564,'mr2-aw11-heritage':554,'ae86-heritage':560}[id];
   const triangles=faces.reduce((total,f)=>total+f.p.length/3-2,0);
   assert.ok(triangles>2500&&triangles<=(id==='ae86-heritage'?5500:8*previous),id+' triangle budget '+triangles);
 }else assert.ok(faces.length>200&&faces.length<=420,id+' face budget '+faces.length);
 for(const {p} of faces){assert.ok(p.length>=9&&p.length<=24&&p.every(Number.isFinite));}
 const shell=RALLY_BODIES[id];
 if(shell.style==='heritage'){
  const [len,width,,wheelbase,,r,t]=m.meterShell?m.dimensions:HERITAGE_DIMENSIONS[id.replace(/-heritage$/,'')];
  assert.ok(Math.abs(wheelbase-(shell.wheelZ-shell.rearWheelZ))<1e-9);
  if(!m.meterShell){assert.equal(shell.wheelRadius,r);assert.equal(shell.wheelX,t/2);}
  else assert.equal(m.drawScale,1);
  const pts=garageFaces(id,0).flatMap(f=>f.p);
  const xs=pts.filter((_,i)=>i%3===0),zs=pts.filter((_,i)=>i%3===2);
  assert.ok(Math.abs((Math.max(...zs)-Math.min(...zs))/(m.drawScale??.82)-len)<.12,id+' length');
  assert.ok(Math.abs((Math.max(...xs)-Math.min(...xs))/(m.drawScale??.82)-width)<.28,id+' width incl aero');
 }else assert.ok(shell.wheelRadius>=.44 && shell.wheelRadius<=.51);
 const silhouette=shell.shell.flatMap(([,p])=>p.filter((_,i)=>i%3===1));
 assert.ok(Math.max(...silhouette)>=1.24);
 sideProfiles.add(silhouette.map(y=>y.toFixed(2)).join(','));
 meshes.add(JSON.stringify(faces.map(x=>x.p)));
 assert.notDeepEqual(faces,garageFaces(id,2.3));
}
assert.equal(meshes.size,22);
assert.equal(sideProfiles.size,22);
function race(body){
 const s=makeRace({route:'monza',mode:'qual',seed:348});
 s.drift=freshDrift();s.playerShell=body;s.lights=0;
 for(let i=0;i<250;i++)step(s,BTN.UP|(i>28&&i<90?BTN.RIGHT:0));
 return player(s);
}
const original=race('original');
for(const id of ids)assert.deepEqual(race(id),original,id+' must not change physics or score');
console.log('22 distinct shells, calibrated axle spans, bounded body envelopes, and 22 exact physics traces.');
