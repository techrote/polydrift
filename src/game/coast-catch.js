import {worldOf} from './state.js';
import {wrapAngle} from './ice-kart.js';

// This is an unranked clearance trial, not a new collision barrier. Inner post
// faces are at ±7 m. Use a conservative oriented envelope, independent of skin.
export const CATCH=Object.freeze({route:'coast',spawn:1160,start:1400,gate:1805,exit:1885,half:7,carHalfWidth:1.5,carHalfLength:2.6,bankTarget:120});
export function startCoastCatch(){
 return {previous:null,start:null,gate:null,bank0:0,walls:0,result:null};
}
export function gateMargin(offset,yaw){
 return CATCH.half-Math.abs(offset)-Math.abs(Math.cos(yaw))*CATCH.carHalfWidth-Math.abs(Math.sin(yaw))*CATCH.carHalfLength;
}
export function stepCoastCatch(run,tick,route,car,bank,wall=false){
 if(run.result||!Number.isFinite(car.s)||!Number.isFinite(car.x))return run.result;
 const heading=car.ice?.heading??worldOf(route,car.s,0).a;
 const prev=run.previous;
 run.previous={s:car.s,x:car.x,heading};
 if(!prev)return null;
 const ds=car.s-prev.s;
 const crosses=s=>ds>0&&ds<=20&&prev.s<s&&car.s>=s;
 if(run.start===null&&crosses(CATCH.start)){run.start=tick;run.bank0=bank;}
 if(run.start===null)return null;
 if(wall)run.walls++;
 if(!run.gate&&crosses(CATCH.gate)){
  const f=(CATCH.gate-prev.s)/ds;
  const offset=prev.x+(car.x-prev.x)*f;
  const yaw=wrapAngle(prev.heading+wrapAngle(heading-prev.heading)*f-worldOf(route,CATCH.gate,0).a);
  run.gate={offset,yaw,margin:gateMargin(offset,yaw),tick};
 }
 if(run.gate&&crosses(CATCH.exit)){
  const cleared=run.gate.margin>=0&&run.walls===0;
  const points=Math.floor(Math.max(0,bank-run.bank0));
  run.result={cleared,bankedLine:cleared&&points>=CATCH.bankTarget,ticks:tick-run.start,
   points,walls:run.walls,offset:run.gate.offset,margin:run.gate.margin};
 }
 return run.result;
}
export function coastCatchHUD(run,s,bank){
 const points=Math.floor(Math.max(0,bank-run.bank0)).toLocaleString()+' pts';
 if(!run.gate)return 'COAST CATCH / GATE '+Math.max(0,Math.round(CATCH.gate-s))+'m / '+points;
 return (run.gate.margin>=0?'GATE CLEAR':'MISSED GATE')+' / RUN-OUT '+Math.max(0,Math.round(CATCH.exit-s))+'m / '+points;
}
export function coastCatchResult(run){
 const r=run.result;
 if(!r)return {title:'COAST CATCH INCOMPLETE',text:'Retry from the same approach.'};
 const outcome=r.margin<0?(r.offset<0?'Wide left':'Wide right')+' by '+(-r.margin).toFixed(1)+' m':
   r.walls?'Wall contact':r.margin.toFixed(1)+' m spare at the gate';
 const goal=r.bankedLine?'Banked line':r.cleared?(CATCH.bankTarget-r.points)+' more points for a banked line':'Clear the gate and run-out to count the line';
 return {title:r.bankedLine?'COAST CATCH / BANKED LINE':r.cleared?'COAST CATCH CLEARED':'COAST CATCH ATTEMPT',text:
  outcome+' / '+(r.ticks/60).toFixed(2)+'s / '+r.points.toLocaleString()+' drift points / '+goal+' / unranked.'};
}
