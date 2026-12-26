
import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {freshDrift,driftResult} from '../src/game/drift.js';
import {NITRO,rocketBasin} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';
import {makeRace,step} from '../src/game/sim.js';
import {player} from '../src/game/state.js';
function fixture(basin=true,lab=true){
 const s=makeRace({route:basin?'pass':'monza',mode:'qual',seed:9});
 if(basin)s.route=rocketBasin(s.route);
 s.drift=freshDrift();s.drift.xLab=lab;s.lights=0;s.clock=360;
 return s;
}
assert.equal(setRoadMode(fixture(false),'x'),false,'Classic cannot access X, even if the lab flag is set');
assert.equal(setRoadMode(fixture(true,false),'x'),false,'regular Basin cannot access X');
function pulse(mode,turn){
 const s=fixture(),c=player(s);s.drift.handling=s.drift.initialHandling=mode;
 for(let i=0;i<110&&c.speed<22;i++)step(s,BTN.UP);
 let slip=0,yaw=0,walls=0;
 for(let i=0;i<23;i++){
  step(s,BTN.DOWN|turn);slip=Math.max(slip,s.drift.angle);
  yaw=Math.max(yaw,Math.abs(c.ice.omega));walls+=Number(s.events.some(e=>e.mine&&e.t==='wall'));
 }
 return {slip,yaw,walls};
}
for(const turn of [BTN.RIGHT,BTN.LEFT]){
 const grip=pulse('grip',turn),slide=pulse('slide',turn),x=pulse('x',turn);
 assert.ok(x.slip<grip.slip&&x.slip<slide.slip,'X keeps a tighter slide under braking');
 assert.ok(x.walls===0);
 console.log(JSON.stringify({turn,grip,slide,x}));
}
const s=fixture(),c=player(s);
for(let i=0;i<25;i++)step(s,BTN.UP|BTN.RIGHT|NITRO);
const snapshot=()=>JSON.stringify([c.s,c.x,c.speed,c.ice,s.drift.banked,s.drift.chain]);
const before=snapshot();assert.ok(setRoadMode(s,'x'));assert.equal(snapshot(),before);
assert.ok(setRoadMode(s,'grip'));assert.equal(snapshot(),before);
let storage=0;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){storage++;},setItem(){storage++;}}});
assert.match(driftResult('pass',s).text,/No record saved/);assert.equal(storage,0);
