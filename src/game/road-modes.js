// The same inertial kart state is used by all profiles. Only force and yaw
// response coefficients blend: no pose, velocity, boost, charge or score writes.
export const ROAD_MODES=Object.freeze({
 grip:Object.freeze({label:'Grip',yaw:1.58,handYaw:1.08,align:1.12,side:4.65,handSide:2.25,liftYaw:.12,brakeGrip:.82,liftSlip:0}),
 slide:Object.freeze({label:'Slide',yaw:1.75,handYaw:1.75,align:.70,side:3.10,handSide:2.30,liftYaw:.95,brakeGrip:-.95,liftSlip:.72}),
 ice:Object.freeze({label:'Ice',yaw:1.85,handYaw:1.68,align:.56,side:2.15,handSide:1.60,liftYaw:0,brakeGrip:0,liftSlip:0}),
 x:Object.freeze({label:'X',yaw:1.68,handYaw:1.38,align:1.64,side:7.15,handSide:2.35,liftYaw:.30,brakeGrip:2.65,liftSlip:.10}),
 drift:Object.freeze({label:'Drift',yaw:1.56,handYaw:2.85,align:1.24,side:4.90,handSide:3.65,liftYaw:.52,brakeGrip:-.53,liftSlip:.60})
});
export const ROAD_SLOTS=Object.freeze(['grip','slide','ice','drift']);
const coeffs=Object.keys(ROAD_MODES.ice).filter(key=>key!=='label');
export function roadModeAvailable(state,mode){
 const d=state?.drift;
 return !!d&&Object.hasOwn(ROAD_MODES,mode)&&(mode!=='drift'||d.driftPractice)
   &&(mode!=='x'||(d.xLab&&!!state.route?.basinScale));
}
export function setRoadMode(state,mode){
 const d=state?.drift;
 if(!roadModeAvailable(state,mode)||d.handling===mode||state.finished||state.over)return false;
 const from=d.handling??'ice';
 d.handling=mode;
 (d.modeChanges??=[]).push({tick:state.tick,from,to:mode});
 return true;
}
export function blendRoadMode(d,k,dt){
 const target=ROAD_MODES[d.handling]??ROAD_MODES.ice;
 const p=k.roadCoefficients??=Object.fromEntries(coeffs.map(key=>[key,target[key]]));
 const alpha=1-Math.exp(-dt/.15);
 for(const key of coeffs)p[key]+=(target[key]-p[key])*alpha;
 return p;
}
export function roadRecordSuffix(d){
 if(d.driftPractice)return '/practice-drift';
 const modes=new Set([d.initialHandling??'ice',...(d.modeChanges??[]).map(c=>c.to)]);
 return modes.size>1?'/arsenal':modes.has('ice')?'':'/'+[...modes][0];
}
