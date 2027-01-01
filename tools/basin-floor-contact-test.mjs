import assert from 'node:assert/strict';
import {Renderer} from '../src/render/renderer.js';
import {makeState,worldOf} from '../src/game/state.js';
import {driftCourse} from '../src/game/ice-kart.js';
import {ocean} from '../src/game/plasma-ocean.js';

const original=makeState({route:'pass'}).route;
const route=driftCourse(original,'basin');
const car={s:6210,x:2,along:74,speed:75,vx:-3};
const alpha=.62;
let trough=0, crest=0;
for(let tick=0;tick<600;tick+=3) {
  const state={route,drift:{},tick,alpha};
  const base=worldOf(route,car.s+car.along*alpha/60,car.x+car.vx*alpha/60);
  const height=ocean(base.x,base.z,(tick+alpha)/60).y;
  const flat=Renderer.prototype.at.call({rt:{}},state,car);
  const wavy=Renderer.prototype.at.call({rt:{basinFloorWaves:true}},state,car);
  assert.deepEqual(flat,base);
  assert.equal(wavy.y,base.y+height);
  assert.equal(wavy.x,flat.x);
  assert.equal(wavy.z,flat.z);
  crest=Math.max(crest,height);trough=Math.min(trough,height);
}
assert.ok(trough<-.07 && crest>.07);
const arcade={route:original,drift:null,tick:90,alpha};
assert.deepEqual(Renderer.prototype.at.call({rt:{}},arcade,car),
                 Renderer.prototype.at.call({rt:{basinFloorWaves:true}},arcade,car));
console.log(JSON.stringify({sampled:200,oldFallbackTroughMetres:trough,oldFallbackCrestMetres:crest,
  flatContactExact:true,webGPUWavePhaseUnchanged:true,arcadePoseUnchanged:true}));
