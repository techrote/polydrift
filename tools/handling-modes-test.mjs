import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {DRIFT,freshDrift} from '../src/game/drift.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
import {NITRO,rocketBasin} from '../src/game/ice-kart.js';
import {ROAD_MODES,setRoadMode,roadRecordSuffix} from '../src/game/road-modes.js';

function start(mode='ice'){
 const s=makeRace({route:'pass',mode:'qual',seed:9});
 s.drift=freshDrift();s.drift.handling=s.drift.initialHandling=mode;s.drift.driftPractice=mode==='drift';
 s.route=rocketBasin(s.route);s.lights=0;s.clock=360;s.laps=1;
 const c=player(s);c.s=0;c.x=0;c.speed=0;
 for(let i=0;i<130&&c.speed<17.25;i++)step(s,BTN.UP);
 return s;
}
function pulse(mode,turn){
 const s=start(mode),c=player(s),entry=c.speed;
 let peak=0,yaw=0;
 for(let i=0;i<19;i++){
  step(s,turn|BTN.DOWN|DRIFT);
  peak=Math.max(peak,s.drift.angle);
  yaw=Math.max(yaw,Math.abs(c.ice.omega));
 }
 let recovery=null,spin=0,wall=0;
 const counter=turn===BTN.RIGHT?BTN.LEFT:BTN.RIGHT;
 for(let i=0;i<90;i++){
  step(s,(i<18?counter:0)|(i<50?BTN.UP:0));
  if(s.drift.angle<5&&recovery===null)recovery=(i+1)/60;
  wall+=Number(s.events.some(e=>e.t==='wall'));spin=Math.max(spin,s.drift.angle);
 }
 return {entry,peak,yaw,recovery,exit:c.speed,score:s.drift.banked,x:c.x,wall,spin};
}
const arms=Object.fromEntries(Object.keys(ROAD_MODES).filter(mode=>mode!=='x').map(mode=>[mode,[pulse(mode,BTN.RIGHT),pulse(mode,BTN.LEFT)]]));
console.log(JSON.stringify(arms,null,2));
for(let side=0;side<2;side++){
 assert.ok(arms.grip[side].peak<arms.slide[side].peak-3,'Grip catches quicker than loose Slide');
 assert.ok(arms.ice[side].peak>arms.grip[side].peak+3,'Ice retains more sideways momentum than Grip');
 assert.ok(arms.slide[side].yaw>arms.grip[side].yaw,'Slide rotates harder on a brake/lift');
 for(const mode of Object.keys(arms))assert.ok(arms[mode][side].wall===0&&(mode==='drift'||arms[mode][side].recovery!==null),'matched corner stays in bounds; road modes recover');
}
const s=start(),c=player(s);
for(let i=0;i<12;i++)step(s,BTN.UP|BTN.RIGHT|DRIFT|NITRO);
const snapshot=()=>[c.s,c.x,c.speed,c.ice.vx,c.ice.vz,c.ice.heading,c.ice.omega,c.ice.boost,c.ice.charge,c.ice.jetSpent,s.drift.chain,s.drift.banked];
assert.ok(c.ice.boost>0);
const before=snapshot();assert.ok(setRoadMode(s,'grip'));assert.deepEqual(snapshot(),before);
const old=c.ice.roadCoefficients.side;
step(s,BTN.UP|BTN.LEFT);
assert.ok(c.ice.roadCoefficients.side>old&&c.ice.roadCoefficients.side<ROAD_MODES.grip.side);
const midway=snapshot();assert.ok(setRoadMode(s,'ice'));assert.deepEqual(snapshot(),midway);
assert.ok(!setRoadMode(s,'ice'));assert.ok(!setRoadMode(s,'invalid'));
assert.equal(s.drift.modeChanges.length,2);assert.equal(roadRecordSuffix(s.drift),'/arsenal');
assert.equal(roadRecordSuffix(start('ice').drift),'');assert.equal(roadRecordSuffix(start('grip').drift),'/grip');
// No switch-specific score or velocity injection: each immediate switch preserves
// momentum, live jet countdown and current chain, even across rapid alternation.
let lastBoost=c.ice.boost;
for(let i=0;i<100;i++){
 const snap=snapshot();setRoadMode(s,['grip','slide','ice'][i%3]);assert.deepEqual(snapshot(),snap);
 step(s,BTN.UP);assert.ok(c.ice.boost<=lastBoost+1e-8);lastBoost=c.ice.boost;
}
console.log('Mode handoff: exact canonical pose/velocity/jet/score invariants, bounded coefficient blend, 100 rapid switches.');
const lab=start('ice'),kart=player(lab);
assert.equal(setRoadMode(lab,'drift'),false);
lab.drift.driftPractice=true;
assert.equal(roadRecordSuffix(lab.drift),'/practice-drift');
step(lab,BTN.UP|NITRO);
const pose=JSON.stringify([kart.s,kart.x,kart.ice,lab.drift.banked]);
assert.equal(setRoadMode(lab,'drift'),true);
assert.equal(JSON.stringify([kart.s,kart.x,kart.ice,lab.drift.banked]),pose);
setRoadMode(lab,'slide');assert.equal(roadRecordSuffix(lab.drift),'/practice-drift');
for(let i=0;i<2;i++){
 assert.ok(arms.drift[i].peak>arms.slide[i].peak+3,'Drift releases harder under handbrake');
 // Drift intentionally stays loose with the handbrake on; the dedicated test checks exact held-input parity.
}
