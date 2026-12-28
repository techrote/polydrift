
import assert from 'node:assert/strict';
import {makeState,nodeAt} from '../src/game/state.js';
import {basinHalf,driftCourse} from '../src/game/ice-kart.js';
import {RELAY,RIFT_PUMP_BANKS,RIFT_PUMP_LOCK,cleanRelayReference,relayGates,relayHUD,relayObstacleHit,riftPumpLead,stepBasinRelay,startBasinRelay} from '../src/game/basin-relay.js';

function drive(variant,goFast=false){
  const run=startBasinRelay(variant);run.greenTick=0;
  let tick=0;
  const move=(s,x=0,speed=55)=>stepBasinRelay(run,tick++,{s,x,speed,ice:{charge:1}},25,false);
  move(RELAY.spawn);
  const cross=(at,x=0,speed=55)=>{move(at-1,x,speed);return move(at+1,x,speed);};
  cross(6410);cross(6810);cross(7365,10);cross(7620);cross(7930,0,goFast?80:55);
  return {run,cross,move};
}
for(const variant of ['open','rift-cut','tidal-reach','foundry','floodgate']){
  const {run}=drive(variant);
  assert.equal(relayGates(run).length,5);
  assert.equal(run.result.runout,'SERVICE GANTRY');
  assert.ok(!('finishGate' in run.result));
}
const clean=drive('rift-tide');
assert.equal(relayGates(clean.run).length,6);
assert.equal(clean.run.splits.length,5);
assert.equal(clean.run.result,null);
assert.match(relayHUD(clean.run,8340,{x:9,speed:39}),/6\/6.*KEEP RIGHT/);
assert.match(relayHUD(clean.run,8550,{x:-9,speed:39}),/CROSS LEFT/);
assert.equal(clean.cross(RIFT_PUMP_LOCK.at,25),null);
assert.equal(clean.run.splits.length,5);
assert.equal(clean.cross(RIFT_PUMP_LOCK.at,0,43).finishGate,'TIDE PUMP LOCK');
const ref=cleanRelayReference(clean.run);
assert.equal(ref.gateTicks.length,6);
assert.equal(ref.tape.at(-1)[0],clean.run.result.gridTicks);
const recovery=drive('rift-tide',true);
assert.equal(recovery.run.splits.length,4);
assert.equal(recovery.run.misses,1);
assert.equal(recovery.cross(RELAY.apron.at,0,55),null);
assert.equal(recovery.run.splits.length,5);
assert.equal(recovery.cross(RIFT_PUMP_LOCK.at,0,43).runout,'ESCAPE APRON');
assert.equal(cleanRelayReference(recovery.run),null);

const margin=1.5;
// Both extents cover the full lateral wall; the two bank blocks overlap
// across centre, so a straight middle or outside bypass cannot evade them.
const route=driftCourse(makeState({route:'pass'}).route,'basin');
for(const bank of RIFT_PUMP_BANKS)for(let s=bank.from;s<=bank.to;s++){
  const edge=basinHalf(route.nodes[nodeAt(route,s).i],route);
  assert.ok(bank.side*bank.centre+bank.half>edge);
}
assert.ok(RIFT_PUMP_BANKS[0].centre+RIFT_PUMP_BANKS[0].half > 0);
assert.ok(RIFT_PUMP_BANKS[1].centre-RIFT_PUMP_BANKS[1].half < 0);
for(const bank of RIFT_PUMP_BANKS){
  const middle=(bank.from+bank.to)/2;
  assert.equal(relayObstacleHit('rift-tide',bank.from-3,bank.centre,bank.from+2,bank.centre,margin).riftPumpBank,bank.side);
  for(const variant of ['open','rift-cut','tidal-reach','foundry','floodgate']){
    assert.equal(relayObstacleHit(variant,bank.from-3,bank.centre,bank.from+2,bank.centre,margin),null);
  }
  assert.ok(bank.side*riftPumpLead(middle)<-7);
  for(let s=bank.from-margin; s<bank.to+margin; s++)assert.equal(relayObstacleHit('rift-tide',s,riftPumpLead(s),s+1,riftPumpLead(s+1),margin),null);
}
console.log('Pump Lock: shared collision guide, five-gate variants, split/finish distinction, recovery and six-split reference');
