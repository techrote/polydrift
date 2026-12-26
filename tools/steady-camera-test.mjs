import assert from 'node:assert/strict';
import {makeRace,step} from '../src/game/sim.js';
import {freshDrift} from '../src/game/drift.js';
import {player} from '../src/game/state.js';
import {BTN} from '../src/constants.js';
import {Renderer} from '../src/render/renderer.js';
import {ocean} from '../src/game/plasma-ocean.js';
import {ICE_SPEED_LIMITS,NITRO,rocketBasin} from '../src/game/ice-kart.js';
function launch(make,advance,playerOf,driftOf){
 const s=make({route:'pass',mode:'qual',seed:9}),p=playerOf(s);
 s.drift=driftOf();s.lights=0;s.clock=180;s.laps=1;p.s=0;p.x=0;p.speed=0;
 let peak=0,hit=0,one=0;
 for(let i=1;i<=400;i++){
  advance(s,BTN.UP);
  if(i===1)one=p.speed;
  if(!hit&&p.speed>=20)hit=i/60;
  peak=Math.max(peak,p.speed);
 }
 return {hit,one,peak};
}
const latest=launch(makeRace,step,player,freshDrift);
assert.ok(latest.one>.66&&latest.one<.74);
assert.ok(latest.hit<1);
const boosted=makeRace({route:'pass',mode:'qual',seed:9}),b=player(boosted);
boosted.drift=freshDrift();boosted.route=rocketBasin(boosted.route);boosted.lights=0;boosted.clock=180;b.s=0;b.x=0;b.speed=0;
while(b.speed<36.5&&boosted.tick<400)step(boosted,BTN.UP);
assert.ok(b.speed>36);
const preBoost=b.speed;let peak=b.speed;
for(let i=0;i<26;i++){step(boosted,BTN.UP|(i===0?NITRO:0));peak=Math.max(peak,b.speed);}
assert.ok(peak>preBoost+7&&peak<=ICE_SPEED_LIMITS.jet+.01);
console.log('early jet', {preBoost,peak});
if(process.env.POLY_BASELINE){
 const url=new URL(process.env.POLY_BASELINE);
 const old=await import(new URL('src/game/sim.js',url));
 const oPlayer=(await import(new URL('src/game/state.js',url))).player;
 const oDrift=(await import(new URL('src/game/drift.js',url))).freshDrift;
 const prior=launch(old.makeRace,old.step,oPlayer,oDrift);
 assert.ok(latest.one/prior.one>2.85&&latest.one/prior.one<3.15);
 console.log('old',prior);
}
const state=makeRace({route:'pass',mode:'qual',seed:9});
state.drift=freshDrift();state.alpha=0;state.shake=0;
const p=player(state);p.s=30;p.x=0;p.speed=0;p.vx=0;p.yaw=0;
const r=Object.create(Renderer.prototype);r.rt={w:740,h:448};
const measure=(tick,x,yaw,shake=0)=>{
 state.tick=tick;p.x=x;p.yaw=yaw;state.shake=shake;
 const c=r.follow(state,p);
 return [c.y,c.pitch,c.roll];
};
r.reset();
const center=measure(0,0,0);
for(const x of [-10,0,10]){
 r.reset();let settled;
 for(let i=0;i<420;i++)settled=measure(i,x,0);
 for(let i=420;i<480;i++){
  const b=measure(i,x,i*.01,.65);
  assert.ok(b.every((v,k)=>Math.abs(v-settled[k])<1e-7),'no wave, yaw or shake-driven vertical bounce at a fixed lateral position');
 }
 if(x)assert.ok(settled[0]>center[0]&&settled[0]-center[0]<=.29&&settled[1]>center[1]&&settled[1]-center[1]<=.0105,'wide positions only gain a very slight lift and tilt');
 else assert.deepEqual(settled,center);
}
assert.notEqual(ocean(10,13,0).y,ocean(10,13,2).y);
console.log('new',latest,'steady vertical framing at each fixed lateral offset; bounded wide-line lift and tilt');
