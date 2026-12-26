import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {BTN} from '../src/constants.js';
import {freshDrift} from '../src/game/drift.js';
import {rocketBasin,wrapAngle} from '../src/game/ice-kart.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
import {SLALOM as C,startSlalom,stepSlalom,slalomResult} from '../src/game/offset-slalom.js';

export function slalomInput(s,car,run,aimAtGates){
 const v=car.speed, now=worldOf(s.route,car.s,car.x), probe=car.s+Math.max(18,v*.72);
 const gate=C.gates[run.gates.length];
 const targetX=aimAtGates&&gate?gate.x:0;
 const aim=worldOf(s.route,probe,targetX), heading=Math.atan2(aim.x-now.x,aim.z-now.z);
 const vector=car.ice&&v>1?Math.atan2(car.ice.vx,car.ice.vz):now.a;
 const steer=.75*wrapAngle(heading-vector)+.25*wrapAngle(heading-(car.ice?.heading??now.a))-.1*(car.ice?.omega??0);
 return {steer:Math.abs(steer)>.045?Math.sign(steer):0,brake:v>40,throttle:v<37};
}
function drive(aim){
 const s=makeRace({route:C.route,mode:'qual',seed:9});
 const car=player(s),r=startSlalom();
 s.route=rocketBasin(s.route);s.drift=freshDrift();s.drift.initialHandling=s.drift.handling='grip';s.lights=0;s.clock=360;car.s=0;car.lap=0;
 for(let tick=0;tick<1900&&!r.result;tick++){
  const i=slalomInput(s,car,r,aim);
  step(s,(i.brake?BTN.DOWN:i.throttle?BTN.UP:0)|(i.steer<0?BTN.LEFT:i.steer>0?BTN.RIGHT:0));
  stepSlalom(r,s.tick,s.route,car,s.events.some(e=>e.mine&&e.t==='wall'));
 }
 return r;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const steered=drive(true),centre=drive(false);
 console.log(JSON.stringify({steered,centre}));
 assert.ok(steered.result?.passed);
 assert.ok(centre.result&&!centre.result.passed&&centre.result.cleared===0&&!centre.result.walls);
 assert.match(slalomResult(centre).text,/missed 1, 2, 3/);
 const bogus=startSlalom(), s=makeRace({route:C.route,mode:'qual',seed:9});
 stepSlalom(bogus,0,s.route,{s:C.start-15,x:0});
 stepSlalom(bogus,1,s.route,{s:C.finish+20,x:0});
 assert.equal(bogus.result,null);
}
