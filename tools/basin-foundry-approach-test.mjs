import assert from 'node:assert/strict';
import {startBasinRelay,stepBasinRelay,relayGate,relayHUD,relayResult,cleanRelayReference,FOUNDRY_GATE_RECOVERY,RELAY} from '../src/game/basin-relay.js';
function attempt(variant) {
  const run=startBasinRelay(variant);run.greenTick=0;
  let tick=0;
  const m=(s,x,speed=55)=>stepBasinRelay(run,tick++,{s,x,speed,ice:{charge:1}},100,false);
  m(RELAY.spawn,0);
  const cross=(s,x)=>{m(s-1,x);return m(s+1,x);};
  return {run,m,cross};
}
for(const v of ['open','rift-cut','tidal-reach','rift-tide','floodgate']){
 const a=attempt(v);
 a.cross(6410,24);
 assert.equal(a.run.misses,0);
 assert.equal(a.run.splits.length,1);
}
const a=attempt('foundry');
a.cross(6410,24);
assert.equal(a.run.splits.length,0);
assert.equal(a.run.misses,1);
assert.equal(relayGate(a.run),FOUNDRY_GATE_RECOVERY[0]);
assert.match(relayHUD(a.run,6420),/APPROACH MERGE 20m/);
a.cross(6440,25);
assert.equal(a.run.splits.length,0);
a.m(6450,25);a.m(6450,0);
assert.equal(a.run.splits.length,0,'sideways alone does not qualify');
a.m(6448,0);
assert.equal(a.run.splits.length,0,'no reverse completion');
a.m(6451,0);
assert.equal(a.run.splits.length,1);
assert.equal(a.run.earlyGateMiss,null);
a.cross(6810,-24);
assert.equal(relayGate(a.run),FOUNDRY_GATE_RECOVERY[1]);
a.cross(6850,-25);
a.m(6900,26);a.m(6930,0);
assert.equal(a.run.splits.length,1,'skipping past the strip cannot qualify');
a.m(6920,0);a.m(6918,0);
assert.equal(a.run.splits.length,1,'reverse entry cannot qualify');
a.m(6919,0);
assert.equal(a.run.splits.length,2);
a.cross(7365,10);a.cross(7620,0);const r=a.cross(7930,0);
assert.deepEqual(r.earlyGateMisses,['APPROACH','REVERSAL']);
assert.equal(r.misses,2);
assert.equal(r.runout,'SERVICE GANTRY');
assert.equal(cleanRelayReference(a.run),null);
assert.match(relayResult(a.run).text,/RECOVERED APPROACH \+ REVERSAL/);
const good=attempt('foundry');good.cross(6410,18);good.cross(6810,-18);good.cross(7365,-10);good.cross(7620,0);good.cross(7930,0);
assert.ok(cleanRelayReference(good.run));
assert.equal(good.run.result.misses,0);
assert.ok(!('earlyGateMisses' in good.run.result));
console.log('Foundry: two bounded timing apertures, forward-only recoveries, clean reference rejection and five unchanged variant controls passed');


// Whole run from the same standing trial grid using the production step and
// ordinary four digital drive bits. No intermediate state or result writes.
import {makeRace,step} from '../src/game/sim.js';
import {worldOf,player} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,wrapAngle} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';
import {riftCutCourse,foundryLead,relayLineOffset} from '../src/game/basin-relay.js';
import {BTN} from '../src/constants.js';
function drive(line,wide){
 const s=makeRace({route:'pass',mode:'qual',seed:9});
 s.route=riftCutCourse(driftCourse(s.route,'basin'));
 s.drift=freshDrift();
 s.laps=1;s.clock=360;s.lights=60;
 const c=player(s),run=s.basinRelay=startBasinRelay('foundry');c.s=RELAY.spawn;c.x=0;c.lap=0;
 assert.equal(c.speed,0);
 for(let i=0;i<8000&&!run.result;i++){
  if(line===1&&c.s>=6810)setRoadMode(s,'grip');
  const v=c.speed,now=worldOf(s.route,c.s,c.x),look=c.s+Math.max(22,v*.63);
  let bias=relayLineOffset(RELAY.gates[2].lanes[line],look);
  if(c.s<6810)bias=foundryLead(look,line===1?1:-1);
  if(wide&&c.s<6500)bias=c.s<6413?33:12;
  if(c.s>=7370&&c.s<7720)bias=(line===1?13:-5)*Math.min(1,Math.max(0,(7720-c.s)/105));
  const aim=worldOf(s.route,look,bias),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
    .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
  const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
  const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
  const target=wide&&c.s<6500?36:c.s>=(line===0?7650:RELAY.brakeCue)?60:c.s>=6430&&c.s<6720?Math.min(raw,79):raw;
  const mask=(v<target?BTN.UP:0)|(v>target+3?BTN.DOWN:0)|(steer<-.048?BTN.LEFT:steer>.048?BTN.RIGHT:0);
  step(s,mask);
  if(run.greenTick===null&&s.lights<=0)run.greenTick=s.tick;
  stepBasinRelay(run,s.tick,c,s.drift.banked,s.events.some(e=>e.mine&&e.t==='wall'));
 }
 assert.ok(run.result,JSON.stringify({s:c.s,x:c.x,run}));
 assert.equal(run.result.runout,'SERVICE GANTRY');
 assert.equal(run.result.walls,0);
 assert.equal(run.result.misses,wide?1:0);
 assert.equal(run.result.line,line?'RIGHT LINE':'LEFT LINE');
 assert.equal(run.result.foundrySide,line?'CASTING BED RIGHT':'CASTING BED LEFT');
 assert.equal(Boolean(cleanRelayReference(run)),!wide);
 if(wide)assert.deepEqual(run.result.earlyGateMisses,['APPROACH']);
 assert.equal(s.drift.modeChanges.length,line);
 return {gridSeconds:run.result.gridTicks/60,line:run.result.line,misses:run.result.misses,walls:run.result.walls,bank:run.result.points,modeChanges:s.drift.modeChanges,finish:c.s};
}
for(const [line,wide] of [[0,false],[1,false],[1,true]])console.log('true-grid drive',JSON.stringify(drive(line,wide)));
