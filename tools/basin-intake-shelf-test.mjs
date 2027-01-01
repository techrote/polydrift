import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {freshDrift} from '../src/game/drift.js';
import {rocketBasin,wrapAngle,NITRO} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';
import {makeRace,step} from '../src/game/sim.js';
import {worldOf,player} from '../src/game/state.js';
import {INTAKE_SHELF,intakeLead,intakeShelf} from '../src/game/basin-intake-shelf.js';
import {RELAY,riftCutCourse,startBasinRelay,stepBasinRelay,relayLineOffset,riftLeeLead,riftPumpLead} from '../src/game/basin-relay.js';
import {riftCatchBounds} from '../src/game/basin-current.js';

assert.equal(intakeShelf(INTAKE_SHELF.from,-27).height,0);
assert.equal(intakeShelf(INTAKE_SHELF.to,-27).height,0);
assert.equal(intakeShelf(6590,0).height,0);
assert.equal(intakeShelf(6590,-22).height,7.5);
assert.ok(intakeShelf(6490,-22).along>0&&intakeShelf(6710,-22).along<0);
assert.ok(intakeShelf(6590,-10).across<0);
assert.ok(Math.abs(intakeShelf(6450+.001,-22).along)<.00001);
assert.ok(Math.abs(intakeShelf(6760-.001,-22).along)<.00001);

function drive(line, shelf=true) {
  const state=makeRace({route:'pass',mode:'qual',seed:9});
  const base=riftCutCourse(rocketBasin(state.route));
  state.route=shelf?{...base,basinShelf:true}:base;
  state.drift=freshDrift();
  state.drift.initialHandling=state.drift.handling='ice';
  state.drift.holdHandbrake=false;
  state.lights=60;
  state.laps=1;
  state.clock=360;
  const car=player(state);
  Object.assign(car,{s:RELAY.spawn,x:0,lap:0});
  const run=state.basinRelay=startBasinRelay('rift-tide',line===0?'cyan':'amber');
  let sampled=0, rise=0, highTicks=0;
  for(let t=0;t<4300&&!run.result;t++){
    const v=car.speed, now=worldOf(state.route,car.s,car.x);
    const look=car.s+Math.max(22,v*.63), lane=RELAY.gates[2].lanes[line];
    let bias=relayLineOffset(lane,look);
    if(line===0&&look<6805)bias=intakeLead(look);
    if(car.s>=7370&&car.s<7720)bias=(line===1?13:-5)*Math.min(1,Math.max(0,(7720-car.s)/105));
    if(line===0&&look>=7440&&look<7930)bias=riftLeeLead(look);
    if(line===1&&car.s>=7585&&car.s<7840){
      const [l,r]=riftCatchBounds(look);bias=(l+r)*.5*Math.min(1,Math.max(0,(7875-look)/60));
    }
    if(look>=8080)bias=riftPumpLead(Math.min(8740,look));
    const aim=worldOf(state.route,look,bias);
    const head=Math.atan2(aim.x-now.x,aim.z-now.z);
    const steer=.75*wrapAngle(head-(car.ice&&v>1?Math.atan2(car.ice.vx,car.ice.vz):now.a))+
      .25*wrapAngle(head-(car.ice?.heading??now.a))-.1*(car.ice?.omega??0);
    const bend=Math.abs(wrapAngle(worldOf(state.route,car.s+v*1.14+25,0).a-now.a));
    const cruise=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
    const target=car.s>=8060?(car.s<8610?40:49):car.s>=(line===0?7640:7674)?60:
      line===0&&car.s>6400&&car.s<6770?Math.min(73,cruise):cruise;
    if(line===1&&car.s>=6810&&state.drift.handling!=='grip')assert.ok(setRoadMode(state,'grip'));
    const mask=(v>target+3?BTN.DOWN:v<target?BTN.UP:0)|
      (steer>.048?BTN.RIGHT:steer<-.048?BTN.LEFT:0)|
      (line===1&&car.s>=RELAY.jetCue&&car.s<RELAY.gates[3].at?NITRO:0);
    step(state,mask);
    if(run.greenTick===null&&state.lights<=0)run.greenTick=state.tick;
    stepBasinRelay(run,state.tick,car,state.drift.banked,state.events.some(e=>e.mine&&e.t==='wall'));
    if(car.s>INTAKE_SHELF.from&&car.s<INTAKE_SHELF.to){
      const dz=worldOf(state.route,car.s,car.x).y-worldOf(base,car.s,car.x).y;
      rise=Math.max(rise,dz);highTicks+=Number(dz>5);sampled++;
    }
  }
  return {...run.result, distance:car.s, peakRaise:rise, highTicks,sampled,walls:run.walls};
}
const high=drive(0), low=drive(1);
console.log(JSON.stringify({high,low},null,2));
assert.ok(high.peakRaise>7&&high.highTicks>=20);
assert.equal(low.peakRaise,0);
assert.deepEqual(low,drive(1,false),'the flat route keeps its exact driven result');
for(const [r,line] of [[high,'LEFT LINE'],[low,'RIGHT LINE']]){
  assert.equal(r.line,line);
  assert.equal(r.finishGate,'TIDE PUMP LOCK');
  assert.equal(r.runout,'SERVICE GANTRY');
  assert.equal(r.walls+r.misses,0);
}
assert.equal(high.jetTicks,0);assert.ok(low.jetTicks>0);
