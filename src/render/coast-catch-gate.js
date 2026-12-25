import {CATCH} from '../game/coast-catch.js';
import {worldOf} from '../game/state.js';
import {md} from './colour.js';

const BASE=md(27,36,48), AMBER=md(255,171,53), MINT=md(100,255,210), RED=md(255,83,125);
function face(g,r,c,...points){
 const coords=points.flatMap(([s,x,h])=>{const p=worldOf(r,s,x,h);return [p.x,p.y,p.z]});
 g.quad(...coords,c);
}
function box(g,r,s,l,w,h,depth,low,ink){
 const a=s-depth/2,b=s+depth/2,q=l+w,x=l;
 face(g,r,ink,[a,x,low],[a,q,low],[a,q,h],[a,x,h]);
 face(g,r,ink,[b,q,low],[b,x,low],[b,x,h],[b,q,h]);
 face(g,r,ink,[b,x,low],[a,x,low],[a,x,h],[b,x,h]);
 face(g,r,ink,[a,q,low],[b,q,low],[b,q,h],[a,q,h]);
 face(g,r,ink,[a,x,h],[a,q,h],[b,q,h],[b,x,h]);
}
export function drawCoastCatch(g,state,car){
 const run=state.coastCatch, r=state.route;
 if(!run||car.s<CATCH.gate-265||car.s>CATCH.exit+15)return;
 const ink=run.gate?(run.gate.margin>=0?MINT:RED):AMBER;
 const old=g.emissive;
 for(const side of [-1,1]){
  const x=side<0?-CATCH.half-1.25:CATCH.half;
  g.emissive=0;
  box(g,r,CATCH.gate,x,1.25,5.5,2.0,0,BASE);
  g.emissive=2;
  box(g,r,CATCH.gate,x,1.25,5.6,2.05,4.85,ink);
  for(const s of [CATCH.gate-28,CATCH.gate-12]){
   const l=side*CATCH.half;
   face(g,r,ink,[s,l-.16,.45],[s,l+.16,.45],[s+3,l+.16,.45],[s+3,l-.16,.45]);
  }
 }
 g.emissive=2;
 for(let i=-6;i<7;i+=2)face(g,r,ink,[CATCH.gate-.35,i,.55],[CATCH.gate-.35,i+1,.55],
  [CATCH.gate+.35,i+1,.55],[CATCH.gate+.35,i,.55]);
 g.emissive=old;
}
