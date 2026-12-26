import assert from 'node:assert/strict';
import {newLinkedBanks,observeLinkedBanks,linkedBankCue} from '../src/game/linked-banks.js';
import { BTN } from '../src/constants.js';
import { DRIFT, freshDrift } from '../src/game/drift.js';
import { makeRace, step } from '../src/game/sim.js';
import { player, nodeAt, worldOf } from '../src/game/state.js';
import { NITRO, rocketBasin, basinHalf } from '../src/game/ice-kart.js';

function entry(mode){
 const s=makeRace({route:'pass',mode:'qual',seed:9}); s.route=rocketBasin(s.route);
 s.drift=freshDrift(); s.drift.handling=s.drift.initialHandling=mode;s.drift.driftPractice=mode==='drift';
 s.lights=0;s.clock=360;s.laps=1;
 const c=player(s); c.s=0;c.x=0;c.speed=0;
 for(let i=0;i<130&&c.speed<17.25;i++)step(s,BTN.UP);
 assert.ok(c.speed>=17.25&&!c.done&&c.ice.boost===0);return s;
}
function slip(c){
 const {vx,vz,heading}=c.ice;return Math.atan2(vx*Math.cos(heading)-vz*Math.sin(heading),vx*Math.sin(heading)+vz*Math.cos(heading))*180/Math.PI;
}
function margin(s,c){
 const {i,t}=nodeAt(s.route,c.s);
 return (1-t)*basinHalf(worldOf(s.route,c.s,c.x).node,s.route)+t*basinHalf(s.route.nodes[(i+1)%s.route.nodes.length],s.route)-.95-Math.abs(c.x);
}
const nominal=19, centers=[48,60,72,84], offsets=[-4,-2,0,2,4];
function run(mode,left,jet,center,offset){
 const s=entry(mode),c=player(s),tick=s.tick,origin=c.s,e=[];
 const turn=left?BTN.LEFT:BTN.RIGHT, opp=left?BTN.RIGHT:BTN.LEFT;
 const second=center+offset,release=second+nominal;
 let m=Infinity, contact=0, first=0,next=0, lit=false;
 const prefix=[],banks=[], recovery=[], link=newLinkedBanks();
 for(let i=0;i<release+75;i++){
  const mask=i<19?(turn|BTN.DOWN|DRIFT):i<37?(opp|BTN.UP):i<second?BTN.UP:
   i<release?(opp|BTN.DOWN|DRIFT):i<release+18?(turn|BTN.UP|(i===release&&jet?NITRO:0)):BTN.UP;
  const old=s.drift.banked;step(s,mask);assert.equal(s.tick,tick+i+1);
  observeLinkedBanks(link,s.tick,c,s.drift,s.events);
  const a=slip(c), clear=margin(s,c);
  if(i<44)prefix.push([s.tick,c.s,c.x,c.speed,c.ice.heading,c.ice.omega,c.ice.vx,c.ice.vz,s.drift.banked,s.drift.chain]);
  if(i<39&&Math.abs(a)>Math.abs(first))first=a;
  if(i>=second&&i<release+19&&Math.abs(a)>Math.abs(next))next=a;
  if(i>=release)recovery.push(Math.abs(a));
  if(s.drift.banked>old)banks.push([i,s.drift.banked-old]);
  m=Math.min(m,clear);
  if(s.events.some(x=>x.mine&&['wall','touch','spin'].includes(x.t)))contact++;
  lit ||= c.ice.boost>0;
 }
 assert.equal(lit,jet,'boost treatment actually ignited');
 const firstBank=banks.find(x=>x[0]<second),nextBank=banks.find(x=>x[0]>=release);
 const recovered=recovery.slice(-15).every(a=>a<12);
 return {mode,left,jet,center,offset,second,first,next,minClear:m,contact,lit,banks,advance:c.s-origin,speed:c.speed,recovered,prefix,links:link.links,
   pass:!!(firstBank&&nextBank&&first*next<0&&Math.abs(first)>30&&Math.abs(next)>30&&m>.02&&!contact&&recovered)};
}
const rows=[];
for(const mode of ['drift','slide','ice'])for(const left of [true,false]){
 let ref;
 for(const jet of [false,true])for(const center of centers)for(const offset of offsets){
  const row=run(mode,left,jet,center,offset);if(ref)assert.deepEqual(row.prefix,ref);else ref=row.prefix;
  delete row.prefix;rows.push(row);
 }
}
const demonstrated=rows.filter(r=>r.mode==='drift'&&r.center===84&&r.offset===0&&!r.jet);
assert.equal(demonstrated.length,2);
assert.ok(demonstrated.every(r=>r.links===1),'the two representative mirrored passes link two real banks');
const met=newLinkedBanks(), car={spinT:0,outside:0,ice:{vx:12,vz:20,heading:0}};
const observe=(tick,banked,chain,events=[])=>observeLinkedBanks(met,tick,car,{banked,chain},events);
observe(1,0,10);observe(2,10,0);
assert.equal(linkedBankCue(met,2),'BANK THE OTHER WAY');
observe(3,10,5);observe(4,15,0);assert.equal(met.links,0,'same-direction banks do not link');
car.ice.vx=-12;observe(5,15,5);observe(6,15,0,[{mine:true,t:'wall'}]);
observe(7,15,5);observe(8,20,0);assert.equal(met.links,0,'wall contact breaks the sequence');
car.ice.vx=12;observe(489,20,5);observe(490,25,0);assert.equal(met.links,0,'old banks expire');
const summary={};
for(const r of rows){const k=r.mode+(r.jet?'/jet':'/plain');const a=summary[k]??=( {arms:0,pass:0,mirrored:0,left:0,right:0,opposite:0,recovered:0,noContact:0,twoBanks:0} );a.arms++;a.pass+=Number(r.pass);a[r.left?'left':'right']+=Number(r.pass);a.opposite+=Number(r.first*r.next<0&&Math.min(Math.abs(r.first),Math.abs(r.next))>30);a.recovered+=Number(r.recovered);a.noContact+=Number(r.contact===0&&r.minClear>.02);a.twoBanks+=Number(r.banks.some(b=>b[0]<r.second)&&r.banks.some(b=>b[0]>=r.second+nominal));if(r.left&&r.pass&&rows.some(x=>!x.left&&x.pass&&x.mode===r.mode&&x.jet===r.jet&&x.center===r.center&&x.offset===r.offset))a.mirrored++;}
console.log(JSON.stringify({qualificationReference:'23fd5f9cac09683579675e704b000601fd41e4ef',count:rows.length,criterion:'two discrete banks separated by phase; opposite signed >30-degree slips, no contact and positive clearance, 15 ticks recovered under 12deg',summary,rows},null,2));
