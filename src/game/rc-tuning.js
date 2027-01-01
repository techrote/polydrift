import {formatTime,player} from './state.js';

// Shared Classic Drift preset; RC allows independent unranked overrides.
export const RC_KEY='polydrift.rc-tune.v1';
export const RC_FIELDS=Object.freeze({
 'Car scale':[
  ['bodyScale','Body scale ×',0.5,.1,4,.01],['collisionScale','Collision width ×',0.4,.1,4,.01]
 ],
 'Chase camera':[
  ['cameraBack','Follow distance (m)',2.4,1,100,.1],['cameraHeight','Height (m)',1,.3,70,.1],
  ['cameraAhead','Look ahead (m)',12,0,150,.1],['cameraFov','Vertical FOV (°)',45,15,125,1],
  ['cameraPitch','Additional down tilt (°)',2,-55,65,.5],['cameraResponse','Follow response',0.2,.01,1,.01],
  ['cameraShake','Shake ×',0.04,0,3,.05],['edgeAssist','Edge framing ×',1,0,2,.05]
 ],
 'Motor, brakes & handling':[
  ['driveTop','Motor top speed (km/h)',600,5,800,1],['jetTop','Boost top speed (km/h)',900,5,1000,1],
  ['driveLow','Starting acceleration (m/s²)',82,0,220,.5],['driveHigh','High-speed acceleration (m/s²)',64,0,250,.5],
  ['curveStart','Curve transition starts (km/h)',300,0,800,1],['curveEnd','Curve transition ends (km/h)',900,1,1000,1],
  ['curveShape','Curve exponent',1,.15,6,.05],['topTaper','Power fade exponent near top speed',1,.15,6,.05],
  ['brake','Braking force ×',1,0,5,.05],['steer','Steering strength ×',1.6,0,5,.05],
  ['grip','Lateral grip ×',1.2,0,5,.05],['jetThrust','Boost thrust ×',0.6,0,5,.05],
  ['jetFuel','Boost fuel capacity ×',0.4,.05,10,.05]
 ]
});
const fields=Object.values(RC_FIELDS).flat();
export const RC_DEFAULTS=Object.freeze(Object.fromEntries(fields.map(([key,_label,fallback])=>[key,fallback])));
export const CLASSIC_TUNE = RC_DEFAULTS;
export function courseTune(state) { return state.rc ?? state.classicTune; }
export function fixedClassicTune(mode, route) {
 return mode === 'drift' && !route.basinScale ? CLASSIC_TUNE : undefined;
}
export function holdHandbrakeByDefault(mode, classic) {
 return mode === 'rc' || (mode === 'drift' && classic);
}
export function initialRoadHandling(selection) {
 return ['ice','grip','slide','drift'].includes(selection) ? selection : 'ice';
}
export function sanitizeRc(input) {
 const out={};
 for(const [key,_label,fallback,lo,hi] of fields) {
  const n=input?.[key];
  out[key]=Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback;
 }
 out.curveEnd=Math.max(out.curveStart+1,out.curveEnd);
 return out;
}
export function rcMotor(rc,forward) {
 const speed=Math.max(0,forward)*3.6;
 const gain=Math.min(1,Math.max(0,(speed-rc.curveStart)/(rc.curveEnd-rc.curveStart)))**rc.curveShape;
 const taper=Math.max(0,1-speed/rc.driveTop)**rc.topTaper;
 return (rc.driveLow+(rc.driveHigh-rc.driveLow)*gain)*taper;
}
export function capRcSpeed(rc,lit,speed,dt) {
 const cap=rc.driveTop/3.6;
 return lit?rc.jetTop/3.6:Math.max(cap,speed-(10+.09*speed)*dt);
}

// RC is for comparing setup changes, so show the measured lap and drift score
// locally without reading or writing a practice or ranked record.
export function rcResult(state) {
 const lap=player(state).last;
 const complete=state.finished && lap>0;
 const time=complete ? 'Lap '+formatTime(lap) : 'No completed lap';
 const points=Math.floor(state.drift.banked).toLocaleString();
 return {title:complete?'RC LAP COMPLETE':'RC SESSION OVER',
  text:time+' / '+points+' drift points. Unranked; no record saved.'};
}
