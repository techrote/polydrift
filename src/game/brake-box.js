import {worldOf} from './state.js';
import {wrapAngle} from './ice-kart.js';

export const BOX=Object.freeze({route:'monza',spawn:0,entry:65,near:133,far:164,half:4.5,minKmh:260,hold:24});
export function startBrakeBox(){return {prev:null,started:null,entryKmh:null,hold:0,reason:null,result:null};}
export function stepBrakeBox(run,tick,route,car,wall=false){
 if(run.result||![car.s,car.x,car.speed].every(Number.isFinite))return run.result;
 const prev=run.prev;
 run.prev={s:car.s,speed:car.speed};
 if(run.started===null&&prev&&prev.s<BOX.entry&&car.s>=BOX.entry&&car.s-prev.s<20){
  run.started=tick;
  run.entryKmh=(prev.speed+(car.speed-prev.speed)*(BOX.entry-prev.s)/(car.s-prev.s))*3.6;
 }
 if(run.started===null)return null;
 const finish=reason=>run.result={cleared:reason==='stopped in box',reason,entryKmh:run.entryKmh,
  stop:car.s,ticks:tick-run.started,offset:car.x};
 if(wall)return finish('wall contact');
 if(car.s>BOX.far)return finish('overshot the box');
 const yaw=wrapAngle((car.ice?.heading??worldOf(route,car.s,0).a)-worldOf(route,car.s,0).a);
 const longitudinal=2.6*Math.abs(Math.cos(yaw))+1.5*Math.abs(Math.sin(yaw));
 const lateral=1.5*Math.abs(Math.cos(yaw))+2.6*Math.abs(Math.sin(yaw));
 if(car.speed>1.25){run.hold=0;return null;}
 const location=car.s-longitudinal<BOX.near?'stopped short':car.s+longitudinal>BOX.far?'over the far line':
  Math.abs(car.x)+lateral>BOX.half?'outside the sides':'stopped in box';
 if(run.reason!==location){run.hold=0;run.reason=location;}
 if(++run.hold<BOX.hold)return null;
 return finish(run.entryKmh<BOX.minKmh?'entry too slow':location);
}
export function brakeBoxHUD(run,car){
 if(run.started===null)return 'BRAKE BOX / AMBER '+Math.max(0,Math.ceil(BOX.entry-car.s))+'m / '+BOX.minKmh+' KM/H MIN';
 const approach=car.s<BOX.near?'BOX '+Math.ceil(BOX.near-car.s)+'m':'BLUE BOX / HOLD STILL';
 return approach+' / ENTRY '+Math.round(run.entryKmh)+' KM/H';
}
export function brakeBoxResult(run){
 const r=run.result;
 if(!r)return {title:'BRAKE BOX INCOMPLETE',text:'Retry from the same straight.'};
 return {title:r.cleared?'BRAKE BOX CLEARED':'BRAKE BOX ATTEMPT',
  text:r.reason+' / '+Math.round(r.entryKmh)+' km/h entry / '+r.stop.toFixed(1)+' m along the straight / unranked.'};
}
