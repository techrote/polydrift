import assert from 'node:assert/strict';
import {RELAY,startBasinRelay,stepBasinRelay,relayLineOffset,relayHUD,relayResult,relayBrief,relayBrakeAt} from '../src/game/basin-relay.js';
for(const [offset,line] of [[-9,'LEFT LINE'],[9,'RIGHT LINE'],[0,'RECOVERY LINE']]){
 const run=startBasinRelay(), car={s:RELAY.spawn,x:0,speed:60,ice:{boost:0,charge:.75}};
 let tick=12;
 run.greenTick=tick;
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
 assert.equal(run.result,null);
 cross(RELAY.gates[4].at);
 assert.equal(run.result.misses,offset===0?1:0);
 assert.ok(run.result.jetTicks>0);
 assert.deepEqual(run.result.launch,{ticks:3,kmh:216,charge:.75});
 assert.equal(run.result.gridTicks,run.result.ticks+run.result.launch.ticks);
 assert.match(relayResult(run).text,/Launch 0.05 s \/ 216 km\/h \/ 75% jet left/);
 assert.equal(run.result.runout,'SERVICE GANTRY');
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
for (const [speed,x,reason] of [[80,0,'Too fast at gantry'],[55,12,'Missed gantry']]){
 const run={...startBasinRelay(),splits:[10,20,30,40],line:'LEFT LINE',previous:7929,previousX:x,previousSpeed:speed};
 const car={s:7931,x,speed};
 assert.equal(stepBasinRelay(run,50,car,0,false),null);
 assert.equal(run.runoutMiss,reason);
 assert.match(relayHUD(run,7940),/ESCAPE APRON/);
 stepBasinRelay(run,60,{...car,s:8149,x:25},0,false);
 assert.equal(stepBasinRelay(run,61,{...car,s:8151,x:25},0,false),null);
 stepBasinRelay(run,62,{...car,s:8149,x:0},0,false);
 const r=stepBasinRelay(run,63,{...car,s:8151,x:0},0,false);
 assert.equal(r.runout,'ESCAPE APRON');
 assert.equal(r.line,'LEFT LINE');
 assert.equal(r.misses,1);
}
const interpolated={...startBasinRelay(),splits:[10,20,30,40],previous:7929,previousX:10,previousSpeed:71};
assert.equal(stepBasinRelay(interpolated,50,{s:7931,x:12,speed:67},0,false).runout,'SERVICE GANTRY');
const cyan=startBasinRelay('rift-tide','cyan'),amber=startBasinRelay('rift-tide','amber');
assert.match(relayBrief('rift-tide','cyan'),/keep left of the current/);
assert.match(relayBrief('rift-cut','amber'),/Grip after the reversal/);
assert.doesNotMatch(relayBrief('rift-cut','amber'),/current/);
assert.equal(relayBrakeAt(cyan),7650);
assert.equal(relayBrakeAt(amber),RELAY.brakeCue);
assert.equal(startBasinRelay('open','constructor').coach,'off');
cyan.splits=[1,2]; assert.match(relayHUD(cyan,7100),/CYAN ARC.*NARROW RIFT/);
cyan.recovering=true;assert.match(relayHUD(cyan,7390),/RECOVERY GATE/);
amber.splits=[1,2,3];assert.match(relayHUD(amber,7505),/RIGHT CURRENT/);
const approach={...startBasinRelay('rift-tide','cyan'),splits:[1,2,3,4]};
const cue=(s,speed,x)=>relayHUD(approach,s,{s,speed,x});
assert.match(cue(7649,80,0),/BRAKE BOARDS AHEAD/);
assert.match(cue(7650,80,15),/BRAKE 288\/250 KM\/H \/ MOVE LEFT/);
assert.match(cue(7801,250.1/3.6,-13),/BRAKE >250\/250 KM\/H \/ MOVE RIGHT/);
assert.match(cue(7802,60,0),/PACE OK 216\/250 KM\/H \/ CENTERED/);
approach.runoutMiss='Too fast at gantry';
assert.match(cue(7940,80,0),/ESCAPE APRON.*TOO FAST AT GANTRY/);
console.log('Basin Relay: both sweeper lines, missed-gate recovery, split and jet checks passed.');
