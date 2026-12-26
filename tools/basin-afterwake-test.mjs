import assert from 'node:assert/strict';
import { BasinAfterwake } from '../src/render/mimir/basin-afterwake.js';
import { ocean } from '../src/game/plasma-ocean.js';

const makeState = () => ({route:{basinScale:3},drift:{},tick:0,alpha:0});
let s=makeState(), g={worldSky:true,waves:true,visual:{wakes:true},emissive:5,stipple:4};
let rows=[];
g.quad=(...q)=>rows.push(q);
const car={ice:{vx:0,vz:45},yaw:0,jet:0};
const wake=new BasinAfterwake();
function frame(tick,x,z,{jet=0,vx=0,vz=45,yaw=0}={}){
  s.tick=tick;
  Object.assign(car,{jet,yaw,ice:{vx,vz}});
  const p={x,z,y:7+ocean(x,z,tick/60).y,a:0};
  rows=[]; wake.draw(g,s,car,p);
  assert.equal(g.emissive,5);
  assert.equal(g.stipple,4);
  return rows;
}
for(let i=0;i<12;i+=3)assert.equal(frame(i,0,i).length,0);
for(let i=12;i<=27;i+=3)frame(i,(i-12)*.37,i,{jet:1});
assert.equal(rows.length,5);
const centres=q=>[(q[0]+q[3])/2,(q[2]+q[5])/2,(q[6]+q[9])/2,(q[8]+q[11])/2].map(x=>x.toFixed(8));
const path=rows.map(centres);
assert.ok(Number(path[0][0])<Number(path.at(-1)[0]));
const count=wake.points.length;
frame(27,100,100,{jet:1});
assert.equal(wake.points.length,count); // repeated draw or high-refresh frame
assert.deepEqual(rows.map(centres),path);
frame(30,10,30,{yaw:1.1,vx:Math.sin(1.1)*45,vz:Math.cos(1.1)*45}); // power off and nose rotates, trace doesn't pivot
assert.deepEqual(rows.map(centres),path);
for(const q of rows)for(let i=0;i<12;i+=3)
  assert.ok(Math.abs(q[i+1]-7-ocean(q[i],q[i+2],s.tick/60).y-.16)<1e-6);
for(let i=33;i<=90;i+=3)frame(i,10,i);
assert.equal(rows.length,0);
frame(93,10,93,{vx:-14,vz:38});
frame(96,9,96,{vx:-14,vz:38});
assert.equal(rows.length,1); // negative slip, no boost
g.waves=false;
frame(99,8,99,{vx:13,vz:38});
assert.equal(rows.length,2);
for(const q of rows)for(let i=1;i<12;i+=3)assert.ok(Math.abs(q[i]-7.16)<1e-6);
g.visual.wakes=false;
assert.equal(frame(102,7,102,{jet:1}).length,0);
assert.equal(wake.points.length,0);
g.visual.wakes=true;
assert.equal(frame(105,7,105,{jet:1}).length,0);
assert.equal(frame(108,7,108,{jet:1}).length,1);
assert.equal(frame(111,177,300,{jet:1}).length,1); // don't link a distant jump
s=makeState();
assert.equal(frame(0,60,60).length,0);
s.route.basinScale=0;
for(let i=3;i<12;i+=3)assert.equal(frame(i,0,i,{jet:1}).length,0);
s.route.basinScale=3;
g.worldSky=false;
for(let i=12;i<30;i+=3)assert.equal(frame(i,0,i,{jet:1}).length,0);
g.worldSky=true;
for(let i=30;i<330;i+=3)frame(i,0,i,{jet:1});
assert.ok(wake.points.length<=20&&rows.length<=19);
assert.equal(frame(0,0,0,{jet:1}).length,0); // rewind in existing state
console.log('afterwake: prior-world path, jet release, drift, surface, toggles, reset and budget OK');
