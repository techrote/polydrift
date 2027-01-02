import {INTAKE_SHELF,intakeLead} from '../game/basin-intake-shelf.js';
import {FOUNDRY_BANK} from '../game/basin-bank.js';
import {RELAY,relayGates,foundryGateRecovery,RIFT_PUMP_BANKS,RIFT_PUMP_LOCK,RIFT_PUMP_RECOVERY,riftPumpLead,relayLineOffset,relayUsesTide,relayCoach,relayBrakeAt,RELAY_ISLAND,FOUNDRY_BED,foundryLead,FLOOD_BAFFLES,FLOOD_BRAKE_CAISSON,FLOOD_RETURN,FLOOD_SHUNT,FLOOD_SHUNT_DIVIDER,RIFT_LEE_BAFFLES,riftLeeLead,floodLead,floodRunout,relayHasSpillway} from '../game/basin-relay.js';
import {CATCH} from '../game/coast-catch.js';
import {JET_EXIT} from '../game/jet-exit.js';
import {worldOf} from '../game/state.js';
import {md} from './colour.js';
import {CURRENT_BANDS,currentAt,TIDAL_REACH,tidalAt,FLOOD_WASH,floodWashAt,FOUNDRY_COLLECTOR,FOUNDRY_VENT,foundryVentPulse,RIFT_DECK,RIFT_CATCH,riftCatchBounds} from '../game/basin-current.js';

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
export function drawOffsetSlalom(g,state,car){
 const {route:r,slalom:run}=state, old=g.emissive;
 const {layout}=run;
 if(run.crosscurrent){
  for(const {from,to,sign} of CURRENT_BANDS){
   if(car.s<from-220||car.s>to+12)continue;
   const ink=sign>0?md(255,171,53):md(106,214,255);
   g.emissive=.85;
   for(let a=from+11;a<to-5;a+=18){
    if(a<car.s-12||a>car.s+170||!currentAt(a))continue;
    const scroll=((state.tick/60*3)%7)-3.5;
    for(const lane of [-15,0,15]){
     const x=lane+sign*scroll;
     for(const tip of [-1,1])
      face(g,r,ink,[a+tip*3,x-sign*2.7,.48],[a,x+sign*2.5,.48],
        [a,x+sign*1.4,.48],[a+tip*2.2,x-sign*2.7,.48]);
    }
   }
  }
 }
 for(const [i,gate] of layout.gates.entries()){
  const {s,x}=gate;
  if(car.s<s-210||car.s>s+20)continue;
  const ink=run.gates[i]?(run.gates[i].cleared?MINT:RED):AMBER;
  for(const side of [-1,1]){
   const edge=x+side*layout.half+(side<0?-1:0);
   g.emissive=0;
   box(g,r,s,edge,1,5.5,1.7,0,BASE);
   g.emissive=2;
   box(g,r,s,edge,1,5.6,1.75,3.9,ink);
  }
  for(let dx=-5;dx<5;dx+=2)face(g,r,ink,[s-.38,x+dx,.55],[s-.38,x+dx+1,.55],[s+.38,x+dx+1,.55],[s+.38,x+dx,.55]);
 }
 if(car.s>layout.finish-180&&car.s<layout.finish+20){
  const s=layout.finish;g.emissive=2;
  for(let x=-12;x<12;x+=2)face(g,r,MINT,[s-.38,x,.55],[s-.38,x+1,.55],[s+.38,x+1,.55],[s+.38,x,.55]);
 }
 g.emissive=old;
}
export function drawCoastCatch(g,state,car){
 const run=state.coastCatch, r=state.route;
 if(!run||car.s<CATCH.gate-265||car.s>CATCH.exit+15)return;
 const ink=run.gate?(run.gate.margin>=0?MINT:RED):AMBER;
 const blue=run.recovery?(run.recovery.secured?MINT:RED):md(106,214,255);
 const old=g.emissive;
 // A dedicated practice approach stencil, not a road barrier or a direction assist.
 // Meter count shrinks toward the gate; the side pairs mark the same opening as its posts.
 g.emissive=1;
 for(const [distance,bars] of [[72,3],[44,2],[18,1]]){
  const s=CATCH.gate-distance;
  for(const side of [-1,1]){
   const x=side*(CATCH.half-.35);
   for(let i=0;i<bars;i++){
    const m=s+1.5*i;
    face(g,r,AMBER,[m,x-.75,.55],[m,x+.75,.55],[m+.8,x+.75,.55],[m+.8,x-.75,.55]);
   }
  }
 }
 for(const side of [-1,1]){
  const x=side<0?-CATCH.half-1.25:CATCH.half;
  g.emissive=0;
  box(g,r,CATCH.gate,x,1.25,5.5,2.0,0,BASE);
  g.emissive=2;
  box(g,r,CATCH.gate,x,1.25,5.6,2.05,4.85,ink);

 }
 if(car.s>CATCH.gate-120){
  // A flat, visible braking apron, not a hidden collision wall or an assist.
  const {gate,recovery,recoveryHalf:half,exit}=CATCH;
  g.emissive=0;
  face(g,r,md(37,64,81),[gate+8,-half,.44],[gate+8,half,.44],[exit,half,.44],[exit,-half,.44]);
  g.emissive=1.3;
  for(const x of [-half,half])for(let s=gate+10;s<exit;s+=9)
   face(g,r,blue,[s,x-.30,.50],[s,x+.30,.50],[s+5,x+.30,.50],[s+5,x-.30,.50]);
  for(let x=-half+1;x<half;x+=2)
   face(g,r,blue,[recovery-.45,x,.52],[recovery-.45,x+1,.52],[recovery+.45,x+1,.52],[recovery+.45,x,.52]);
 }
 g.emissive=2;
 for(let i=-6;i<7;i+=2)face(g,r,ink,[CATCH.gate-.35,i,.55],[CATCH.gate-.35,i+1,.55],
  [CATCH.gate+.35,i+1,.55],[CATCH.gate+.35,i,.55]);
 g.emissive=old;
}

// The player gets two visual landmarks without changing the driveable basin.
// A release beacon means "jet from here"; the finish checker ends the burn.
export function drawJetExit(g,state,car){
 const run=state.jetExit, r=state.route;
 if(!run)return;
 const release=JET_EXIT.release, finish=JET_EXIT.finish;
 const old=g.emissive, cyan=md(92,224,255), white=md(216,240,255);
 for(const [s,isFinish] of [[release,false],[finish,true]]){
  if(car.s<s-250||car.s>s+23)continue;
  const ink=isFinish?cyan:run.release===null?AMBER:run.charge>=JET_EXIT.reserve?MINT:RED;
  for(const side of [-1,1]){
   const x=side<0?-13.25:12;
   g.emissive=0;
   box(g,r,s,x,1.25,5.5,1.65,0,BASE);
   g.emissive=2;
   box(g,r,s,x,1.25,5.6,1.7,3.9,ink);
  }
  g.emissive=2;
  for(let x=-12;x<12;x+=2){
   const color=isFinish&&((x+12)/2)%2===0?white:ink;
   face(g,r,color,[s-.45,x,.56],[s-.45,x+1.2,.56],[s+.45,x+1.2,.56],[s+.45,x,.56]);
  }
 }
 g.emissive=old;
}

// Amber timing line and segmented box edges follow actual road height.
export function drawBrakeBox(g,state,car){
 const {box:mark}=state.brakeBox;
 if(car.s>mark.far+10)return;
 const r=state.route, old=g.emissive, blue=md(86,221,255);
 g.emissive=2;
 for(const s of [mark.entry,mark.near,mark.far]){
  const ink=s===mark.entry?AMBER:blue;
  for(let x=-mark.half;x<mark.half;x+=1.5)
   face(g,r,ink,[s-.28,x,.12],[s-.28,x+1,.12],[s+.28,x+1,.12],[s+.28,x,.12]);
  for(const sign of [-1,1]){
   const x=sign*(mark.half+.75)-.28;
   box(g,r,s,x,.56,1.65,.7,.12,ink);
  }
 }
 for(let s=mark.near;s<mark.far;s+=3)
  for(const sign of [-1,1]){
   const x=sign*mark.half;
   face(g,r,blue,[s,x-.17,.13],[s,x+.17,.13],[s+2,x+.17,.13],[s+2,x-.17,.13]);
  }
 g.emissive=old;
}

// The exits share a plant, but have distinct silhouettes from the car.
function floodServiceBridge(g,r,s,half,signal){
 const steel=md(51,67,75), joint=md(112,126,125), glass=md(39,89,96);
 g.emissive=0;
 box(g,r,s,-half-2.1,half*2+4.3,15,7.4,11.3,steel);
 for(const z of [-3.8,3.8]){
  box(g,r,s+z,-half-2.6,half*2+5.2,15.35,.45,14.7,joint);
  for(let x=-half-1;x<half;x+=2.7){
   face(g,r,glass,[s+z,x,12.35],[s+z,x+2,12.35],[s+z,x+2,14.2],[s+z,x,14.2]);
   face(g,r,joint,[s+z,x,12.1],[s+z,x+.25,12.1],[s+z,x+1.05,14.7],[s+z,x+.78,14.7]);
  }
 }
 g.emissive=.85;
 box(g,r,s,-half,half*2,11.65,7.55,11.30,signal);
}

function floodDrainFrame(g,r,s,half,signal){
 const concrete=md(72,78,79), dark=md(36,43,48), steel=md(108,103,89);
 g.emissive=0;
 for(const side of [-1,1]){
  const edge=side<0?-half-5:half;
  box(g,r,s+2,edge,5,7.65,13,0,concrete);
  box(g,r,s-4,edge,5,8.1,1.15,7.4,steel);
  const outside=side<0?-half-7:half+5;
  box(g,r,s+11,outside,2,4.5,30,0,dark);
  for(let a=s+1;a<s+26;a+=5)box(g,r,a,outside,2.05,4.8,.45,4.38,steel);
 }
 box(g,r,s,-half-5,half*2+10,8.15,8,6.85,concrete);
 box(g,r,s-4.35,-half-4.65,half*2+9.3,8.28,.34,7.96,steel);
 for(const side of [-1,1])for(let i=0;i<3;i++)
   box(g,r,s-4.65,(side<0?-half-4.35:half+.55)+i*1.3,.35,5.95,.5,2.3,dark);
 g.emissive=1.1;
 for(const edge of [-half-1,half+.22])
   box(g,r,s-4.48,edge,.77,6.4,.3,3.2,signal);
 for(const x of [-half+3,0,half-3])
   box(g,r,s-4.48,x-1.15,2.3,7.42,.36,7.16,signal);
}
export function drawBasinRelay(g,state,car){
 const r=state.route,old=g.emissive,run=state.basinRelay;
 const blue=md(105,208,255),white=md(225,243,255),coach=relayCoach(run);
 const post=(s,x,ink)=>{
  g.emissive=0;
  box(g,r,s,x-.8,1.6,6.4,1.9,0,BASE);
  g.emissive=2;
  box(g,r,s,x-.8,1.6,6.45,2,3.75,ink);
 };
 const stripe=(s,lo,hi,ink)=>{
  for(let x=lo;x<hi;x+=3)
   face(g,r,ink,[s-.55,x,.60],[s-.55,Math.min(hi,x+1.8),.60],
     [s+.55,Math.min(hi,x+1.8),.60],[s+.55,x,.60]);
 };
 const earlyMerge=foundryGateRecovery(run);
 if(earlyMerge&&car.s>earlyMerge.at-120&&car.s<earlyMerge.to+25){
  for(let a=earlyMerge.at;a<=earlyMerge.to;a+=10)
   for(const x of [-earlyMerge.half,earlyMerge.half])post(a,x,RED);
  stripe(earlyMerge.at,-earlyMerge.half,earlyMerge.half,RED);
  stripe(earlyMerge.to,-earlyMerge.half,earlyMerge.half,RED);
 }
 if(run.variant==='rift-tide'&&run.finishMiss){
  const strip=RIFT_PUMP_RECOVERY;
  if(car.s>strip.at-115&&car.s<strip.to+16){
   for(let a=strip.at;a<=strip.to;a+=12){
    if(a<car.s-20||a>car.s+170)continue;
    for(const x of [-strip.half,strip.half])post(a,x,AMBER);
   }
   stripe(strip.at,-strip.half,strip.half,AMBER);
   stripe(strip.to,-strip.half,strip.half,AMBER);
  }
 }
 for(const [i,{at:s,half,lanes}] of relayGates(run).entries()){
  if(car.s<s-(lanes?(run.variant==='floodgate'?820:505):250)||car.s>s+25)continue;
  const done=i<run.splits.length;
  if(s===RIFT_PUMP_LOCK.at){
   const ink=done?MINT:white;
   for(const x of [-half-2,half]){g.emissive=0;box(g,r,s,x,2,10,8,0,BASE);g.emissive=2;box(g,r,s,x,2,9.7,7,7,ink);}
   g.emissive=0;box(g,r,s,-half-2,half*2+4,12,8,10,BASE);
   g.emissive=2;box(g,r,s,-half,half*2,11.4,7.8,10.7,ink);
   stripe(s,-half,half,ink);
   continue;
  }
  if(i===4){
   const ink=run.runoutMiss?RED:MINT;
   for(const x of [-half-2.1,half+.6]){
    g.emissive=0;box(g,r,s,x,1.6,12,3.2,0,BASE);
    g.emissive=1;box(g,r,s,x,1.6,9.6,3.2,7.2,ink);
   }
   if(run.variant==='floodgate')floodServiceBridge(g,r,s,half,ink);
   else{g.emissive=0;box(g,r,s,-half-2.1,half*2+4.3,12.6,3.2,11.3,BASE);}
   g.emissive=2;box(g,r,s,-half,half*2,11.4,3.4,10.7,ink);
   stripe(s,-half,half,ink);
   continue;
  }
  if(lanes){
   if(run.recovering||done)continue;
   for(const [j,{lo,hi}] of lanes.entries()){
    const ink=j===0?blue:AMBER;
    post(s,lo,ink);post(s,hi,ink);stripe(s,lo,hi,ink);
    const flood=run.variant==="floodgate";
    const lead=flood?6740:lanes[j].lead[0][0];
    g.emissive=coach?(coach.lane===j?2:.5):2;
    for(let a=lead;a<s-8;a+=j===0?18:13){
     if(a<car.s-8||a>car.s+230)continue;
     const point=s=>flood?floodLead(s,j):relayLineOffset(lanes[j],s);
     const x=point(a), y=point(a+7);
     // Long cyan dashes trace the outside arc; paired amber chevrons mark the late cut.
     if(j===0)face(g,r,ink,[a,x-.75,.58],[a+7,y-.75,.58],[a+7,y+.75,.58],[a,x+.75,.58]);
     else for(const side of [-1,1])face(g,r,ink,
       [a,x+side*2.5,.58],[a+6,y,.58],[a+4,y,.58],[a,x+side*1.4,.58]);
    }
    for(const x of [lo,hi]){
     g.emissive=1;
     if(j===0){
      box(g,r,s,x-.48,.96,9.4,.95,6.2,ink);
      box(g,r,s,x-1.35,2.7,9.65,1.35,9.25,ink);
     }else{
      box(g,r,s-3,x-.55,1.1,4.8,1.25,2.4,ink);
      box(g,r,s+3,x-.55,1.1,4.8,1.25,2.4,ink);
     }
    }
    g.emissive=2;
   }
   continue;
  }
  const ink=done?MINT:i===3?white:AMBER;
  post(s,-half-1,ink);post(s,half+1,ink);
  stripe(s,i===3||run.variant==='foundry'&&i<2?-half:-7,i===3||run.variant==='foundry'&&i<2?half:7,ink);
 }
 if(r.basinShelf&&car.s>INTAKE_SHELF.from-285&&car.s<INTAKE_SHELF.to+30){
  // Blue pilot lights climb the bank; amber remains down on the flats.
  for(let s=INTAKE_SHELF.from-32;s<=INTAKE_SHELF.to;s+=12){
   if(s<car.s-8||s>car.s+240)continue;
   const x=intakeLead(s), b=intakeLead(s+4);
   g.emissive=1.4;
   face(g,r,MINT,[s,x-.48,.25],[s+4,b-.48,.25],[s+4,b+.48,.25],[s,x+.48,.25]);
   face(g,r,AMBER,[s,7.1,.24],[s+4,7.1,.24],[s+4,7.9,.24],[s,7.9,.24]);
   if(s%36==10){
    g.emissive=.35;
    box(g,r,s,-26,.8,1.8,.8,.2,md(93,108,110));
    g.emissive=1.5;
    box(g,r,s,-26,.8,2.25,.8,1.8,MINT);
   }
  }
 }
 if(run.variant==='rift-tide'&&car.s>8050&&car.s<RIFT_PUMP_LOCK.at+25){
  const hull=md(32,55,65),rail=md(86,95,91),oxide=md(135,82,48),concrete=md(64,66,61);
  for(const {from,to,centre,half,side} of RIFT_PUMP_BANKS){
   if(car.s<from-246||car.s>to+20)continue;
   const inner=side<0?centre+half:centre-half;
   g.emissive=0;box(g,r,(from+to)/2,centre-half,half*2,2.4,to-from,0,concrete);
   for(let a=from+8;a<to-2;a+=12){
    box(g,r,a,inner+(side<0?-2:0),2,5.1,9,1.1,rail);
    g.emissive=1.5;box(g,r,a-4,inner-.23,.46,3.64,6.9,3.1,side<0?MINT:AMBER);
    g.emissive=0;
   }
   if(side<0){
    // Recessed sea intakes: repeated dark grille bays held beneath a long header.
    for(const a of [from+17,from+36,from+55]){
     box(g,r,a,-19,13,8,11,2.4,hull);box(g,r,a,-18.6,12.1,11.5,10,10.2,rail);
     for(let z=0;z<4;z++)box(g,r,a,-17.8+z*2.7,.9,6,10.2,3.1,rail);
    }
    box(g,r,from+35,-24,4,17,58,1.5,oxide);
   }else{
    // Tall dry pump building and two exhaust stacks; all on one physical pad.
    box(g,r,from+34,5,24,15.5,54,2.4,hull);
    box(g,r,from+35,6,22,16.6,55,15.4,rail);
    // Sealed front-face bays and a corrosion band make the dry house legible
    // before entering the crossover, not just as a dark rectangle in profile.
    for(const x of [6,13,20,27]){
     box(g,r,from+6.8,x,3.2,11.25,1.2,5.25,rail);
     box(g,r,from+6.0,x+.43,2.35,10.65,.6,5.95,hull);
     g.emissive=1.15;box(g,r,from+5.6,x+.7,1.8,8.15,.24,7.77,AMBER);g.emissive=0;
    }
    box(g,r,from+6.1,5,24,4.6,.95,3.8,oxide);
    for(const a of [from+16,from+49]){
     box(g,r,a,17,4.4,21,5,5,oxide);
     g.emissive=2;box(g,r,a,17,4.4,21.6,5,21,AMBER);g.emissive=0;
     g.emissive=1.6;box(g,r,a,4.8,.65,11.5,9,9.4,AMBER);g.emissive=0;
    }
   }
  }
  if(car.s>8240&&car.s<8495){
   // A high pressure header above the reversal. Keep its legs entirely out
   // of the racing line and its overhead face clearly above the vehicle.
   g.emissive=0;
   box(g,r,8454,-91,182,15.2,3.4,12.6,rail);
   box(g,r,8454,-91,182,12.73,3.9,12.25,oxide);
   for(const x of [-91,88]){
    box(g,r,8454,x,3.2,15.1,5.3,0,concrete);
    box(g,r,8454,x-.48,4.16,15.3,5.9,12.0,oxide);
   }
   for(const x of [-27,-9,9,27]){
    g.emissive=1.3;box(g,r,8452.05,x,2.2,13.63,.28,13.18,MINT);g.emissive=0;
   }
  }
  for(let a=8130;a<RIFT_PUMP_LOCK.at-11;a+=16){
   if(a<car.s-9||a>car.s+175)continue;
   const x=riftPumpLead(a),z=riftPumpLead(a+5);
   g.emissive=1.5;face(g,r,white,[a,x-.56,.6],[a+5,z-.56,.6],[a+5,z+.56,.6],[a,x+.56,.6]);
  }
 }
 if(!run.splits.length){
  // A pair of grid lamps and progressively spaced white launch stripes.
  const lamp=state.lights>0?AMBER:MINT;
  if(car.s<RELAY.spawn+35){
   for(const x of [-8,8])post(RELAY.spawn+18,x,lamp);
  }
  for(const d of [38,72,112,157,207]){
   const at=RELAY.spawn+d;
   if(at>=car.s-9&&at<=car.s+180)stripe(at,-5,5,white);
  }
 }
 if(run.variant==='foundry'&&car.s>FOUNDRY_BED.from-245&&car.s<FOUNDRY_BED.to+30){
  const {from,shoulder,to,centre,half}=FOUNDRY_BED, casting=md(53,49,55), iron=md(104,83,66), fire=md(255,121,53);
  g.emissive=0;
  for(const side of [-1,1]){
   const edge=centre+side*half, ink=side<0?blue:AMBER;
   face(g,r,BASE,[from,centre,0],[shoulder,edge,0],[shoulder,edge,1.6],[from,centre,1.6]);
   g.emissive=1.6;
   face(g,r,ink,[from,centre,.89],[shoulder,edge,.89],[shoulder,edge,1.13],[from,centre,1.13]);
   g.emissive=0;
  }
  face(g,r,casting,[from,centre,1.6],[shoulder,centre+half,1.6],[shoulder,centre-half,1.6],[from,centre,1.6]);
  for(let s=shoulder;s<to;s+=10){
   const d=Math.min(10,to-s), a=s+d/2;
   box(g,r,a,centre-half,2*half,1.6,d,0,BASE);
   box(g,r,a,centre-half+.45,2*half-.90,2,d,1.6,casting);
  }
  const collector=FOUNDRY_COLLECTOR;
  // Flush ceramic plates and paired strips on the actual charging footprint.
  for(let s=collector.from;s<collector.to;s+=8){
   if(s<car.s-12||s>car.s+170)continue;
   const d=Math.min(8,collector.to-s);
   face(g,r,md(45,83,90),[s,collector.left,.48],[s+d,collector.left,.48],
     [s+d,collector.right,.48],[s,collector.right,.48]);
   g.emissive=1.4;
   for(const x of [collector.left,collector.right-.48])
    face(g,r,MINT,[s,x,.59],[s+d-.4,x,.59],[s+d-.4,x+.48,.59],[s,x+.48,.59]);
   if(d>=6){
    const mid=(collector.left+collector.right)/2;
    face(g,r,MINT,[s+1,mid-2.3,.60],[s+4,mid,.60],[s+5.4,mid,.60],[s+2.4,mid-2.3,.60]);
    face(g,r,MINT,[s+1,mid+2.3,.60],[s+4,mid,.60],[s+5.4,mid,.60],[s+2.4,mid+2.3,.60]);
   }
   g.emissive=0;
  }
  for(const [i,s] of [shoulder+3,from+29,from+58,from+87,to-3].entries()){
   box(g,r,s,centre-half+.5,2*half-1,8,5,1.7,iron);
   box(g,r,s,centre-2.8,5.6,i===2?14:10,4,7.5,casting);
   g.emissive=2;
   box(g,r,s,centre-half+.35,.48,5,4.6,4,blue);
   box(g,r,s,centre+half-.82,.48,5,4.6,4,AMBER);
   box(g,r,s,centre-2,4,i===2?14.15:10.15,3.4,8.2,fire);
   g.emissive=0;
  }
  for(const side of [-1,1]){
   const ink=side<0?blue:AMBER;
   g.emissive=2;
   for(let s=6453;s<from-12;s+=15){
    if(s<car.s-12||s>car.s+185)continue;
    const x=foundryLead(s,side),y=foundryLead(s+7,side);
    face(g,r,ink,[s,x-.62,.58],[s+7,y-.62,.58],[s+7,y+.62,.58],[s,x+.62,.58]);
   }
   g.emissive=0;
  }
 }
 if(run.variant==='foundry'&&r.basinFoundryBank&&car.s>FOUNDRY_BANK.from-210&&car.s<FOUNDRY_BANK.to+55){
  const {from,to,inner,outer}=FOUNDRY_BANK;
  // Flush markings follow the real static terrain; outer line is optional.
  const ink=md(85,198,234);
  for(let s=from+6;s<to-7;s+=15){
    if(s<car.s-12||s>car.s+190)continue;
    g.emissive=.8;
    for(const x of [inner-.55,outer+.55])
      face(g,r,ink,[s,x,.55],[s+6,x,.55],[s+6,x-.32,.55],[s,x-.32,.55]);
    const x=(inner+outer)/2;
    face(g,r,ink,[s,x-1.1,.55],[s+3,x+.3,.55],[s+4,x+.3,.55],[s+1,x-1.1,.55]);
    g.emissive=0;
  }
 }
 if(run.variant==='foundry'&&car.s>FOUNDRY_VENT.from-210&&car.s<FOUNDRY_VENT.to+55){
  const {from,to,left,right}=FOUNDRY_VENT, pulse=foundryVentPulse(state.tick/60);
  const frame=md(57,54,63), pale=md(160,107,73), glow=md(247,119+Math.floor(68*pulse),48);
  for(const s of [from+9,from+50,to-17]){
   if(s<car.s-12||s>car.s+190)continue;
   // Outside the driving band: fan rig remains a landmark, not hidden collision.
   g.emissive=0;
   box(g,r,s,right+2,4.8,5,8,0,frame);
   box(g,r,s,right+1.5,4,2.6,5.5,3.2,pale);
   box(g,r,s,right+2,3.5,1,4.3,5.8,frame);
   g.emissive=.6+pulse;
   for(const x of [left+.4,left+4,left+8,left+12]){
    const z=s+(x-left)*.32;
    face(g,r,glow,[z,x,.58],[z+.8,x,.58],[z+.8,x+1.7,.58],[z,x+1.7,.58]);
   }
   box(g,r,s,right+1.2,.4,1.2,5,4.1,glow);
   g.emissive=0;
  }
 }
 if(run.variant==='floodgate'&&car.s>6380&&car.s<6740){
  const casting=md(45,68,70), rim=md(105,127,119);
  for(const [i,{from,to,centre,half}] of FLOOD_BAFFLES.entries()){
   if(car.s>to+15||car.s<from-190)continue;
   const lip=i===0?blue:AMBER;
   g.emissive=0;
   box(g,r,(from+to)/2,centre-half,half*2,1.4,to-from,0,BASE);
   for(let s=from+4;s<to;s+=8){
    box(g,r,s,centre-half+.4,2*half-.8,3.6,7.8,1.4,casting);
    box(g,r,s,centre-2,4,7+(s%3),6,3.6,rim);
   }
   g.emissive=2;
   for(const x of [centre-half+.3,centre+half-.8])
    box(g,r,(from+to)/2,x,.5,4,to-from,3.8,lip);
   g.emissive=0;
  }
  for(const line of [0,1]){
   const ink=line===0?blue:AMBER;
   g.emissive=1.7;
   for(let s=6430;s<6735;s+=15){
    if(s<car.s-12||s>car.s+170)continue;
    const x=floodLead(s,line),y=floodLead(s+6,line);
    face(g,r,ink,[s,x-.48,.57],[s+6,y-.48,.57],[s+6,y+.48,.57],[s,x+.48,.57]);
   }
   g.emissive=0;
  }
 }
 if(relayHasSpillway(run.variant)&&car.s>RELAY_ISLAND.from-245&&car.s<RELAY_ISLAND.to+22){
  const {from,to,half,centre}=RELAY_ISLAND;
  const metal=md(58,73,89),rust=md(137,92,57);
  const pier=(s,x,...rest)=>box(g,r,s,x+centre,...rest);
  g.emissive=0;
  // A low continuous concrete crown with taller pump piers, all inside
  // the shared collision footprint. Marker paint sits on the wall, not the driving lane.
  for(let s=from;s<to;s+=12){
   const d=Math.min(12,to-s),a=s+d/2;
   pier(a,-half,2*half,1.25,d,0,BASE);
   pier(a,-half+.22,2*half-.44,1.65,d,1.25,metal);
  }
  for(const s of [from+2,from+43,from+86,to-2]){
   pier(s,-half,half*2,5.4,4,1.4,metal);
   pier(s,-half+.55,half*2-1.10,6.4,3.5,5.4,BASE);
   pier(s,-half+.35,half*2-.7,4.5,4.1,3.9,rust);
   g.emissive=2;
   pier(s,-half,.45,5,4.2,4.56,blue);
   pier(s,half-.45,.45,5,4.2,4.56,AMBER);
   g.emissive=0;
  }
 }
 if(run.variant==='rift-tide'&&car.s>7290&&car.s<7925){
  const casing=md(68,87,99), rib=md(45,64,74), edge=md(108,228,245);
  for(const {from,to,centre,half} of RIFT_LEE_BAFFLES){
   if(car.s>to+22||car.s<from-225)continue;
   for(let s=from;s<to;s+=12){
    const span=Math.min(12,to-s),at=s+span/2;
    g.emissive=0;
    box(g,r,at,centre-half,half*2,1.5,span,0,casing);
    box(g,r,at,centre-half+.2,half*2-.4,2.45,span,1.5,rib);
    g.emissive=1.2;
    box(g,r,at,centre-half,.24,.18,span,3.8,edge);
   }
   for(const s of [from+.8,to-.8]){
    g.emissive=1.5;
    box(g,r,s,centre-half,half*2,1.5,1.6,1.5,edge);
   }
  }
  g.emissive=1.0;
  for(let s=7455;s<7910;s+=17){
   if(s<car.s-12||s>car.s+205)continue;
   const x=riftLeeLead(s),tip=riftLeeLead(s+8);
   face(g,r,edge,[s,x-1.4,.61],[s+8,tip,.61],[s+3,x,.61],[s,x+1.4,.61]);
  }
  g.emissive=0;
 }
 if(run.variant==='rift-tide'&&car.s>RIFT_CATCH.from-210&&car.s<RIFT_CATCH.to+24){
  const drain=md(37,61,66),ribs=md(168,236,197),lip=md(117,190,161);
  for(let at=RIFT_CATCH.from;at<RIFT_CATCH.to;at+=9){
   if(at<car.s-22||at>car.s+205)continue;
   const end=Math.min(at+9,RIFT_CATCH.to),[l,rgt]=riftCatchBounds(at),[l2,r2]=riftCatchBounds(end);
   face(g,r,drain,[at,l,.42],[end,l2,.42],[end,r2,.42],[at,rgt,.42]);
   for(const [a,b] of [[l,l2],[rgt-.25,r2-.25]])face(g,r,lip,[at,a,.51],[end,b,.51],[end,b+.25,.51],[at,a+.25,.51]);
   if(end-at>=7){
    const [c,d]=riftCatchBounds(at+2),[c2,d2]=riftCatchBounds(at+4);
    face(g,r,ribs,[at+2,c+.65,.53],[at+4,c2+.65,.53],[at+4,d2-.65,.53],[at+2,d-.65,.53]);
   }
  }
 }
 if(run.variant==='rift-tide'&&car.s>RIFT_DECK.from-200&&car.s<RIFT_DECK.to+25){
  const {from,to,inner,outer}=RIFT_DECK;
  const dry=md(57,70,81), rib=md(116,198,221), glazed=md(69,53,53), glare=md(242,154,99);
  g.emissive=0;
  for(let s=from;s<to;s+=8){
   if(s<car.s-10||s>car.s+195)continue;
   const end=Math.min(to,s+8);
   face(g,r,dry,[s,-outer,.49],[s,-inner,.49],[end,-inner,.49],[end,-outer,.49]);
   face(g,r,glazed,[s,inner,.49],[s,outer,.49],[end,outer,.49],[end,inner,.49]);
   g.emissive=.65;
   face(g,r,rib,[s,-outer+.7,.52],[s,-inner-.7,.52],[s+1.15,-inner-.7,.52],[s+1.15,-outer+.7,.52]);
   face(g,r,glare,[s,inner+.6,.52],[s,inner+1.1,.52],[end,inner+1.1,.52],[end,inner+.6,.52]);
   g.emissive=0;
  }
  if(car.s<from+15){post(from,-outer,rib);post(from,outer,glare);}
 }
 if(relayUsesTide(run.variant)&&car.s>TIDAL_REACH.from-230&&car.s<TIDAL_REACH.to+18){
  const mint=md(99,253,218);
  g.emissive=1.35;
  for(let s=TIDAL_REACH.from+14;s<TIDAL_REACH.to-13;s+=14){
   const at=s+(state.tick/60*11)%14;
   if(at<car.s-10||at>car.s+200)continue;
   for(const x of [8,14,20]){
    if(tidalAt(at,x)<.12)continue;
    for(const side of [-1,1])face(g,r,mint,[at,x+side*1.8,.54],[at+7,x,.54],[at+5,x,.54],[at,x+side*.8,.54]);
   }
  }
  for(const x of [TIDAL_REACH.left,TIDAL_REACH.right])post(TIDAL_REACH.from,x,mint);
 }
 // Dark shallow ribbons show the untreated wash; keep painted line cues above.
 if(run.variant==='floodgate'&&car.s>FLOOD_WASH.from-195&&car.s<FLOOD_WASH.to+14){
  const {from,to,left,right}=FLOOD_WASH;
  const dark=md(32,69,89), glint=md(93,184,202);
  g.emissive=0;
  for(let s=from+3;s<to-5;s+=8){
   if(s<car.s-12||s>car.s+190)continue;
   const end=Math.min(to,s+8);
   face(g,r,dark,[s,left,.49],[s,right,.49],[end,right,.49],[end,left,.49]);
   for(let x=left+2;x<right-2;x+=3.7){
    if(floodWashAt(s,x)<.16)continue;
    const offset=.55*Math.sin(s*.2+x);
    g.emissive=.55;
    face(g,r,glint,[s+1,x+offset,.50],[s+6,x+offset+.38,.50],
      [s+6,x+offset+.56,.50],[s+1,x+offset+.20,.50]);
    g.emissive=0;
   }
  }
 }
 if(run.variant==='floodgate'&&car.s>FLOOD_BRAKE_CAISSON.from-245&&car.s<FLOOD_BRAKE_CAISSON.to+22){
  const {from,to,centre,half}=FLOOD_BRAKE_CAISSON;
  const concrete=md(73,87,95), hazard=md(248,191,82);
  const width=half*2;
  g.emissive=0;
  for(let s=from;s<to;s+=12){
   const d=Math.min(12,to-s),at=s+d*.5;
   box(g,r,at,centre-half,width,1.9,d,0,concrete);
   box(g,r,at,centre-half+.16,width-.32,.26,d,1.9,BASE);
   if(s+2<to){
    g.emissive=1.6;
    box(g,r,s+Math.min(d*.5,4),centre-half+.08,.3,.25,Math.min(d,3),2.11,hazard);
    box(g,r,s+Math.min(d*.5,4),centre+half-.38,.3,.25,Math.min(d,3),2.11,hazard);
    g.emissive=0;
   }
  }
  box(g,r,from+.6,centre-half,width,1.9,1.2,0,AMBER);
  box(g,r,to-.6,centre-half,width,1.9,1.2,0,AMBER);
 }
 if(run.variant==='floodgate'&&!run.runoutMiss&&run.splits.length>=3&&car.s<RELAY.gates[4].at){
  for(const lane of [0,1]){
   const ink=lane===0?blue:AMBER;
   g.emissive=coach&&coach.lane!==lane ? .75 : 1.85;
   for(let s=7390;s<7910;s+=lane===0?22:16){
    if(s<car.s-12||s>car.s+205)continue;
    const x=floodRunout(s,lane),y=floodRunout(s+8,lane);
    if(lane===0)face(g,r,ink,[s,x-.64,.59],[s+8,y-.64,.59],[s+8,y+.64,.59],[s,x+.64,.59]);
    else for(const side of [-1,1])face(g,r,ink,[s,x+side*1.9,.61],[s+8,y,.61],[s+6,y,.61],[s,x+side*.95,.61]);
   }
   const at=lane===0?7650:RELAY.brakeCue;
   if(car.s>at-175&&car.s<at+12){
    const edge=floodRunout(at,lane);
    for(const off of [-5,0,5])stripe(at+off,edge-3,edge+3,ink);
   }
  }
 }
 if(run.splits.length===3&&car.s>RELAY.jetCue-170&&car.s<RELAY.jetCue+18){
  // Three inset strips read as an optional runout marker, not a timing gate.
  g.emissive=2;
  for(const d of [-5,0,5])stripe(RELAY.jetCue+d,-8,8,white);
 }
 if(run.splits.length===4){
  const brakeAt=relayBrakeAt(run), brakeInk=coach?.lane===0?blue:AMBER;
  for(const [s,n] of run.variant==='floodgate'?[[7805,2],[7870,1]]:[[brakeAt,3],[7805,2],[7870,1]]){
   if(car.s<s-160||car.s>s+12)continue;
   for(const sign of [-1,1]){
    const x=sign*15;
    g.emissive=0;box(g,r,s,x-.25,.5,3.6,1,0,BASE);
    g.emissive=2;box(g,r,s,x-1.4,2.8,4.4,1.1,2.7,brakeInk);
    for(let a=0;a<n;a++)stripe(s+a*2.1,x-2,x+2,brakeInk);
   }
  }
  if(run.runoutMiss&&car.s>RELAY.apron.at-240&&car.s<RELAY.apron.to+25){
   const {at,to,half}=RELAY.apron;
   for(const s of [at,to]){
    for(const x of [-half,half]){
     g.emissive=0;box(g,r,s,x-.55,1.1,1.7,1.2,0,BASE);
     g.emissive=2;box(g,r,s,x-.55,1.1,1.75,1.25,.85,RED);
    }
    stripe(s,-half,half,RED);
   }
   for(const s of [at-26,at+15,at+30,at+45,at+60,at+75]){
    for(const x of [-half,half])stripe(s,x-1.5,x+1.5,RED);
   }
  }
 }
 // The real apron splitter draws its exact collision footprint even if
 // a recovered run has not yet accepted the apron entrance.
 if(run.variant==='floodgate'&&car.s>FLOOD_SHUNT_DIVIDER.from-225&&car.s<FLOOD_SHUNT_DIVIDER.to+25){
  const {from,shoulder,to,centre,half}=FLOOD_SHUNT_DIVIDER,core=md(55,78,88), cap=md(128,154,153);
  g.emissive=0;
  const h=1.25;
  face(g,r,AMBER,[from,centre,0],[shoulder,centre-half,0],[shoulder,centre-half,h],[from,centre,h]);
  face(g,r,AMBER,[shoulder,centre+half,0],[from,centre,0],[from,centre,h],[shoulder,centre+half,h]);
  face(g,r,cap,[from,centre,h],[shoulder,centre+half,h],[shoulder,centre-half,h],[from,centre,h]);
  for(let s=shoulder;s<to;s+=13){
   const length=Math.min(13,to-s),at=s+length/2;
   box(g,r,at,centre-half,half*2,1.25,length,0,core);
   box(g,r,at,centre-half+.13,half*2-.26,1.48,length,1.25,cap);
   g.emissive=1.4;
   box(g,r,s+Math.min(length/2,3),centre-half+.13,.24,1.51,Math.min(length,3),1.48,blue);
   box(g,r,s+Math.min(length/2,3),centre+half-.37,.24,1.51,Math.min(length,3),1.48,MINT);
   g.emissive=0;
  }
  box(g,r,to-.6,centre-half,half*2,1.25,1.2,0,AMBER);
 }
 if(run.variant==='floodgate'&&run.runoutMiss&&car.s>FLOOD_RETURN.at-250&&car.s<FLOOD_RETURN.to+25){
  const {at,to,half,maxKmh}=FLOOD_RETURN;
  floodDrainFrame(g,r,at,half,run.apronTick==null?RED:AMBER);
  const ink=run.apronTick!=null&&car.speed*3.6<=maxKmh&&Math.abs(car.x)<=half?MINT:RED;
  g.emissive=1.6;
  for(const s of [at,to]){
   for(const x of [-half,half])post(s,x,ink);
   stripe(s,-half,half,ink);
  }
  for(let s=at+8;s<to-4;s+=12)
   for(const x of [-half,half])stripe(s,x-.9,x+.9,ink);
  for(let s=at-60;s<at;s+=18)
   for(const side of [-1,1])face(g,r,RED,[s,side*4,.61],[s+6,0,.61],[s+2,side*1.1,.61]);
 }
 if(run.variant==='floodgate'&&run.runoutMiss&&car.s>FLOOD_SHUNT.at-218&&car.s<FLOOD_SHUNT.to+25){
  const {at,to,centre,half,maxKmh}=FLOOD_SHUNT;
  const lo=centre-half,hi=centre+half;
  const ink=run.apronTick!=null&&car.speed*3.6<=maxKmh&&car.x>=lo&&car.x<=hi?MINT:blue;
  g.emissive=0;
  for(let s=at;s<to;s+=9){
   face(g,r,BASE,[s,lo,.56],[s+5,lo,.56],[s+5,hi,.56],[s,hi,.56]);
  }
  g.emissive=1.7;
  for(const s of [at,to]){
   for(const x of [lo,hi])post(s,x,ink);
   stripe(s,lo,hi,ink);
  }
  for(let s=at-85;s<to;s+=13){
   const lead=s<at?1.5*Math.min(1,(at-s)/65):0;
   for(const x of [lo-lead,hi-lead])stripe(s,x-.9,x+.9,ink);
  }
 }
 if(run.recovering&&car.s>RELAY.rejoin.at-200&&car.s<RELAY.rejoin.at+30){
  const {at:s,half}=RELAY.rejoin;
  post(s,-half,RED);post(s,half,RED);stripe(s,-half,half,RED);
 }
 g.emissive=old;
}
