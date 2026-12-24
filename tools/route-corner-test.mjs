import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf,ROUTES} from '../src/game/state.js';
import {freshDrift,DRIFT} from '../src/game/drift.js';
import {driftCourse,NITRO,wrapAngle} from '../src/game/ice-kart.js';
import {setRoadMode} from '../src/game/road-modes.js';

const seed=(process.argv[2]===undefined?9:Number(process.argv[2]));
assert.ok(Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff,'optional unsigned 32-bit seed');
const fps=60,kmh=v=>v*3.6,round=(x,p=2)=>+x.toFixed(p);
const slip=c=>Math.abs(wrapAngle(Math.atan2(c.ice.vx,c.ice.vz)-c.ice.heading))*180/Math.PI;
function initial(route,mode,layout,seed){
 const s=makeRace({route,mode:'qual',seed}),c=player(s);
 s.route=driftCourse(s.route,layout,ROUTES[route].real);
 s.drift=freshDrift();s.drift.handling=s.drift.initialHandling=mode;
 s.lights=0;s.clock=360;s.laps=1;c.s=0;c.x=0;c.speed=0;
 return s;
}
function pilot(s,c,layout,jetDone){
 const v=c.speed,now=worldOf(s.route,c.s,c.x);
 const ahead=worldOf(s.route,c.s+Math.max(20,v*.58),0);
 const wish=Math.atan2(ahead.x-now.x,ahead.z-now.z);
 const err=wrapAngle(wish-(c.ice?Math.atan2(c.ice.vx,c.ice.vz):now.a));
 const yaw=wrapAngle(wish-(c.ice?.heading??now.a));
 const steer=err*.75+yaw*.25-(c.ice?.omega??0)*.10;
 const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.2+25,0).a-now.a));
 const bas=layout==='basin',target=(bend<.27?122:bend<.55?104:bend<.8?89:66)*(bas?1:.40);
 let mask=v>target+3?BTN.DOWN:v<target?BTN.UP:0;
 if(Math.abs(steer)>.048)mask|=steer>0?BTN.RIGHT:BTN.LEFT;
 if(bas&&v>=112&&bend<.23&&!jetDone)mask=(mask&~BTN.DOWN)|BTN.UP|NITRO;
 if(c.jet>0)mask=(mask&~BTN.DOWN)|BTN.UP;
 return {mask,bend,signedTurn:wrapAngle(worldOf(s.route,c.s+v*.72+17,0).a-now.a)};
}
function fullLap(route,mode,layout,seed,strategy){
 const s=initial(route,mode,layout,seed), c=player(s);
 let i=0,peak=0,fast=0,jetDone=false,walls=0,error=0,peakX=0,jetPeak=0,unwrapped=0,maxS=0,jetStart=-1;
 for(;i<21590&&!s.finished&&unwrapped<s.route.metres;i++){
  let {mask,bend}=pilot(s,c,layout,jetDone);
  if(!jetDone&&(mask&NITRO))jetStart=i;
  // Match the two-second held input used by the Basin boost regression.
  if(jetStart>=0&&i<jetStart+120)mask=(mask&~BTN.DOWN)|BTN.UP|NITRO;
  if(strategy)strategy(s,c,bend);
  jetDone||=!!(mask&NITRO);
  const before=c.s; step(s,mask);
  const d=c.s-before;
  unwrapped+=Math.abs(d)>s.route.metres*.5?d-Math.sign(d)*s.route.metres:d;
  maxS=Math.max(maxS,unwrapped); if(maxS-unwrapped>240)break;
  peak=Math.max(peak,c.speed); error+=Math.abs(c.x);peakX=Math.max(peakX,Math.abs(c.x));
  if(c.speed>=300/3.6)fast++;
  if(c.jet>0)jetPeak=Math.max(jetPeak,c.speed);
  walls+=s.events.filter(e=>e.t==='wall'&&e.mine).length;
 }
 return {complete:unwrapped>=s.route.metres||!!s.finished,progress:round(unwrapped),metres:s.route.metres,seconds:round(i/fps),peak:round(kmh(peak),1),pct300:round(fast/i*100,1),mae:round(error/i),peakX:round(peakX),walls,jetPeak:round(kmh(jetPeak),1),changes:s.drift.modeChanges?.length??0};
}
// Find a sustained mid-course bend from the actual route, not a synthetic pulse
// or a guessed track landmark. Both detection and controller are mode-blind.
function findCorner(route){
 let peak=-1,out;
 for(let at=route.metres*.12;at<route.metres*.84;at+=4){
  const a=worldOf(route,at-36,0).a,b=worldOf(route,at,0).a,c=worldOf(route,at+36,0).a;
  const j=wrapAngle(b-a),k=wrapAngle(c-b);
  if(Math.sign(j)!==Math.sign(k))continue;
  const strength=Math.min(Math.abs(j),Math.abs(k))*.9+Math.abs(j+k)*.2;
  if(strength>peak){peak=strength;out={at:round(at),dir:Math.sign(j+k),angle:round((j+k)*180/Math.PI,1)};}
 }
 return out;
}
function corner(route,mode,seed,variant='matched'){
 const s=initial(route,'ice','basin',seed),c=player(s);
 const geo=findCorner(s.route),start=geo.at-100,end=geo.at+105;
 let pre=0;
 for(;c.s<start&&pre<17200;pre++)step(s,pilot(s,c,'basin',true).mask);
 assert.ok(c.s>=start, 'real driven corner approach');
 const entry=[s.tick,c.s,c.x,c.speed,c.ice.vx,c.ice.vz,c.ice.heading,c.ice.omega,c.ice.boost,c.ice.charge];
 const switchTo=m=>{
  const snap=JSON.stringify([c.s,c.x,c.speed,c.ice.vx,c.ice.vz,c.ice.heading,c.ice.omega,c.ice.boost,c.ice.charge,s.drift.banked,s.drift.chain]);
  if(s.drift.handling!==m)assert.equal(setRoadMode(s,m),true);
  assert.equal(JSON.stringify([c.s,c.x,c.speed,c.ice.vx,c.ice.vz,c.ice.heading,c.ice.omega,c.ice.boost,c.ice.charge,s.drift.banked,s.drift.chain]),snap,'switch cannot inject outcome');
 };
 switchTo(mode==='mixed'?'slide':mode);
 let i=0,peakSlip=0,sustained=0,yaw=0,walls=0,err=0,apex,lastHigh=null,switchedOut=false;
 const useBrake=variant==='pulse',takeExit=variant==='early'?geo.at-30:geo.at+9;
 for(;i<480&&c.s<end;i++){
  let {mask}=pilot(s,c,'basin',true);
  if(useBrake&&c.s>geo.at-70&&c.s<geo.at-57)mask=(mask&~BTN.UP)|BTN.DOWN|DRIFT|(geo.dir>0?BTN.RIGHT:BTN.LEFT);
  if(mode==='mixed'&&!switchedOut&&c.s>=takeExit){switchTo('grip');switchedOut=true;}
  step(s,mask);
  const a=slip(c);peakSlip=Math.max(peakSlip,a);
  if(!apex&&c.s>=geo.at)apex={kmh:round(kmh(c.speed),1),x:round(c.x),slip:round(a,1)};
  if(a>=8)lastHigh=i;
  if(a>=12)sustained++;
  yaw=Math.max(yaw,Math.abs(c.ice.omega));err+=Math.abs(c.x);
  walls+=s.events.filter(e=>e.t==='wall'&&e.mine).length;
 }
 return {geo,entry,exit:c.s>=end,seconds:round(i/fps),speed:round(kmh(c.speed),1),apex,peakSlip:round(peakSlip,1),slipSeconds:round(sustained/fps),peakYaw:round(yaw),lastHighSeconds:lastHigh===null?null:round((lastHigh+1)/fps),mae:round(err/i),walls,changes:s.drift.modeChanges??[]};
}
const results={seed,laps:{},corners:{}};
for(const [route,layout] of [['pass','basin'],['coast','basin'],['grand','basin'],['monaco','classic']]){
 results.laps[route]={};
 for(const mode of ['grip','slide','ice','mixed']){
  const mixed=(s,c,bend)=>{
   const want=bend>.68?'slide':bend>.34?'grip':'ice';
   if(want!==s.drift.handling&&s.tick-(s.drift.modeChanges?.at(-1)?.tick??-100)>30)setRoadMode(s,want);
  };
  results.laps[route][mode]=fullLap(route,mode==='mixed'?'ice':mode,layout,seed,mode==='mixed'?mixed:null);
 }
}
for(const route of ['pass','coast','grand']){
 results.corners[route]={};
 for(const variant of ['matched','pulse','early']){
  const arms=Object.fromEntries(['grip','slide','ice','mixed'].map(m=>[m,corner(route,m,seed,variant)]));
  for(const m of Object.keys(arms))assert.deepEqual(arms[m].entry,arms.ice.entry,'same live entry snapshot');
  results.corners[route][variant]=arms;
 }
}
for(const route of ['pass','coast','grand']){
 for(const lap of Object.values(results.laps[route])){
  assert.ok(lap.complete&&lap.walls===0,'all basin modes finish without walls');
  assert.ok(lap.pct300>90&&lap.jetPeak>599&&lap.peak<=600.1,'all basin modes retain full jet and cruising speed');
 }
 for(const arms of Object.values(results.corners[route])){
  for(const a of Object.values(arms))assert.ok(a.exit&&a.walls===0,'driven route corner exits cleanly');
  assert.equal(arms.ice.changes.length,0);
  assert.deepEqual(arms.mixed.changes.map(({from,to})=>[from,to]),[['ice','slide'],['slide','grip']]);
 }
}
if(seed===9){
 const pass=results.corners.pass.matched,grand=results.corners.grand.early;
 const bestSingles=(arms,k,max=false)=>Math[max?'max':'min'](...['ice','grip','slide'].map(m=>arms[m][k]));
 assert.ok(pass.mixed.speed>bestSingles(pass,'speed',true)+3&&pass.mixed.mae<bestSingles(pass,'mae'));
 assert.ok(grand.mixed.seconds<bestSingles(grand,'seconds')&&grand.mixed.speed>bestSingles(grand,'speed',true)+3);
}
console.log(JSON.stringify(results,null,2));
