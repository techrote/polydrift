import {worldOf} from './state.js';
import {wrapAngle} from './ice-kart.js';
import {currentAt} from './basin-current.js';

export const SLALOM=Object.freeze({route:'grand',start:100,finish:620,half:5.75,
 gates:Object.freeze([Object.freeze({s:230,x:-8}),Object.freeze({s:370,x:8}),Object.freeze({s:510,x:-8})])});
const MIRROR=Object.freeze({...SLALOM,gates:Object.freeze(
 SLALOM.gates.map(g=>Object.freeze({...g,x:-g.x})))});
export function startSlalom(mirrored=false,crosscurrent=false){
 return {layout:mirrored?MIRROR:SLALOM,mirrored:!!mirrored,crosscurrent:!!crosscurrent,prev:null,start:null,gates:[],walls:0,result:null};
}
export function stepSlalom(run,tick,route,car,wall=false){
 if(run.result||![car.s,car.x].every(Number.isFinite))return run.result;
 const {prev,layout}=run, heading=car.ice?.heading??worldOf(route,car.s,0).a;
 run.prev={s:car.s,x:car.x,heading};
 if(!prev)return null;
 const ds=car.s-prev.s, crosses=g=>ds>0&&ds<20&&prev.s<g&&car.s>=g;
 if(run.start===null&&crosses(layout.start))run.start=tick;
 if(run.start===null)return null;
 if(wall)run.walls++;
 const gate=layout.gates[run.gates.length];
 if(gate&&crosses(gate.s)){
  const f=(gate.s-prev.s)/ds;
  const x=prev.x+(car.x-prev.x)*f;
  const yaw=wrapAngle(prev.heading+wrapAngle(heading-prev.heading)*f-worldOf(route,gate.s,0).a);
  const offset=x-gate.x;
  const margin=layout.half-Math.abs(offset)-1.5*Math.abs(Math.cos(yaw))-2.6*Math.abs(Math.sin(yaw));
  run.gates.push({tick,margin,offset,yaw,cleared:margin>=0});
 }
 if(crosses(layout.finish)){
  const cleared=run.gates.filter(g=>g.cleared).length;
  run.result={cleared,passed:cleared===layout.gates.length&&!run.walls,walls:run.walls,ticks:tick-run.start};
 }
 return run.result;
}
export function slalomHUD(run,s){
 const {layout}=run, i=run.gates.length, g=layout.gates[i];
 const aim=g?'GATE '+(i+1)+' '+(g.x<0?'LEFT':'RIGHT'):'FINISH';
 const last=layout.gates[i-1], pass=run.gates[i-1];
 const recent=last&&s>=last.s&&s-last.s<40?' / '+(pass.cleared?'CLEAN':'WIDE'):'';
 const flow=run.crosscurrent?currentAt(s):0;
 return aim+' '+Math.max(0,Math.ceil((g?.s??layout.finish)-s))+'m / '+run.gates.filter(x=>x.cleared).length+'/3 CLEAR'+recent+(flow?' / FLOW '+(flow>0?'RIGHT':'LEFT'):'');
}
export function slalomResult(run, bestTicks=null){
 const r=run.result, layout=run.layout, label=run.crosscurrent?'CROSSCURRENT SLALOM':run.mirrored?'MIRROR SLALOM':'OFFSET SLALOM';
 if(!r)return {title:label+' INCOMPLETE',text:'Retry from the same approach.'};
 const miss=layout.gates.flatMap((_,i)=>run.gates[i]?.cleared?[]:[i+1]);
 const worst=run.gates.reduce((a,g,i)=>!a||g.margin<a.g.margin?{g,i}:a,null);
 let coaching='';
 if(worst){
  const {g,i}=worst;
  const n=i+1;
  if(!g.cleared){
   const side=g.offset>0?'left':'right';
   const fix=Math.abs(g.offset)+1.5<=layout.half?'straighten or move '+side:'move '+side;
   coaching=' Tightest: gate '+n+', '+(-g.margin).toFixed(1)+'m outside; '+fix+'.';
  }else{
   coaching=' Tightest: gate '+n+', '+g.margin.toFixed(1)+'m spare.';
  }
 }
 let comparison='';
 if(r.passed){
  if(bestTicks===null)comparison=' Clean target set.';
  else if(r.ticks===bestTicks)comparison=' Matched your clean target.';
  else comparison=' '+(Math.abs(r.ticks-bestTicks)/60).toFixed(2)+'s '+(r.ticks<bestTicks?'faster: new clean target.':'behind your clean target.');
 }else if(bestTicks!==null)comparison=' Clean target: '+(bestTicks/60).toFixed(2)+'s.';
 return {title:label+(r.passed?' CLEARED':' ATTEMPT'),
  text:r.cleared+'/3 gates / '+(r.ticks/60).toFixed(2)+'s'+(miss.length?' / missed '+miss.join(', '):'')+
  (r.walls?' / wall contact':'')+' / unranked.'+comparison+coaching};
}
