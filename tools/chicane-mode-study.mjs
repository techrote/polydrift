import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { freshDrift } from '../src/game/drift.js';
import { basinHalf, rocketBasin, wrapAngle } from '../src/game/ice-kart.js';
import { setRoadMode, roadRecordSuffix } from '../src/game/road-modes.js';
import { makeRace, step } from '../src/game/sim.js';
import { nodeAt, player, worldOf } from '../src/game/state.js';

const rad = Math.PI/180;
const rounded = (n, d = 2) => +n.toFixed(d);
const metrics = (s, c) => [s.tick,c.s,c.x,c.speed,c.ice.heading,c.ice.omega,c.ice.vx,c.ice.vz,
  c.ice.wheel,c.ice.brake,c.ice.charge,c.ice.boost,s.drift.banked,s.drift.chain];
const limit = (route, dist) => {
  const {i,t} = nodeAt(route,dist);
  return (1-t)*basinHalf(route.nodes[i],route)+t*basinHalf(route.nodes[(i+1)%route.nodes.length],route)-.95;
};

// Find two opposite signed bends in the shipped circuit, not a synthetic steering pulse.
function chicane(route) {
  let best;
  const a = s => worldOf(route,s,0).a;
  for (let pivot=450; pivot<route.metres-430; pivot+=5) {
    for (const span of [75,120,175,240,320]) {
      const first = wrapAngle(a(pivot)-a(pivot-span));
      const second = wrapAngle(a(pivot+span)-a(pivot));
      if (first*second>=0 || Math.min(Math.abs(first),Math.abs(second))<12*rad) continue;
      const weight = 2*Math.min(Math.abs(first),Math.abs(second))-Math.abs(first+second)*.35;
      if (!best || weight>best.weight) best = { pivot,span,first,second,weight };
    }
  }
  assert.ok(best,'expected two opposite corners on the real circuit');
  return best;
}

function drive(s,c,pace) {
  const now=worldOf(s.route,c.s,c.x),v=c.speed;
  const aim=worldOf(s.route,c.s+Math.max(22,v*.63),0);
  const targetHeading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const courseError=wrapAngle(targetHeading-(c.ice?Math.atan2(c.ice.vx,c.ice.vz):now.a));
  const yawError=wrapAngle(targetHeading-(c.ice?.heading??now.a));
  const steer=courseError*.75+yawError*.25-(c.ice?.omega??0)*.10;
  const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
  const target=(bend<.27?122:bend<.55?104:bend<.8?89:66)*pace;
  let mask=v>target+3?BTN.DOWN:v<target?BTN.UP:0;
  if(Math.abs(steer)>.048) mask|=steer>0?BTN.RIGHT:BTN.LEFT;
  return mask;
}

function arm(id, config, pace) {
  const s=makeRace({route:id,mode:'qual',seed:9});
  const c=player(s);
  s.route=rocketBasin(s.route);
  s.drift=freshDrift();
  s.lights=0;s.clock=360;s.laps=1;c.s=0;c.lap=0;c.x=0;
  const g=chicane(s.route), start=g.pivot-g.span-80, end=g.pivot+g.span+75;
  for(let t=0;c.s<start&&!s.finished&&!s.over&&t<15000;t++)step(s,drive(s,c,.75));
  assert.ok(c.s>=start&&c.s<start+10,'sector entered by driving forward from the grid');
  const before=metrics(s,c), beforeTicks=s.tick, beforeBank=s.drift.banked;
  function pick(mode) {
    if(s.drift.handling===mode)return;
    const previous=metrics(s,c);
    assert.equal(setRoadMode(s,mode),true);
    assert.deepEqual(metrics(s,c),previous,'the switch itself cannot change car pose, momentum, fuel, or score');
  }
  pick(config[1]);
  let ticks=0,walls=0,clamps=0,margin=Infinity,peakSlip=0,minSpeed=Infinity,pivotSpeed=null;
  for(;!s.finished&&!s.over&&ticks<1800&&c.s<end;ticks++) {
    if(c.s>=g.pivot&&pivotSpeed===null){
      pivotSpeed=c.speed*3.6;
      pick(config[2]);
    }
    step(s,drive(s,c,pace));
    walls+=s.events.filter(x=>x.mine&&x.t==='wall').length;
    const clearance=limit(s.route,c.s)-Math.abs(c.x);
    margin=Math.min(margin,clearance);
    clamps+=Number(clearance<.00001);
    peakSlip=Math.max(peakSlip,s.drift.angle);
    minSpeed=Math.min(minSpeed,c.speed*3.6);
  }
  assert.equal(s.tick-beforeTicks,ticks);
  assert.equal(c.ice.charge,before[10],'no boost was requested');
  return {route:id, pace, profile:config[0], pivot:g.pivot, span:g.span,
    turns:[rounded(g.first/rad,1),rounded(g.second/rad,1)],
    start:rounded(start),end:rounded(end),entry:before, entryKmh:rounded(before[3]*3.6,1),
    complete:c.s>=end, sectorTicks:ticks, walls, clampTicks:clamps, margin:rounded(margin,3),
    progress:rounded(c.s), banked:rounded(s.drift.banked-beforeBank), peakSlip:rounded(peakSlip,1),
    pivotKmh:pivotSpeed===null?null:rounded(pivotSpeed,1), minimumKmh:rounded(minSpeed,1),
    exitKmh:rounded(c.speed*3.6,1), recordSuffix:roadRecordSuffix(s.drift), switches:s.drift.modeChanges};
}
const configs=[['hold Ice','ice','ice'],['Grip from entry','grip','grip'],['Slide from entry','slide','slide'],
  ['Slide then Grip','slide','grip'],['Ice then Grip','ice','grip']];
const outcomes=[];
for(const route of ['pass','coast','grand']) {
  for(const pace of [.85,1]) {
    const rows=configs.map(profile=>arm(route,profile,pace));
    for(const row of rows)assert.deepEqual(row.entry,rows[0].entry,'exact same approach state for all arms');
    for(const row of rows.filter(r=>r.switches.length))assert.equal(row.recordSuffix,'/arsenal');
    outcomes.push(...rows);
  }
}
console.log(JSON.stringify({seed:9,units:'route metres, 60 Hz ticks, km/h, degrees',outcomes},null,2));
