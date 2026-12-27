import assert from 'node:assert/strict';
import {RELAY,startBasinRelay,stepBasinRelay,relayHUD,relayResult} from '../src/game/basin-relay.js';
const run=startBasinRelay(), p={s:RELAY.spawn,ice:{boost:0}};
const move=(s,t,w=false,score=0)=> (p.s=s,stepBasinRelay(run,t,p,score,w));
assert.equal(move(7650,1),null,'Unphysical jump cannot clear gates');
assert.deepEqual(run.splits,[]);
for(const [i,g] of RELAY.gates.entries()){
 const time=100+200*i;
 move(g.at-1,time-2);
 if(i===1){move(g.at-2,time-1,true);assert.equal(run.splits.length,1);}
 if(i===3)p.ice.boost=1;
 move(g.at,time,false,10+10*i);
}
assert.deepEqual(run.result,{ticks:600,splits:[200,200,200],walls:1,points:30,jetTicks:1});
assert.equal(relayResult(run).title,'BASIN RELAY FINISHED');
assert.match(relayHUD(startBasinRelay(),6160),/APPROACH 250m/);
assert.deepEqual(startBasinRelay().splits,[]);
console.log('Basin Relay: ordered gates, reverse/recovery, split and optional jet checks passed.');
