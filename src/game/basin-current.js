// Local, signposted transverse current for Crosscurrent Slalom only.
export const CURRENT_BANDS=Object.freeze([
  {from:155,to:248,sign:1},
  {from:287,to:387,sign:-1},
  {from:427,to:540,sign:1},
].map(Object.freeze));
export function currentAt(s){
  for(const {from,to,sign} of CURRENT_BANDS){
    if(s<=from||s>=to)continue;
    const t=Math.min(1,(s-from)/21,(to-s)/19);
    return sign*44*t*t*(3-2*t);
  }
  return 0;
}


// Narrow, travelling push along the right side of the optional Relay runout.
// Left of the band and off the runout it exerts no acceleration.
export const TIDAL_REACH=Object.freeze({from:7480,to:7745,left:4,right:23});
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
export function tidalAt(s,x){
 const {from,to,left,right}=TIDAL_REACH;
 if(s<=from||s>=to||x<=left||x>=right)return 0;
 return ease((s-from)/46)*ease((to-s)/49)*ease((x-left)/4)*ease((right-x)/5);
}

// Water from the spillway collects between the caisson and outer shoulder.
// Motion effects and in-world wet strip use the same course-space limits.
export const FLOOD_WASH=Object.freeze({from:7690,to:7824,left:2.6,right:21.5});
export function floodWashAt(s,x){
 const {from,to,left,right}=FLOOD_WASH;
 if(s<=from||s>=to||x<=left||x>=right)return 0;
 return ease((s-from)/13)*ease((to-s)/18)*ease((x-left)/2)*ease((right-x)/3);
}

// The foundry salvages heat into jet charge only while rolling over the
// collector. The painted strip, HUD and driving all share these bounds.
export const FOUNDRY_COLLECTOR=Object.freeze({from:6568,to:6672,left:-19,right:-6});
export function foundryCollectorAt(s,x){
 const {from,to,left,right}=FOUNDRY_COLLECTOR;
 if(s<=from||s>=to||x<=left||x>=right)return 0;
 return ease((s-from)/15)*ease((to-s)/15)*ease((x-left)/2)*ease((right-x)/2);
}

// Exhaust pulses spill over the amber runout, not the cyan lee. Course
// distance, lateral falloff and phase are shared by physics and plume cues.
export const FOUNDRY_VENT=Object.freeze({from:7486,to:7605,left:7,right:23});
export function foundryVentPulse(seconds){
 return .32+.68*(.5+.5*Math.sin(seconds*Math.PI*1.3))**2;
}
export function foundryVentAt(s,x,seconds){
 const {from,to,left,right}=FOUNDRY_VENT;
 if(s<=from||s>=to||x<=left||x>=right)return 0;
 return ease((s-from)/23)*ease((to-s)/24)*ease((x-left)/4)*ease((right-x)/4)*foundryVentPulse(seconds);
}

/** The optional Rift to Tide approach has two different wheel surfaces. */
export const RIFT_DECK=Object.freeze({from:7070,to:7440,inner:4,outer:19});
export function riftDeckAt(s,x){
 const {from,to,inner,outer}=RIFT_DECK;
 const y=Math.abs(x);
 if(s<=from||s>=to||y<=inner||y>=outer)return 0;
 return Math.sign(x)*ease((s-from)/45)*ease((to-s)/35)*ease((y-inner)/3)*ease((outer-y)/4);
}


// The Rift catch strip starts beyond the spillway island and slants toward
// the gantry. Its bounds are also used to paint the exposed drain ribs.
export const RIFT_CATCH=Object.freeze({from:7664,to:7826,left:12,right:20,inset:7});
export function riftCatchBounds(s){
 const {from,to,left,right,inset}=RIFT_CATCH;
 const shift=inset*ease((s-from)/(to-from));
 return [left-shift,right-shift];
}
export function riftCatchAt(s,x){
 const {from,to}=RIFT_CATCH;
 if(s<=from||s>=to)return 0;
 const [left,right]=riftCatchBounds(s);
 return ease((s-from)/12)*ease((to-s)/12)*ease((x-left)/1.6)*ease((right-x)/1.6);
}
