import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf,ROUTES} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {rocketBasin,NITRO,wrapAngle} from '../src/game/ice-kart.js';
import {ocean} from '../src/game/plasma-ocean.js';
import {setRoadMode,roadRecordSuffix} from '../src/game/road-modes.js';

function newPractice(route,seed){
  assert.ok(Object.hasOwn(ROUTES,route),'unknown route must not silently fall back');
  const s=makeRace({route,mode:'qual',seed}), c=player(s);
  s.route=rocketBasin(s.route);s.drift=freshDrift();s.lights=0;s.clock=360;s.laps=1;
  c.s=0;c.x=0;c.speed=0;
  return {s,c};
}
function sample(s,c){
  const q=worldOf(s.route,c.s,c.x),w=ocean(q.x,q.z,s.tick/60);
  return {tick:s.tick,s:c.s,x:c.x,pose:[q.x,q.y,q.z,q.a],wave:w.y,dx:w.dx,dz:w.dz,
    speed:c.speed,yaw:c.yaw,roll:c.roll,pitch:c.icePitch,along:c.along,across:c.vx,jet:c.jet,
    dynamics:c.ice&&[c.ice.vx,c.ice.vz,c.ice.heading,c.ice.omega,c.ice.wheel,c.ice.brake,c.ice.boost,c.ice.charge,c.ice.jetLock],
    chain:s.drift.chain,banked:s.drift.banked,events:s.events.map(e=>e.t)};
}
function pilot(s,c,jetDone){
  const now=worldOf(s.route,c.s,c.x),v=c.speed, future=worldOf(s.route,c.s+Math.max(24,v*.61),0);
  const wish=Math.atan2(future.x-now.x,future.z-now.z);
  const yaw=wrapAngle(wish-(c.ice?.heading??now.a));
  const vector=wrapAngle(wish-(c.ice?Math.atan2(c.ice.vx,c.ice.vz):now.a));
  const steer=vector*.75+yaw*.25-(c.ice?.omega??0)*.10;
  const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.2+25,0).a-now.a));
  const target=bend<.27?118:bend<.55?99:bend<.8?85:64;
  let mask=v>target+3?BTN.DOWN:v<target?BTN.UP:0;
  if(Math.abs(steer)>.048)mask|=steer>0?BTN.RIGHT:BTN.LEFT;
  if(!jetDone&&c.s>s.route.metres*.14&&v>=106&&bend<.19)mask=(mask&~BTN.DOWN)|BTN.UP|NITRO;
  if(c.jet>0)mask=(mask&~BTN.DOWN)|BTN.UP;
  return mask;
}
function observe(route,seed){
  const {s,c}=newPractice(route,seed); const samples=[],masks=[];
  let jetStart=-1;
  for(let t=0,jetDone=false;t<4200;t++){
    let mask=pilot(s,c,jetDone);
    if(!jetDone&&(mask&NITRO))jetStart=t;
    // Match the two-second held input used by the Basin boost regression.
    if(jetStart>=0&&t<jetStart+120)mask=(mask&~BTN.DOWN)|BTN.UP|NITRO;
    jetDone||=!!(mask&NITRO);
    masks.push(mask);step(s,mask);samples.push(sample(s,c));
  }
  const out={},minProgress=s.route.metres*.12;
  for(const key of ['ordinary','boost']){
    const index=samples.findIndex((f,i)=>i>=80&&f.s>minProgress&&i+34<samples.length&&f.speed>=22&&f.wave>=.04&&
      f.wave>samples[i-1].wave&&f.wave>samples[i+1].wave&&
      f.wave>samples[i-3].wave+.0005&&f.wave>samples[i+3].wave+.0005&&
      (key==='boost'?f.jet>0&&samples[i+9].jet>0:f.jet===0&&!masks.slice(i,i+35).some(x=>x&NITRO))&&
      !samples.slice(i-16,i+35).some(f=>f.events.includes('wall')));
    assert.ok(index>=0,route+' natural '+key+' crest');
    out[key]={index,crest:samples[index],adjacent:[samples[index-3].wave,samples[index+3].wave],
      baselineTail:samples[index+30]};
  }
  return {masks,out};
}
function replay(route,seed,masks,arm,secondMode){
  const {s,c}=newPractice(route,seed), clears=[], roundtrip=[];
  let walls=0,nitros=0,prevBoost=Infinity,peakJump=0;
  for(let i=0;i<=arm.index+30;i++){
    step(s,masks[i]);
    const before=sample(s,c);
    if(i===arm.index)assert.deepEqual(before,arm.crest,'same actual pre-switch pose and measured wave');
    if(i>=arm.index){
      walls+=Number(before.events.includes('wall'));nitros+=Number(before.events.includes('nitro'));
      if(before.dynamics[6]>prevBoost)peakJump=Math.max(peakJump,before.dynamics[6]-prevBoost);
      prevBoost=before.dynamics[6];
    }
    if(secondMode&&(i===arm.index||i===arm.index+9)){
      const target=i===arm.index?secondMode:'ice';
      const oldSide=c.ice.roadCoefficients.side;
      assert.equal(setRoadMode(s,target),true);
      assert.deepEqual(sample(s,c),before,'switch must not alter any sampled driving/jet/score or wave state');
      assert.equal(c.ice.roadCoefficients.side,oldSide,'tyre coefficient must not snap');
      roundtrip.push({tick:s.tick,to:target,boostBefore:before.dynamics[6],chargeBefore:before.dynamics[7],sideBefore:oldSide});
      if(i===arm.index)clears.push({i,oldSide});
    }
    if(secondMode&&i===arm.index+1){
      const v=c.ice.roadCoefficients.side;
      assert.ok(v>clears[0].oldSide&&v<(secondMode==='grip'?4.65:3.10),'gain begins blending only on the following step');
    }
  }
  assert.equal(walls,0);assert.equal(peakJump,0);assert.equal(nitros,0);
  const tail=sample(s,c);
  if(secondMode){
    assert.equal(roadRecordSuffix(s.drift),'/arsenal');
    assert.deepEqual(s.drift.modeChanges,roundtrip.map((f,i)=>({tick:f.tick,from:i?secondMode:'ice',to:f.to})));
  }else{
    assert.deepEqual(tail,arm.baselineTail);
    assert.equal(roadRecordSuffix(s.drift),'');
  }
  return {switches:roundtrip,clearWindowTicks:31,tail};
}
const rows=[];
for(const route of ['pass','coast','grand'])for(const seed of [9,71]){
  const trace=observe(route,seed);
  for(const [kind,arm] of Object.entries(trace.out)){
    const arms=Object.fromEntries([['control',null],['grip','grip'],['slide','slide']]
      .map(([name,mid])=>[name,replay(route,seed,trace.masks,arm,mid)]));
    rows.push({route,seed,kind,...arm,arms});
  }
}
assert.equal(rows.length,12);
assert.equal(new Set(rows.filter(r=>r.seed===9&&r.kind==='ordinary').map(r=>JSON.stringify(r.crest.pose))).size,3,'route samples must be distinct');
console.log(JSON.stringify({nominalHz:60,route:['pass','coast','grand'],seeds:[9,71],crestDefinition:'local maximum of dynamic surface height sampled along driven route; not lift-off or absolute spatial crest',arms:36,switches:48,rows},null,2));
