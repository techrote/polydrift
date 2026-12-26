import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {makeRace,step} from '../src/game/sim.js';
import {player,worldOf} from '../src/game/state.js';
import {freshDrift} from '../src/game/drift.js';
import {rocketBasin,NITRO,wrapAngle,ICE_SPEED_LIMITS} from '../src/game/ice-kart.js';
import {ocean,PLASMA_MODES} from '../src/game/plasma-ocean.js';

assert.ok(PLASMA_MODES.reduce((a,w)=>a+w[0],0)<.28);
for(let i=0;i<100;i++){
 const x=i*14.7,z=i*8.3,t=i*.13,e=1e-4, a=ocean(x,z,t);
 assert.ok(Math.abs((ocean(x+e,z,t).y-ocean(x-e,z,t).y)/(2*e)-a.dx)<1e-8);
 assert.ok(Math.abs((ocean(x,z+e,t).y-ocean(x,z-e,t).y)/(2*e)-a.dz)<1e-8);
}

for(const route of ['pass','coast','grand']){
 const s=makeRace({route,mode:'qual',seed:9}),c=player(s);
 s.route=rocketBasin(s.route);s.drift=freshDrift();s.lights=0;s.clock=360;c.s=0;c.x=0;c.speed=0;
 let peak=0,fast=0,veryFast=0,walls=0,jetDone=false,jetStart=-1,litTicks=0,jetPeak=0,i=0;
 for(;i<21000&&c.s<s.route.metres;i++){
  const v=c.speed,now=worldOf(s.route,c.s,c.x);
  const ahead=worldOf(s.route,c.s+Math.max(20,v*.58),0);
  const wish=Math.atan2(ahead.x-now.x,ahead.z-now.z);
  const heading=c.ice?Math.atan2(c.ice.vx,c.ice.vz):now.a;
  const err=wrapAngle(wish-heading),yaw=wrapAngle(wish-(c.ice?.heading??now.a));
  const steer=err*.75+yaw*.25-(c.ice?.omega??0)*.10;
  const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.2+25,0).a-now.a));
  const target=bend<.27?122:bend<.55?104:bend<.8?89:66;
  let mask=v>target+3?BTN.DOWN:v<target?BTN.UP:0;
  if(Math.abs(steer)>.048)mask|=steer>0?BTN.RIGHT:BTN.LEFT;
  if(v>=112&&bend<.23&&!jetDone){mask=(mask&~BTN.DOWN)|BTN.UP|NITRO;jetDone=true;jetStart=i;}
  // Nitro uses held input. Keep the button down for a two-second burst.
  if(jetStart>=0&&i<jetStart+120)mask=(mask&~BTN.DOWN)|BTN.UP|NITRO;
  step(s,mask);
  peak=Math.max(peak,c.speed);fast+=c.speed>=300/3.6;veryFast+=c.speed>=400/3.6;
  if(c.jet>0){litTicks++;jetPeak=Math.max(jetPeak,c.speed);}
  walls+=Number(s.events.some(e=>e.t==='wall'));
 }
 console.log(route,{seconds:(i/60).toFixed(1),peak:(peak*3.6).toFixed(1),pct300:Math.round(fast/i*100),pct400:Math.round(veryFast/i*100),walls,litTicks,jetKmh:(jetPeak*3.6).toFixed(1)});
 assert.ok(c.s>=s.route.metres,'full real lap');
 assert.ok(fast/i>.72&&veryFast/i>.36,'practical driving speeds over a complete lap');
 assert.ok(walls<=2,'no reliance on wall riding');
 assert.equal(litTicks,120,'two seconds of actual held boost');
 assert.ok(jetPeak>160&&peak<=ICE_SPEED_LIMITS.jet+.01,'real sustained jet burst approaches 600 km/h');
}
