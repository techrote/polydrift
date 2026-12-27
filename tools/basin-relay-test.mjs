import assert from 'node:assert/strict';
import {RELAY,startBasinRelay,stepBasinRelay,relayLineOffset,relayHUD,relayResult} from '../src/game/basin-relay.js';
for(const [offset,line] of [[-9,'LEFT LINE'],[9,'RIGHT LINE'],[0,'RECOVERY LINE']]){
 const run=startBasinRelay(), car={s:RELAY.spawn,x:0,ice:{boost:0}};
 let tick=0;
 const move=(s,x=0,wall=false)=>stepBasinRelay(run,++tick,Object.assign(car,{s,x}),tick*10,wall);
 const cross=(s,x=0)=>{move(s-1,x);move(s+1,x);};
 move(7650);
 assert.deepEqual(run.splits,[],'A jump cannot clear a beacon');
 cross(RELAY.gates[0].at);
 move(RELAY.gates[1].at+1);move(RELAY.gates[1].at-1);
 assert.equal(run.splits.length,1,'Reverse does not count');
 move(RELAY.gates[1].at+1);
 cross(RELAY.gates[2].at,offset);
 if(!offset){
  assert.match(relayHUD(run,7380),/RECOVERY GATE/);
  assert.equal(run.splits.length,2);
  cross(RELAY.rejoin.at,25);
  assert.equal(run.splits.length,2,'Far outside recovery does not count');
  cross(RELAY.rejoin.at);
 }
 assert.equal(run.line,line);
 car.ice.boost=1;
 cross(RELAY.gates[3].at);
 assert.equal(run.result.misses,offset===0?1:0);
 assert.ok(run.result.jetTicks>0);
 assert.equal(relayResult(run).title,offset===0?'BASIN RELAY RECOVERED':'CLEAN BASIN RELAY');
 assert.match(relayResult(run).text,new RegExp(line));
 assert.match(relayHUD(startBasinRelay(),6160),/APPROACH 250m/);
 assert.deepEqual(startBasinRelay().splits,[]);
}
const {at,lanes}=RELAY.gates[2];
assert.ok(relayLineOffset(lanes[0],7195)<-7);
assert.ok(relayLineOffset(lanes[1],7195)<1);
for(const lane of lanes){
 const x=relayLineOffset(lane,at);
 assert.ok(x>lane.lo&&x<lane.hi);
 assert.equal(relayLineOffset(lane,7500),0);
}
const exit={...startBasinRelay(),splits:[1,2,3]};
assert.match(relayHUD(exit,RELAY.jetCue-1),/WHITE BARS/);
assert.match(relayHUD(exit,RELAY.jetCue),/HOLD JET OR COAST/);
console.log('Basin Relay: both sweeper lines, missed-gate recovery, split and jet checks passed.');
