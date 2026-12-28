import assert from 'node:assert/strict';
import {RELAY,RIFT_CUT,riftCutCourse,relayHUD,startBasinRelay} from '../src/game/basin-relay.js';
import {basinHalf,driftCourse,iceStep,freshIceKart,NITRO} from '../src/game/ice-kart.js';
import {makeState,nodeAt,worldOf} from '../src/game/state.js';
import {BTN} from '../src/constants.js';
import {RIFT_CATCH,riftCatchAt,riftCatchBounds} from '../src/game/basin-current.js';
import {freshDrift} from '../src/game/drift.js';

const open=driftCourse(makeState({route:'pass'}).route,'basin');
const cut=riftCutCourse(open);
const n=(route,s)=>route.nodes[nodeAt(route,s).i];
const half=(route,s)=>basinHalf(n(route,s),route);
assert.equal(riftCutCourse(cut),cut);
assert.equal(cut.metres,open.metres);
assert.equal(cut.nodes.length,open.nodes.length);
assert.equal(half(cut,RELAY.spawn),half(open,RELAY.spawn));
assert.equal(half(cut,RELAY.gates[2].at),RIFT_CUT.half);
assert.ok(half(open,RELAY.gates[2].at)>RIFT_CUT.half+5);
assert.ok(RELAY.gates[2].lanes.every(l=>Math.max(-l.lo,l.hi)<RIFT_CUT.half-1));
assert.equal(half(cut,7820),half(open,7820));
assert.deepEqual(worldOf(cut,7365,12),{...worldOf(open,7365,12),node:n(cut,7365)});
let last=half(cut,RIFT_CUT.from);
for(let s=RIFT_CUT.from+open.seg;s<=RIFT_CUT.to+open.seg;s+=open.seg){
  const here=half(cut,s);
  assert.ok(Math.abs(here-last)<25,'boundary must taper over several segments');
  last=here;
}
// Direct contact fixture: the exact same pose is inside Open Basin and collides with Rift Cut.
for(const route of [open,cut]){
  const state=makeState({route:'pass'});state.route=route;state.drift=freshDrift();
  const c=state.cars[0], heading=worldOf(route,7340,23.1).a;
  Object.assign(c,{s:7340,x:23.1,speed:43,ice:freshIceKart(heading,43)});
  c.ice.vx+=17*Math.cos(heading);c.ice.vz-=17*Math.sin(heading);
  iceStep(state,c,0,1/60);
  assert.equal(state.events.some(e=>e.t==='wall'),route===cut);
}
assert.match(relayHUD({...startBasinRelay('rift-cut'),splits:[1,2]},7120),/SET YOUR LINE EARLY/);
console.log('Rift Cut tapers, retains both gates and causes actual wall contact only on the new geometry');
// Equal injected slip over the same position, comparing each deck against Rift Cut.
function slipAfter(variant,x,s=7210){
  const state=makeState({route:'pass'});
  state.route=cut;state.drift=freshDrift();state.basinRelay=startBasinRelay(variant);
  const c=state.cars[0],a=worldOf(cut,s,x).a;
  Object.assign(c,{s,x,speed:43,ice:freshIceKart(a,43)});
  c.ice.vx+=9*Math.cos(a);c.ice.vz-=9*Math.sin(a);
  iceStep(state,c,0,1/60);
  return Math.abs(c.ice.vx*Math.cos(c.ice.heading)-c.ice.vz*Math.sin(c.ice.heading));
}
assert.ok(slipAfter('rift-tide',-10)<slipAfter('rift-cut',-10),'ribbed deck should eat more slip');
assert.ok(slipAfter('rift-tide',10)>slipAfter('rift-cut',10),'glazed deck should retain more slip');
assert.equal(slipAfter('rift-tide',0),slipAfter('rift-cut',0),'centre strip remains unchanged');
assert.equal(slipAfter('rift-tide',-10,7040),slipAfter('rift-cut',-10,7040),'outside deck remains unchanged');

// Identical brake/jet inputs outside the catch retain the old tide handling.
function catchProbe(variant,s,x,mask){
  const state=makeState({route:'pass'});state.route=cut;state.drift=freshDrift();state.basinRelay=startBasinRelay(variant);
  const c=state.cars[0],a=worldOf(cut,s,x).a;
  Object.assign(c,{s,x,speed:82,ice:freshIceKart(a,82)});
  c.ice.vx+=10*Math.cos(a);c.ice.vz-=10*Math.sin(a);
  iceStep(state,c,mask,1/60);
  return {speed:c.speed,slip:Math.abs(c.ice.vx*Math.cos(c.ice.heading)-c.ice.vz*Math.sin(c.ice.heading)),charge:c.ice.charge};
}
const catchS=7745,[catchL,catchR]=riftCatchBounds(catchS),catchX=(catchL+catchR)/2;
assert.ok(riftCatchBounds(RIFT_CATCH.from)[0]>riftCatchBounds(RIFT_CATCH.to)[0],'strip guides inward after the island');
assert.equal(riftCatchAt(catchS,catchL),0);
assert.equal(riftCatchAt(catchS,catchR),0);
assert.equal(riftCatchAt(7640,catchX),0);
assert.equal(riftCatchAt(catchS,catchX),1);
const ribbed=catchProbe('rift-tide',catchS,catchX,BTN.DOWN);
const plain=catchProbe('tidal-reach',catchS,catchX,BTN.DOWN);
assert.ok(ribbed.speed<plain.speed-.22 && ribbed.slip<plain.slip-.06,JSON.stringify({ribbed,plain}));
for(const mask of [0,BTN.UP,BTN.DOWN|NITRO])assert.deepEqual(catchProbe('rift-tide',catchS,catchX,mask),catchProbe('tidal-reach',catchS,catchX,mask));
for(const [s,x] of [[catchS,-5],[7640,catchX],[7840,catchX]])assert.deepEqual(catchProbe('rift-tide',s,x,BTN.DOWN),catchProbe('tidal-reach',s,x,BTN.DOWN));
console.log('Rift catch strip: same-pose 82 m/s entry, brake only:',JSON.stringify({ribbed,plain}));
