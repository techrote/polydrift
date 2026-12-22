import assert from 'node:assert/strict';
import { DRIFT, freshDrift, tickDriftScore } from '../src/game/drift.js';
import { makeRace, step } from '../src/game/sim.js';
import { player } from '../src/game/state.js';
import { BTN } from '../src/constants.js';
const scenario=()=>{
 const g=makeRace({route:'pass',mode:'qual',seed:225});
 g.drift=freshDrift();g.lights=0;g.clock=180;g.laps=1;
 return g;
};
const ordinary=scenario(),drifter=scenario();
for(let i=0;i<105;i++)for(const s of [ordinary,drifter])step(s,BTN.UP);
for(let i=0;i<22;i++){ step(ordinary,BTN.UP|BTN.RIGHT);step(drifter,BTN.UP|BTN.RIGHT|DRIFT); }
assert.ok(player(drifter).driftCharge>.85);
assert.ok(player(drifter).yaw-player(ordinary).yaw>.15,'handbrake changes rotation, not just scoring');
assert.ok(player(drifter).speed<player(ordinary).speed,'initiating costs speed');
assert.ok(drifter.drift.chain>0,'real simulated slip builds a chain');
for(let i=0;i<130;i++)step(drifter,i<14?BTN.LEFT|BTN.DOWN:BTN.DOWN);
assert.ok(drifter.drift.banked>0,JSON.stringify(drifter.drift));
const d=freshDrift();
const c={vx:-2,yaw:.37,speed:22,outside:0,spinT:0};
for(let i=0;i<40;i++)tickDriftScore(d,c,[],1/60);
assert.ok(d.chain>45);
tickDriftScore(d,c,[{t:'wall',mine:true}],1/60);
assert.equal(d.chain,0);assert.equal(d.banked,0);assert.equal(d.callout,'CHAIN LOST');
console.log('Drift game: real initiation, speed cost, clean recovery banking and impact invalidation passed.');

