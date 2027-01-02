import assert from 'node:assert/strict';
// Whole run from the same standing trial grid using the production step and
// ordinary four digital drive bits. No intermediate state or result writes.
import {makeRace,step} from '../src/game/sim.js';
import {worldOf,player} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,wrapAngle,NITRO} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';
import {riftCutCourse,foundryLead,relayLineOffset,startBasinRelay,stepBasinRelay,relayHUD,relayResult,cleanRelayReference,RELAY,FOUNDRY_HEAT_RELAY,foundryHeatStatus,recordFoundryRunoutBurn} from '../src/game/basin-relay.js';
import {BTN} from '../src/constants.js';
function drive(line,boost){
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
  if(c.s>=7370&&c.s<7720)bias=(line===1?13:-5)*Math.min(1,Math.max(0,(7720-c.s)/105));
  const aim=worldOf(s.route,look,bias),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
    .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
  const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
  const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
  const target=c.s>=(line===0?7650:RELAY.brakeCue)?60:c.s>=6430&&c.s<6720?Math.min(raw,79):raw;
  const jet=(c.s<RELAY.spawn+195)||(boost&&c.s>=RELAY.jetCue&&c.s<RELAY.jetCue+32);
  const mask=(jet?NITRO:0)|(v<target?BTN.UP:0)|(v>target+3?BTN.DOWN:0)|(steer<-.048?BTN.LEFT:steer>.048?BTN.RIGHT:0);
  step(s,mask);
  if(run.greenTick===null&&s.lights<=0)run.greenTick=s.tick;
  stepBasinRelay(run,s.tick,c,s.drift.banked,s.events.some(e=>e.mine&&e.t==='wall'));
 }
 assert.ok(run.result,JSON.stringify({s:c.s,x:c.x,run}));
 assert.equal(run.result.runout,'SERVICE GANTRY');
 assert.equal(run.result.walls,0);
 assert.equal(run.result.misses,0);
 assert.equal(run.result.line,line?'RIGHT LINE':'LEFT LINE');
 assert.equal(run.result.foundrySide,line?'CASTING BED RIGHT':'CASTING BED LEFT');
 assert.ok(cleanRelayReference(run));
 assert.equal(s.drift.modeChanges.length,line);
 assert.equal(run.result.heatRelay.complete,line===0&&boost);
 assert.ok(line===0?run.result.heatRelay.collected>=.12:run.result.heatRelay.collected===0,JSON.stringify(run.result.heatRelay));
 assert.ok(boost?run.result.heatRelay.burned>=.08:run.result.heatRelay.burned===0,JSON.stringify(run.result.heatRelay));
 assert.match(relayHUD(run,c.s,c,s.tick),/HEAT [0-9]+\/12% TAKEN/);
 assert.match(relayResult(run).text,line===0&&boost?/Heat Relay: COMPLETE/:/Heat Relay: NOT COMPLETE/);
 return {heat:run.result.heatRelay,gridSeconds:run.result.gridTicks/60,line:run.result.line,misses:run.result.misses,walls:run.result.walls,bank:run.result.points,modeChanges:s.drift.modeChanges,finish:c.s};
}

for(const [line,boost] of [[0,true],[0,false],[1,true]])console.log('Heat Relay true-grid',JSON.stringify(drive(line,boost)));
const ledger=startBasinRelay('foundry'),{from,to}=FOUNDRY_HEAT_RELAY;
recordFoundryRunoutBurn(ledger,from-1,from+1,55,.08,false);
assert.ok(Math.abs(ledger.heatBurn-.04)<1e-12,'only the in-strip fraction');
recordFoundryRunoutBurn(ledger,from+1,from+1,0,.08,false);
recordFoundryRunoutBurn(ledger,from+1,from,55,.08,false);
recordFoundryRunoutBurn(ledger,from,from+1,55,.08,false);
assert.ok(Math.abs(ledger.heatBurn-.04)<1e-12,'standing, reverse and re-cross earn no new credit');
recordFoundryRunoutBurn(ledger,from+1,from+2,55,.08,true);
recordFoundryRunoutBurn(ledger,from+1,from+2,55,.08,false);
recordFoundryRunoutBurn(ledger,to+1,to+2,55,.08,false);
assert.ok(Math.abs(ledger.heatBurn-.04)<1e-12,'blocked ground reserved, outside not counted');
const old=startBasinRelay('floodgate');
recordFoundryRunoutBurn(old,from,from+2,55,.08,false);
assert.equal(old.heatBurn,undefined);assert.equal(foundryHeatStatus(old),null);
ledger.collectorCharge=.12;ledger.heatBurn=.08;ledger.result={runout:'SERVICE GANTRY',walls:1,misses:0};
assert.equal(foundryHeatStatus(ledger).complete,false);
ledger.result={runout:'ESCAPE APRON',walls:0,misses:1};
assert.equal(foundryHeatStatus(ledger).complete,false);
ledger.result={runout:'SERVICE GANTRY',walls:0,misses:0};
assert.equal(foundryHeatStatus(ledger).complete,true);
assert.equal(startBasinRelay('foundry').heatBurn,undefined,'retry starts fresh');
console.log('Heat Relay fractional ledger, repeated/blocked/reverse/stationary controls, recovery exclusion and other variant passed');
