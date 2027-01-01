import assert from 'node:assert/strict';
import {Renderer} from '../src/render/renderer.js';
import {buildRoute} from '../src/game/route.js';
import {rocketBasin} from '../src/game/ice-kart.js';
import {worldOf} from '../src/game/state.js';

// Exercise the actual HUD drawing method without needing a GL context.
const draw=Object.create(Renderer.prototype);
const calls=[];
draw.hudLayer={panel(){},rect(...a){calls.push(a)}};
const classic=buildRoute('coast'), basin=rocketBasin(classic);
const p={s:720,x:2,ice:{heading:0}};
const mark={route:'coast',s:2900,x:-18};
const state={cars:[p],route:basin,freeBasin:true,tick:0,basinMark:mark};
const before=JSON.stringify(state);
const classicMap=draw.map(classic);
const basinMap=draw.map(basin);
assert.notEqual(basinMap,classicMap,'Classic and Basin geometry must not share cached projection');
assert.equal(draw.map(basin),basinMap);
const mapPoint=(s,x)=>{const w=worldOf(basin,s,x);return basinMap.place(w.x,w.z)};
const [mx,my]=mapPoint(mark.s,mark.x);
const [px,py]=mapPoint(p.s,p.x);
const local=(x,y,w=1,h=1)=>calls.find(c=>c[0]===x+4&&c[1]===y+26&&c[2]===w&&c[3]===h);
draw.drawMap(state,p,4,26);
const pin=local(mx,my-3), pose=local(px-1,py-1,3,3);
assert.ok(pin&&pose&&local(px,py-5),'Visible pin and a north-pointing car glyph');
assert.notEqual(pin[4],pose[4],'Pin and car use different colours');
assert.equal(JSON.stringify(state),before,'Drawing does not mutate the run');
calls.length=0;
p.ice.heading=Math.PI/2;
draw.drawMap(state,p,4,26);
assert.ok(local(px+5,py),'Hull heading, not course heading, controls the glyph');
for(const noMark of [null,{...mark,route:'pass'}]){
  calls.length=0;
  draw.drawMap({...state,basinMark:noMark},p,4,26);
  assert.ok(!calls.some(c=>c[4]===pin[4]),'No pin for a cleared or foreign route mark');
}
calls.length=0;
draw.drawMap({...state,basinMark:{...mark,s:1600}},p,4,26);
assert.ok(calls.some(c=>c[4]===pin[4]),'A pin near the panel edge still appears');
assert.ok(calls.filter(c=>c[4]===pin[4]).every(c=>c[0]>4&&c[0]<65&&c[1]>26&&c[1]<77),'Edge pin stays inside the panel');
calls.length=0;
draw.drawMap({...state,freeBasin:false},p,4,26);
assert.ok(!calls.some(c=>c[4]===pin[4]),'Ranked map never shows practice markers');
console.log('Free Basin projection, live heading, mark placement, clear/foreign/ranked and immutable state passed.');
