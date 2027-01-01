// A small optical correction after the unchanged track-follow camera.
// Angles are radians; screen edge is ±1. Never sample the moving ocean.
const ramp=(a,b,x)=>{
 const v=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return v*v*(3-2*v);
};

export function projectedSide(cam, point, focal, width) {
 const a=point.x-cam.x,b=point.y-cam.y,c=point.z-cam.z;
 const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
 const along=sy*a+cy*c, lateral=cy*a-sy*c;
 const depth=cp*along-sp*b;
 const screen=(Math.cos(cam.roll)*lateral-Math.sin(cam.roll)*(sp*along+cp*b));
 return {horizontal:2*focal/Math.max(1,width)*screen/Math.max(.75,depth), depth, bearing:Math.atan2(lateral,Math.max(.75,along))};
}

export function edgeCameraTarget(side,half,view) {
 const offset=Math.abs(side)/Math.max(1,half);
 const lane=ramp(.16,.97,offset), start=ramp(.10,.38,offset);
 const fringe=ramp(.42,.96,Math.abs(view.horizontal))*start;
 // A nudge, never an auto-centre: preserve a large visible drift and the
 // driver's apex. The near/behind guard avoids crossing views at hairpins.
 const pan=view.depth>1?Math.sign(view.horizontal)*Math.min(.087,Math.abs(view.bearing)*.28)*fringe:0;
 const rise=lane;
 return {lift:.29*rise, pitch:.0105*rise, pan};
}

export function easeEdgeCamera(previous,target,ticks) {
 const seconds=Math.max(0,Math.min(.10,ticks/60));
 const move=(value,want,attack,release)=>{
   const crossing=value*want<0;
   const tau=!crossing&&Math.abs(want)>Math.abs(value)?attack:release;
   const alpha=-Math.expm1(-seconds/tau);
   return value+(want-value)*alpha;
 };
 return {lift:move(previous.lift,target.lift,.27,.40),pitch:move(previous.pitch,target.pitch,.27,.40),
   pan:move(previous.pan,target.pan,.17,.24)};
}
