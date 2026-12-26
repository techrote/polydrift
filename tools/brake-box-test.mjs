import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {makeRace,step} from '../src/game/sim.js';
import {player} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,NITRO} from '../src/game/ice-kart.js';
import {fixedClassicTune} from '../src/game/rc-tuning.js';
import {BOX,JET_BOX,startBrakeBox,stepBrakeBox} from '../src/game/brake-box.js';

function drive(at,box=BOX,jetAt=Infinity){
 const s=makeRace({route:BOX.route,mode:'qual',seed:9}),c=player(s),run=startBrakeBox(box);
 s.route=driftCourse(s.route,'classic',true);s.drift=freshDrift();
 s.drift.initialHandling=s.drift.handling='grip';s.classicTune=fixedClassicTune('drift',s.route);
 s.lights=0;s.clock=360;s.laps=1;c.s=0;c.x=0;c.lap=0;
 for(let i=0;i<650;i++){
  step(s,c.s<at?BTN.UP|(c.s>=jetAt?NITRO:0):BTN.DOWN);
  const r=stepBrakeBox(run,i,s.route,c,s.events.some(e=>e.mine&&e.t==='wall'));
  if(r)return r;
 }
 assert.fail('no outcome');
}
const early=drive(70),good=drive(85),late=drive(120);
assert.equal(early.reason,'stopped short');
assert.ok(good.cleared&&good.entryKmh>=BOX.minKmh);
assert.equal(late.reason,'overshot the box');
const route=makeRace({route:'monza',mode:'qual',seed:9}).route;
for(const [entrySpeed,x,reason] of [[10,0,'entry too slow'],[83,4.3,'outside the sides']]){
 const run=startBrakeBox();
 stepBrakeBox(run,1,route,{s:64,x,speed:entrySpeed});
 stepBrakeBox(run,2,route,{s:66,x,speed:entrySpeed});
 for(let i=0;i<BOX.hold;i++)stepBrakeBox(run,3+i,route,{s:148,x,speed:0});
 assert.equal(run.result.reason,reason);
}
console.log(JSON.stringify({early,good,late}));

const stopped=drive(130,JET_BOX,65), noJet=drive(130,JET_BOX), lateJet=drive(165,JET_BOX,65);
assert.equal(stopped.cleared,true);
assert.ok(stopped.entryKmh>=380&&stopped.stop>=214&&stopped.stop<=244);
assert.equal(noJet.reason,'jet was off at amber');
assert.equal(lateJet.reason,'overshot the box');
const keptJet=startBrakeBox(JET_BOX);
for(const s of [109,111,213,215])stepBrakeBox(keptJet,s,route,{s,x:0,speed:120,ice:{boost:1}});
assert.equal(keptJet.result.reason,'jet still on at the box');
console.log(JSON.stringify({stopped,noJet,lateJet,keptJet:keptJet.result}));