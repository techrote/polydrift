import assert from 'node:assert/strict';
import {CATCH,startCoastCatch,stepCoastCatch,gateMargin} from '../src/game/coast-catch.js';
import {makeRace} from '../src/game/sim.js';
import {worldOf} from '../src/game/state.js';
const route=makeRace({route:'coast',mode:'qual',seed:9}).route;
const step=(r,s,x,t,bank=0,wall=false,yaw=0,speed=60)=>stepCoastCatch(r,t,route,{s,x,speed,ice:{heading:worldOf(route,s,0).a+yaw}},bank,wall);
assert.equal(gateMargin(5,0),.5);
assert.ok(gateMargin(5,Math.PI/2)<0);
const r=startCoastCatch();
step(r,1402,10,0);step(r,1399,0,1);assert.equal(r.start,null);
step(r,1401,0,2,35);assert.equal(r.start,2);
step(r,1804,5,3,45);step(r,1806,7,4,60);assert.equal(r.gate.offset,6);assert.ok(r.gate.margin<0);
step(r,1884,0,5);step(r,1886,0,6,70);
assert.equal(r.result.cleared,false);assert.equal(r.result.points,35);
const q=startCoastCatch();step(q,1399,0,1);step(q,1401,0,2);
step(q,1804,0,100);step(q,1806,0,101);step(q,1884,0,102,0,true);step(q,1886,0,103,30);
assert.ok(q.gate.margin>0&&q.result.walls===1&&!q.result.cleared);
const z=startCoastCatch();step(z,1399,0,1);step(z,1430,0,2);assert.equal(z.start,null);
console.log('Coast Catch: oriented envelope, interpolation, forward gates, ordered finish, wall guard, separate points and fresh reset.');
const finishLine=(points,wall=false,existing=0)=>{
 const line=startCoastCatch();
 step(line,1399,0,0,existing);step(line,1401,0,1,existing);
 step(line,1804,0,2,existing);step(line,1806,0,3,existing);
 step(line,1884,0,4,existing+points,wall);step(line,1886,0,5,existing+points);
 return line.result;
};
assert.equal(finishLine(119).cleared,true);
assert.equal(finishLine(119).bankedLine,false);
assert.equal(finishLine(120).bankedLine,true);
assert.equal(finishLine(1000,true).bankedLine,false);
assert.equal(finishLine(0,false,500).bankedLine,false);

const apron=(x,speed,wall=false)=>{
 const q=startCoastCatch();
 for(const [s,dx,t] of [[1399,0,1],[1401,0,2],[1804,7,3],[1806,7,4],[1859,x,5],[1861,x,6],[1884,0,7],[1886,0,8]])
  step(q,s,dx,t,500,wall&&t===7,0,speed);
 return q.result;
};
assert.equal(apron(0,60).recovered,true);
assert.equal(apron(0,60).cleared,false);
assert.equal(apron(0,60).bankedLine,false);
assert.equal(apron(12,60).recovered,false);
assert.equal(apron(0,80).recovered,false);
assert.equal(apron(0,60,true).recovered,false);
