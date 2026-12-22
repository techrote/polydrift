import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {wrapAngle,classicWall} from '../src/game/ice-kart.js';

const round=(v,n=2)=>+v.toFixed(n);
const modes=['grip','slide','ice'];
const clamps=(v,a,b)=>Math.max(a,Math.min(b,v));
function line(route,s){
 const center=worldOf(route,s,0);
 return {center,max:classicWall(center.node)};
}
// Existing legal controls only. Preview upcoming curvature and brake before the
// narrow bend, rather than reacting to angle after the kart enters it.
function maskFor(s,c,scale=1,look=1){
 const {center,max}=line(s.route,c.s),v=c.speed;
 const seek=Math.max(7,v*.23)*look;
 const now=worldOf(s.route,c.s,c.x);
 const at=worldOf(s.route,c.s+seek,0);
 const aim=Math.atan2(at.x-now.x,at.z-now.z);
 let target=32;
 for(let d=0;d<=68;d+=4){
  const a=worldOf(s.route,c.s+d-4,0),b=worldOf(s.route,c.s+d+4,0);
  const q=Math.abs(wrapAngle(b.a-a.a))/8;
  if(q>.00005)target=Math.min(target,Math.sqrt(4.2/q+2*8*d));
 }
 target*=scale;
 target=Math.max(6.0,target);
 target*=1-.20*clamps((Math.abs(c.x)/Math.max(1,max)-.55)*2,0,1);
 const heading=c.ice?.heading??center.a,vangle=c.ice&&v>2?Math.atan2(c.ice.vx,c.ice.vz):heading;
 const err=.46*wrapAngle(aim-vangle)+.54*wrapAngle(aim-heading)-.18*(c.ice?.omega??0);
 let mask=v>target+1.20?BTN.DOWN:v<target?BTN.UP:0;
 if(Math.abs(err)>.035)mask|=err>0?BTN.RIGHT:BTN.LEFT;
 return {mask,target};
}
function run(route,mode,seed,scale,look){
 const s=makeRace({route,mode:'qual',seed}),c=player(s);
 s.drift=freshDrift();s.drift.initialHandling=s.drift.handling=mode;
 // Keep the exact existing classic route object instead of rocket-basin scale.
 s.lights=0;s.clock=360;s.laps=1;c.x=0;c.s=0;c.speed=0;
 let i=0,walls=0,last=0,distance=0,minClear=Infinity,peak=0,sum=0,maxBack=0;
 const collisions=[];
 for(;i<21600&&!s.finished&&distance<s.route.metres;i++){
  const {mask,target}=maskFor(s,c,scale,look);
  step(s,mask);
  let d=c.s-last;last=c.s;
  if(Math.abs(d)>s.route.metres*.5)d-=Math.sign(d)*s.route.metres;
  maxBack=Math.min(maxBack,d);
  distance+=d;
  const {max}=line(s.route,c.s);
  minClear=Math.min(minClear,max-Math.abs(c.x));
  peak=Math.max(peak,c.speed);sum+=Math.abs(c.x);
  const n=s.events.filter(e=>e.t==='wall'&&e.mine).length;
  if(n&&collisions.length<8)collisions.push({tick:s.tick,s:round(c.s),x:round(c.x),speed:round(c.speed*3.6),target:round(target*3.6)});
  walls+=n;
 }
 return {route,mode,seed,scale,look,complete:distance>=s.route.metres||!!s.finished,seconds:round(i/60),distance:round(distance),metres:s.route.metres,walls,peakKmh:round(peak*3.6,1),minClear:round(minClear),mae:round(sum/i),maxBack:round(maxBack,4),collisions};
}
if(process.argv.includes('--survey')){
 for(const m of modes)for(const scale of [.65,.80,.95,1.05])for(const look of [.8,1,1.25])console.log(JSON.stringify(run('monaco',m,9,scale,look)));
}else{
 const results=[];
 for(const route of ['monaco','spa','monza'])for(const m of modes)for(const seed of [9,71])results.push(run(route,m,seed,1.05,1.25));
 const sensitivity=run('monaco','ice',9,1.05,.80);
 console.log(JSON.stringify({results,sensitivity},null,2));
 assert.ok(results.every(x=>x.complete&&x.walls===0&&x.minClear>=3&&x.maxBack>=-.02),'classic native-layout wall-free run');
 assert.ok(sensitivity.walls>0,'inadequate preview makes the physical wall detection observable');
}
