
import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {DRIFT,freshDrift} from '../src/game/drift.js';
import {rocketBasin} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';
import {makeRace,step} from '../src/game/sim.js';
import {player} from '../src/game/state.js';

// Score/settle trade on the actual sim. This seeded input pulse is not a lap.
const turnProbe=(mode,turn)=>{
 const s=makeRace({route:'pass',mode:'qual',seed:9});
 s.route=rocketBasin(s.route);s.drift=freshDrift();s.drift.xLab=true;s.drift.handling=s.drift.initialHandling='slide';
 s.lights=0;s.clock=360;
 const car=player(s);
 let walls=0;
 const go=mask=>{step(s,mask);walls+=Number(s.events.some(e=>e.mine&&e.t==='wall'));};
 for(let t=0;t<200&&car.speed<35;t++)go(BTN.UP);
 assert.ok(car.speed>=35);
 for(let t=0;t<23;t++)go(turn|BTN.DOWN|DRIFT);
 const entry=s.drift.chain;
 const entryState=[car.s,car.x,car.speed,car.ice.vx,car.ice.vz,car.ice.charge,entry];
 if(mode!=='slide')assert.ok(setRoadMode(s,mode));
 assert.deepEqual([car.s,car.x,car.speed,car.ice.vx,car.ice.vz,car.ice.charge,s.drift.chain],entryState);
 const opposite=turn===BTN.LEFT?BTN.RIGHT:BTN.LEFT;
 for(let t=1;t<=120;t++){
  go(BTN.UP|(t<=10?opposite:0));
  if(s.drift.banked>0)return {entry,bankTick:t,bank:s.drift.banked,walls};
 }
 throw new Error('Chain did not bank');
};
for(const turn of [BTN.LEFT,BTN.RIGHT]){
 const x=turnProbe('x',turn),grip=turnProbe('grip',turn),slide=turnProbe('slide',turn);
 assert.ok(x.entry>0&&x.entry===grip.entry&&x.entry===slide.entry);
 assert.ok(x.bankTick<grip.bankTick&&grip.bankTick<slide.bankTick);
 assert.ok(x.bank<grip.bank&&grip.bank<slide.bank);
 assert.equal(x.walls+grip.walls+slide.walls,0);
 console.log({turn,x,grip,slide});
}
