import {worldOf} from './state.js';
import {wrapAngle} from './ice-kart.js';

export const BOX=Object.freeze({route:'monza',spawn:0,entry:65,near:133,far:164,half:4.5,minKmh:260,hold:24});
export const JET_BOX=Object.freeze({...BOX,entry:110,near:214,far:244,minKmh:380,jet:true});
export function startBrakeBox(box=BOX){return {box,prev:null,started:null,entryKmh:null,hold:0,reason:null,result:null};}
export function stepBrakeBox(run,tick,route,car,wall=false){
 if(run.result||![car.s,car.x,car.speed].every(Number.isFinite))return run.result;
 const {box,prev}=run;
 run.prev={s:car.s,speed:car.speed};
 const finish=reason=>run.result={cleared:reason==='stopped in box',reason,entryKmh:run.entryKmh,
  stop:car.s,ticks:tick-run.started,offset:car.x};
 if(run.started===null&&prev&&prev.s<box.entry&&car.s>=box.entry&&car.s-prev.s<20){
  run.started=tick;
  run.entryKmh=(prev.speed+(car.speed-prev.speed)*(box.entry-prev.s)/(car.s-prev.s))*3.6;
  if(box.jet&&!car.ice?.boost)return finish('jet was off at amber');
 }
 if(run.started===null)return null;
 if(wall)return finish('wall contact');
 if(box.jet&&car.s>=box.near&&car.ice?.boost)return finish('jet still on at the box');
 if(car.s>box.far)return finish('overshot the box');
 const yaw=wrapAngle((car.ice?.heading??worldOf(route,car.s,0).a)-worldOf(route,car.s,0).a);
 const longitudinal=2.6*Math.abs(Math.cos(yaw))+1.5*Math.abs(Math.sin(yaw));
 const lateral=1.5*Math.abs(Math.cos(yaw))+2.6*Math.abs(Math.sin(yaw));
 if(car.speed>1.25){run.hold=0;return null;}
 const location=car.s-longitudinal<box.near?'stopped short':car.s+longitudinal>box.far?'over the far line':
  Math.abs(car.x)+lateral>box.half?'outside the sides':'stopped in box';
 if(run.reason!==location){run.hold=0;run.reason=location;}
 if(++run.hold<box.hold)return null;
 return finish(run.entryKmh<box.minKmh?'entry too slow':location);
}
export function brakeBoxHUD(run,car){
 const {box}=run;
 if(run.started===null){
  const distance=Math.max(0,Math.ceil(box.entry-car.s));
  return box.jet?'JET ON AT AMBER / '+distance+'m / '+box.minKmh+' KM/H MIN':
   'BRAKE BOX / AMBER '+distance+'m / '+box.minKmh+' KM/H MIN';
 }
 const approach=car.s<box.near?(box.jet?'JET OFF / BRAKE / ':'BOX ')+Math.ceil(box.near-car.s)+'m':'BLUE BOX / HOLD STILL';
 return approach+' / ENTRY '+Math.round(run.entryKmh)+' KM/H';
}
export function brakeBoxResult(run){
 const r=run.result,title=run.box.jet?'JET BRAKE BOX':'BRAKE BOX';
 if(!r)return {title:title+' INCOMPLETE',text:'Retry from the same straight.'};
 return {title:title+(r.cleared?' CLEARED':' ATTEMPT'),
  text:r.reason+' / '+Math.round(r.entryKmh)+' km/h entry / '+r.stop.toFixed(1)+' m along the straight / unranked.'};
}
