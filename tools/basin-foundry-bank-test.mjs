import assert from 'node:assert/strict';
import {makeRace,step} from '../src/game/sim.js';
import {worldOf,player} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse,wrapAngle,NITRO} from '../src/game/ice-kart.js';
import {riftCutCourse,foundryLead,relayLineOffset,startBasinRelay,stepBasinRelay,cleanRelayReference,RELAY} from '../src/game/basin-relay.js';
import {FOUNDRY_BANK,foundryBank,basinBank} from '../src/game/basin-bank.js';
import {BTN} from '../src/constants.js';
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
function drive(enabled,bankLine){
 const s=makeRace({route:'pass',mode:'qual',seed:9});
 s.route={...riftCutCourse(driftCourse(s.route,'basin')),basinFoundryBank:enabled};
 s.drift=freshDrift();s.laps=1;s.clock=360;s.lights=60;
 const c=player(s),run=s.basinRelay=startBasinRelay('foundry');c.s=RELAY.spawn;c.x=0;c.lap=0;
 assert.equal(c.speed,0);
 let maxHeight=0,bankTicks=0,brakeBankTicks=0,pre=0,post=0,maxX=0,trace=[];
 for(let i=0;i<8000&&!run.result;i++){
  const v=c.speed, now=worldOf(s.route,c.s,c.x),look=c.s+Math.max(22,v*.63);
  let bias=relayLineOffset(RELAY.gates[2].lanes[0],look);
  if(c.s<6810)bias=foundryLead(look,-1);
  if(c.s>=7370&&c.s<7720)bias=-5*Math.min(1,Math.max(0,(7720-c.s)/105));
  if(bankLine&&c.s>=7550&&c.s<7920){
   const amount=ease((look-7550)/140)*ease((7920-look)/115);
   bias=-19*amount;
  }
  const aim=worldOf(s.route,look,bias),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
    .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
  const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
  const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
  const target=c.s>=7650?60:c.s>=6430&&c.s<6720?Math.min(raw,79):raw;
  const jet=c.s<RELAY.spawn+195;
  const mask=(jet?NITRO:0)|(v<target?BTN.UP:0)|(v>target+3?BTN.DOWN:0)|(steer<-.048?BTN.LEFT:steer>.048?BTN.RIGHT:0);
  step(s,mask);
  if(run.greenTick===null&&s.lights<=0)run.greenTick=s.tick;
  stepBasinRelay(run,s.tick,c,s.drift.banked,s.events.some(e=>e.mine&&e.t==='wall'));
  const bank=basinBank(s.route,c.s,c.x);
  maxHeight=Math.max(maxHeight,bank.height);maxX=Math.max(maxX,-c.x);
  if(bank.deck>.1){++bankTicks;if(mask&BTN.DOWN)++brakeBankTicks;if(!pre)pre=c.speed;post=c.speed;}
  if(c.s>7480&&i%20===0)trace.push([i,c.s,c.x,c.speed,bank.height]);
 }
 assert.ok(run.result,JSON.stringify({s:c.s,x:c.x,run,trace}));
 const receipt={enabled,bankLine,maxHeight,bankTicks,brakeBankTicks,pre,post,maxX,gridSeconds:run.result.gridTicks/60,finish:c.s,x:c.x,walls:run.result.walls,misses:run.result.misses,runout:run.result.runout,points:run.result.points,clean:!!cleanRelayReference(run),trace:trace.slice(-25)};
 console.log(JSON.stringify(receipt));
 return receipt;
}
const a=drive(true,true),b=drive(false,true),c=drive(true,false),d=drive(false,false);
assert.equal(a.runout,'SERVICE GANTRY');assert.equal(a.walls,0);assert.equal(a.misses,0);assert.ok(a.bankTicks>20&&a.maxHeight>.7);
assert.equal(b.bankTicks,0);assert.equal(c.bankTicks,0);assert.equal(d.bankTicks,0);
for(const key of ['gridSeconds','finish','x','walls','misses','points'])assert.equal(c[key],d[key],key+' ordinary line unchanged');
assert.deepEqual(c.trace,d.trace,'ordinary route sampled state exact');
assert.ok(Math.abs(a.maxX-b.maxX)>.3,'actual outer bank alters lateral path relative to same line without bank');
const {from,crest,edge,to,inner,outer,height}=FOUNDRY_BANK;
for(const p of [[from,-19],[to,-19],[crest,inner],[crest,1]])assert.equal(foundryBank(...p).height,0);
assert.equal(foundryBank(crest,outer).height,height);
for(const [s,x] of [[from+20,-17],[edge+20,-17],[crest,-14]]){
 const e=.001,b=foundryBank(s,x);
 assert.ok(Math.abs(b.along-(foundryBank(s+e,x).height-foundryBank(s-e,x).height)/(2*e))<1e-6);
 assert.ok(Math.abs(b.across-(foundryBank(s,x+e).height-foundryBank(s,x-e).height)/(2*e))<1e-6);
}
console.log('Foundry optional bank native fixed-step routes and exact ordinary path passed');
