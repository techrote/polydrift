import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {freshDrift} from '../src/game/drift.js';
import {rocketBasin,wrapAngle} from '../src/game/ice-kart.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
import {startSlalom,stepSlalom,slalomResult} from '../src/game/offset-slalom.js';
import {currentAt} from '../src/game/basin-current.js';

export function currentInput(s,car,lead,useCurrent=true,pace=38){
 const v=car.speed, now=worldOf(s.route,car.s,car.x), probe=car.s+Math.max(18,v*.72);
 const gate=s.slalom.layout.gates[s.slalom.gates.length];
 const offset=useCurrent?lead*currentAt(probe)/44:0;
 const aim=worldOf(s.route,probe,(gate?.x??0)-offset);
 const heading=Math.atan2(aim.x-now.x,aim.z-now.z);
 const vector=car.ice&&v>1?Math.atan2(car.ice.vx,car.ice.vz):now.a;
 const steer=.75*wrapAngle(heading-vector)+.25*wrapAngle(heading-(car.ice?.heading??now.a))-.1*(car.ice?.omega??0);
 return {steer:Math.abs(steer)>.045?Math.sign(steer):0,brake:v>pace+2,throttle:v<pace-1};
}
function run(field,lead,pace){
 const s=makeRace({route:'grand',mode:'qual',seed:9}), car=player(s);
 s.route=rocketBasin(s.route);s.drift=freshDrift();s.drift.initialHandling=s.drift.handling='grip';
 s.lights=0;s.clock=360;car.s=0;car.lap=0;s.slalom=startSlalom(false,field);
 for(let t=0;t<2300&&!s.slalom.result;t++){
  const i=currentInput(s,car,lead,field,pace);
  step(s,(i.brake?BTN.DOWN:i.throttle?BTN.UP:0)|(i.steer<0?BTN.LEFT:i.steer>0?BTN.RIGHT:0));
  stepSlalom(s.slalom,s.tick,s.route,car,s.events.some(e=>e.mine&&e.t==='wall'));
 }
 return s.slalom;
}
if(process.argv[1]?.endsWith('basin-current-test.mjs')){
 assert.equal(currentAt(155),0);
 assert.ok(currentAt(189)>0&&currentAt(330)<0&&currentAt(463)>0);
 assert.equal(currentAt(600),0);
 const stock=run(false,0,38), late=run(true,0,38), early=run(true,3,38), fast=run(true,4,52);
 assert.ok(stock.result?.passed&&early.result?.passed&&fast.result?.passed);
 assert.equal(late.result?.cleared,0);
 assert.equal(stock.layout,late.layout);
 assert.ok(early.gates.every((g,i)=>g.margin>late.gates[i].margin+2));
 assert.ok(fast.result.ticks<early.result.ticks-100);
 assert.ok([stock,late,early,fast].every(r=>r.result?.walls===0));
 assert.match(slalomResult(early).title,/CROSSCURRENT SLALOM/);
 console.log(JSON.stringify(Object.fromEntries(Object.entries({stock,late,early,fast}).map(([k,r])=>[k,{...r.result,margins:r.gates.map(g=>g.margin)}]))));
}
