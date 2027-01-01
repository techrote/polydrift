import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {DRIFT,freshDrift} from '../src/game/drift.js';
import {rocketBasin,wrapAngle} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
function driver(s,c,pace=1){
 const p=worldOf(s.route,c.s,c.x), v=c.speed, q=worldOf(s.route,c.s+Math.max(22,v*.63),0);
 const a=Math.atan2(q.x-p.x,q.z-p.z);
 const error=wrapAngle(a-Math.atan2(c.ice?.vx||0,c.ice?.vz||1))*.75+wrapAngle(a-(c.ice?.heading??p.a))*.25-(c.ice?.omega??0)*.10;
 const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-p.a));
 const target=(bend<.27?122:bend<.55?104:bend<.8?89:66)*pace;
 return (v>target+3?BTN.DOWN:v<target?BTN.UP:0)|(Math.abs(error)>.048?(error>0?BTN.RIGHT:BTN.LEFT):0);
}
function arm(cfg,mode){
 const [route,start,pulseAt,pulseTicks,turn,gate,pace]=cfg;
 // Use the existing practice grid spawn; the rest is driven by input.
 const s=makeRace({route,mode:'qual',seed:9});s.route=rocketBasin(s.route);
 s.drift=freshDrift();s.drift.xLab=true;s.drift.handling=s.drift.initialHandling='slide';s.lights=0;s.clock=360;
 const c=player(s);c.s=start;c.lap=0;c.x=0;
 let walls=0;
 const go=m=>{step(s,m);walls+=s.events.filter(e=>e.mine&&e.t==='wall').length;};
 for(let i=0;c.s<pulseAt&&i<1500;i++)go(driver(s,c,pace));
 for(let i=0;i<pulseTicks;i++)go(turn|BTN.DOWN|DRIFT);
 const state=()=>[c.s,c.x,c.speed,c.ice.heading,c.ice.omega,c.ice.vx,c.ice.vz,c.ice.charge,s.drift.chain,s.drift.banked,s.tick];
 const entry=state();
 if(mode!=='slide')assert.ok(setRoadMode(s,mode));
 assert.deepEqual(state(),entry,'switch itself must not alter the car, clock, fuel or points');
 let crossing=null, t=0;
 for(;t<300;t++){
  const prevS=c.s,prevX=c.x;
  go(driver(s,c,pace));
  if(prevS<gate&&c.s>=gate&&!crossing){
   const offset=prevX+(c.x-prevX)*(gate-prevS)/(c.s-prevS);
   // Proposed gate: posts 6 m either side, with 1.5 m reserved per side.
   // This is a position check, not a placed collider or an exact mesh fit test.
   crossing={ticks:t+1,offset,margin:6-1.5-Math.abs(offset),kmh:c.speed*3.6,slip:s.drift.angle};
  }
  if(crossing&&c.s>gate+80)break;
 }
 assert.ok(c.s>gate+80,'must drive through the run-out');
 assert.equal(c.ice.charge,entry[7],'nothing requested or gained jet charge');
 return {mode,entry,crossing,walls,bank:s.drift.banked-entry[9]};
}

// Fixed cases from the discovery sweep: two good right entries, a wide
// left-entry negative control, and an easy Pass control that needs no switch.
const lines=[
 ['Coast 24-tick right','coast',1160,1710,24,BTN.RIGHT,1805,.72,[false,false,true]],
 ['Coast 19-tick right','coast',1160,1710,19,BTN.RIGHT,1805,.72,[false,false,true]],
 ['Coast wide left','coast',1160,1710,19,BTN.LEFT,1805,.72,[false,false,false]],
 ['Pass easy left','pass',6160,6700,12,BTN.LEFT,6795,.72,[true,true,true]],
];
for(const [line,...config] of lines){
 const expected=config.pop();
 const runs=['slide','grip','x'].map(m=>arm(config,m));
 for(const r of runs){
  assert.deepEqual(r.entry,runs[0].entry);
  assert.ok(r.entry[8]>10&&r.crossing);
  assert.equal(r.walls,0);
 }
 assert.deepEqual(runs.map(r=>r.crossing.margin>=0),expected,line);
 if(line.includes('right'))assert.ok(runs[0].bank>runs[1].bank&&runs[1].bank>runs[2].bank);
 console.log(line);
 console.table(runs.map(r=>({mode:r.mode,ticks:r.crossing.ticks,offset:+r.crossing.offset.toFixed(2),
  margin:+r.crossing.margin.toFixed(2),kmh:Math.round(r.crossing.kmh),bank:Math.round(r.bank),walls:r.walls})));
}
