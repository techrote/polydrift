import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {BTN} from '../src/constants.js';
import {freshDrift} from '../src/game/drift.js';
import {rocketBasin,wrapAngle} from '../src/game/ice-kart.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
import {SLALOM as C,startSlalom,stepSlalom,slalomResult,slalomHUD} from '../src/game/offset-slalom.js';

export function slalomInput(s,car,run,aimAtGates){
 const v=car.speed, now=worldOf(s.route,car.s,car.x), probe=car.s+Math.max(18,v*.72);
 const gate=run.layout.gates[run.gates.length];
 const targetX=aimAtGates&&gate?gate.x:0;
 const aim=worldOf(s.route,probe,targetX), heading=Math.atan2(aim.x-now.x,aim.z-now.z);
 const vector=car.ice&&v>1?Math.atan2(car.ice.vx,car.ice.vz):now.a;
 const steer=.75*wrapAngle(heading-vector)+.25*wrapAngle(heading-(car.ice?.heading??now.a))-.1*(car.ice?.omega??0);
 return {steer:Math.abs(steer)>.045?Math.sign(steer):0,brake:v>40,throttle:v<37};
}
function drive(aim,mirrored=false){
 const s=makeRace({route:C.route,mode:'qual',seed:9});
 const car=player(s),r=startSlalom(mirrored);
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
 assert.match(slalomResult(centre).text,/Tightest: gate [123], [0-9.]+m outside; move (left|right)/);
 assert.match(slalomResult(steered).text,/Tightest: gate [123], [0-9.]+m spare/);
 assert.match(slalomHUD(centre,C.gates.at(-1).s+8),/WIDE/);
 assert.doesNotMatch(slalomHUD(centre,C.gates.at(-1).s+41),/WIDE/);
 const mirror=drive(true,true), mirrorCentre=drive(false,true);
 assert.deepEqual(mirror.layout.gates.map(g=>g.x),[8,-8,8]);
 assert.ok(mirror.result?.passed&&mirror.result.cleared===3&&!mirror.result.walls,JSON.stringify(mirror));
 assert.ok(mirrorCentre.result&&!mirrorCentre.result.passed&&mirrorCentre.result.cleared===0&&!mirrorCentre.result.walls);
 assert.match(slalomHUD(startSlalom(true),0),/GATE 1 RIGHT/);
 assert.equal(slalomResult(mirror).title,'MIRROR SLALOM CLEARED');
 assert.match(slalomResult(mirror).text,/Clean target set/);
 assert.match(slalomResult(mirror,mirror.result.ticks+60).text,/1.00s faster: new clean target/);
 assert.match(slalomResult(mirror,mirror.result.ticks-30).text,/0.50s behind your clean target/);
 assert.match(slalomResult(mirror,mirror.result.ticks).text,/Matched your clean target/);
 assert.match(slalomResult(mirrorCentre,840).text,/Clean target: 14.00s/);
 assert.doesNotMatch(slalomResult(mirrorCentre).text,/target/);
 console.log(JSON.stringify({mirror:mirror.result,mirrorCentre:mirrorCentre.result}));
 const fixtureRoute=makeRace({route:C.route,mode:'qual',seed:9}).route;
 for(const [offset,yaw,expected] of [[6,0,/move left/],[-6,0,/move right/],[3.7,Math.PI/4,/straighten or move left/]]){
  const r=startSlalom(), g=C.gates[0], h=worldOf(fixtureRoute,g.s,0).a+yaw;
  r.start=1;
  stepSlalom(r,2,fixtureRoute,{s:g.s-1,x:g.x+offset,ice:{heading:h}});
  stepSlalom(r,3,fixtureRoute,{s:g.s+1,x:g.x+offset,ice:{heading:h}});
  assert.ok(r.gates[0].margin<0);
  r.result={cleared:0,passed:false,walls:0,ticks:2};
  assert.match(slalomResult(r).text,expected);
 }
 const bogus=startSlalom(), s=makeRace({route:C.route,mode:'qual',seed:9});
 stepSlalom(bogus,0,s.route,{s:C.start-15,x:0});
 stepSlalom(bogus,1,s.route,{s:C.finish+20,x:0});
 assert.equal(bogus.result,null);
}
