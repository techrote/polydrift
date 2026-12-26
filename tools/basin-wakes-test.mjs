import assert from 'node:assert/strict';
import {plasmaWake} from '../src/render/mimir/electro-zone.js';
import {ocean} from '../src/game/plasma-ocean.js';
const state={route:{basinScale:3},drift:{},tick:35,alpha:.25};
const t=(state.tick+state.alpha)/60, pose={x:8,y:12+ocean(8,40,t).y,z:40,a:0,slope:0,bank:0,dish:0};
const racer={speed:38,jet:0,ice:{vx:0,vz:38}};
function draw(car,enabled=true,s=state,waves=true){
  const quads=[],g={visual:{wakes:enabled},waves,quad:(...q)=>quads.push(q)};
  plasmaWake(g,s,car,pose,0);
  assert.ok(!g.emissive && !g.stipple);
  return quads;
}
assert.deepEqual(draw(racer),[]);
assert.deepEqual(draw({...racer,ice:{vx:12,vz:36}},false),[]);
const right=draw({...racer,ice:{vx:12,vz:36}});
const left=draw({...racer,ice:{vx:-12,vz:36}});
assert.equal(right.length,28);
assert.equal(left.length,28);
const centre=(quad)=>quad.filter((_,i)=>i<12&&i%3===0).reduce((a,b)=>a+b,0)/4;
assert.ok(centre(right[13])<centre(right[27]));
assert.ok(centre(left[13])<centre(left[27]));
assert.ok(centre(right[13])<centre(left[13])-6);
assert.ok(centre(right[27])<centre(left[27])-6);
const jet=draw({...racer,jet:1});
assert.equal(jet.length,14);
assert.ok(Math.abs(centre(jet[0])-pose.x)<1e-6);
assert.ok(jet[0][2]>jet.at(-1)[2]+10);
for(const q of [...right,...left,...jet]){
  for(let i=0;i<12;i+=3){
    const lift=q[i+1]-12-ocean(q[i],q[i+2],t).y;
    assert.ok(lift>=.09&&lift<=.31);
  }
}
const flatOcean=draw({...racer,jet:1},true,state,false);
assert.equal(flatOcean.length,14);
for(const q of flatOcean)for(let i=1;i<12;i+=3)assert.ok(q[i]>12.1&&q[i]<12.30);
const flat=draw({...racer,jet:1},true, {...state,route:{},drift:null});
assert.equal(flat.length,64);
console.log(JSON.stringify({leftAndRightSlipQuads:28,jetQuads:14,classicQuads:64,sharedSurface:true,noStraightWake:true,toggleOff:true}));