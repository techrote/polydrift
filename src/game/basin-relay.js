// A continuous unranked run on The Pass. Beacons never change collision.
import {INTAKE_SHELF} from './basin-intake-shelf.js';
import {FOUNDRY_BANK,foundryBank} from './basin-bank.js';
import {TIDAL_REACH,tidalAt,floodWashAt,FOUNDRY_COLLECTOR,foundryCollectorAt,FOUNDRY_VENT} from "./basin-current.js";
function freezeLead(points){return Object.freeze(points.map(Object.freeze));}
const lanes=Object.freeze([
  Object.freeze({name:'LEFT LINE',lo:-18,hi:-5,lead:freezeLead([[7080,0],[7180,-7],[7290,-14],[7365,-12],[7435,-6],[7500,0]])}),
  Object.freeze({name:'RIGHT LINE',lo:5,hi:18,lead:freezeLead([[7185,0],[7235,2],[7320,11],[7365,12],[7435,6],[7500,0]])}),
]);
export const RELAY=Object.freeze({route:'pass',spawn:6160,gates:Object.freeze([
  {at:6410,name:'APPROACH',hint:'JET NOW OR SAVE IT',half:18},
  {at:6810,name:'REVERSAL',hint:'CYAN ARC OR AMBER CUT',half:18},
  {at:7365,name:'SWEEPER SPLIT',hint:'TAKE LEFT OR RIGHT',half:18,lanes},
  {at:7620,name:'JET RUNOUT',hint:'JET OPTIONAL',half:18},
  {at:7930,name:'SERVICE GANTRY',hint:'BRAKE TO 250 KM/H',half:11,maxKmh:250},
].map(Object.freeze)),jetCue:7505,brakeCue:7740,apron:Object.freeze({at:8150,to:8240,half:24,name:'ESCAPE APRON',hint:'ENTER BETWEEN RED MARKS'}),rejoin:Object.freeze({at:7475,half:24,name:'RECOVERY GATE',hint:'AIM FOR THE RED POSTS'})});
// The original gantry is a timing split in Rift to Tide only.
export const RIFT_PUMP_LOCK=Object.freeze({at:8740,half:20,name:'TIDE PUMP LOCK',hint:'FOLLOW THE WHITE PILOT LIGHTS'});
export const RIFT_PUMP_RECOVERY=Object.freeze({at:RIFT_PUMP_LOCK.at+12,to:RIFT_PUMP_LOCK.at+126,half:15,maxKmh:220,name:'PUMP RUNOFF',hint:'BRAKE AND MERGE BETWEEN AMBER MARKS'});
export const RIFT_PUMP_BANKS=Object.freeze([
  {from:8310,to:8382,centre:-43,half:46,side:-1},
  {from:8530,to:8598,centre:43,half:46,side:1}
].map(Object.freeze));
const RIFT_TIDE_GATES=Object.freeze([...RELAY.gates,RIFT_PUMP_LOCK]);
export const relayGates=run=>run.variant==='rift-tide'?RIFT_TIDE_GATES:RELAY.gates;
const PUMP_LOCK_LINE=Object.freeze({lead:freezeLead([
  [8080,0],[8220,1],[8303,9],[8388,10],[8422,8],[8518,-11],[8598,-11],[8635,-8],[8715,0],[8740,0]
])});
export const riftPumpLead=s=>relayLineOffset(PUMP_LOCK_LINE,s);
export const FLOOD_RETURN=Object.freeze({at:8240,to:8370,half:10,maxKmh:240,name:"DRAINAGE RETURN",hint:"BRAKE AND CENTRE"});
export const FLOOD_SHUNT=Object.freeze({at:8240,to:8370,centre:-18,half:5,maxKmh:205,name:"LEFT SERVICE SHUNT"});
// Low physical separation between the already-existing return choices.
// Ends before either timing/acceptance strip, with room to merge afterward.
export const FLOOD_SHUNT_DIVIDER=Object.freeze({from:8195,shoulder:8197.5,to:8234,centre:-11.5,half:.75});
// Authored pacing lines are optional visual advice, never gate requirements.
export function relayLineOffset(lane,s){
  const p=lane.lead;
  for(let i=1;i<p.length;i++){
    if(s>=p[i-1][0]&&s<=p[i][0]){
      const t=(s-p[i-1][0])/(p[i][0]-p[i-1][0]),ease=t*t*(3-2*t);
      return p[i-1][1]+(p[i][1]-p[i-1][1])*ease;
    }
  }
  return 0;
}
// Variant boundaries are sampled into the same geometry consumed by drawing and collision.
export const RIFT_CUT=Object.freeze({from:7000,neck:7240,release:7445,to:7530,half:23});
export function riftCutCourse(route){
  if(!route.basinScale||route.basinVariant==='rift-cut')return route;
  const {from,neck,release,to,half}=RIFT_CUT;
  const smooth=x=>x*x*(3-2*x);
  return {...route,basinVariant:'rift-cut',nodes:route.nodes.map((node,i)=>{
    const s=i*route.seg;
    if(s<=from||s>=to)return node;
    const tight=s<neck?smooth((s-from)/(neck-from)):s<=release?1:smooth((to-s)/(to-release));
    return {...node,basinRift:{half,tight}};
  })};
}
export const relayUsesTide = variant => variant==='tidal-reach'||variant==='rift-tide'||variant==='foundry'||variant==='floodgate';
export const relayUsesRift = variant => variant==='rift-cut'||variant==='rift-tide'||variant==='foundry'||variant==='floodgate';
export const relayVariantTitle = variant => ({
  'rift-cut':'RIFT CUT','tidal-reach':'TIDAL REACH','rift-tide':'RIFT TO TIDE','foundry':'FOUNDRY CIRCUIT','floodgate':'FLOODGATE WORKS'
})[variant] ?? 'BASIN RELAY';

// A collision-bearing spillway island. Shared dimensions keep the two lanes
// and the physical obstruction in agreement; only the unranked combined run uses it.
export const RELAY_ISLAND=Object.freeze({from:7528,to:7658,centre:4.5,half:2.3});
export function relayIslandHit(s0,x0,s1,x1,margin,island=RELAY_ISLAND){
  const {from,to,centre,half}=island;
  const limits=[[s0,s1-s0,from-margin,to+margin,0],[x0,x1-x0,centre-half-margin,centre+half+margin,1]];
  let enter=0,exit=1,axis=null,side=0;
  for(const [p,d,lo,hi,i] of limits){
    if(Math.abs(d)<1e-10){if(p<=lo||p>=hi)return null;continue;}
    const a=(lo-p)/d,b=(hi-p)/d,start=Math.min(a,b),end=Math.max(a,b);
    if(start>=enter){enter=start;axis=i;side=d>0?-1:1;}
    exit=Math.min(exit,end);
    if(enter>=exit)return null;
  }
  return axis===null?null:{s:s0+(s1-s0)*enter+(axis===0?side*.025:0),x:x0+(x1-x0)*enter+(axis===1?side*.025:0),axis,side};
}
// The Foundry approach and reversal have marked timing apertures rather than
// the unrestricted crossing planes used by the other training variants.
// The forward merge strip allows an over-wide approach to continue honestly.
export const FOUNDRY_GATE_RECOVERY=Object.freeze([
  {at:6440,to:6500,half:22,name:'APPROACH MERGE',hint:'MERGE BETWEEN RED POSTS'},
  {at:6850,to:6920,half:22,name:'REVERSAL MERGE',hint:'MERGE BETWEEN RED POSTS'}
].map(Object.freeze));
export const foundryGateRecovery=run=>run.variant==='foundry'&&run.earlyGateMiss!=null?FOUNDRY_GATE_RECOVERY[run.earlyGateMiss]:null;
// The raised casting bed divides the early high-speed approach. With the
// bed offset to the right, the cyan line has extra room to carry a slide.
// Optional Heat Relay contract. The existing collector is the only source
// of credited recovered charge; a separate ledger measures real jet drain
// on first forward passage across the existing white runout bars.
export const FOUNDRY_HEAT_RELAY=Object.freeze({collect:.12,burn:.08,from:RELAY.jetCue,to:RELAY.gates[3].at});
export function recordFoundryRunoutBurn(run,s0,s1,along,burn,blocked){
  if(run?.variant!=='foundry'||run.result||![s0,s1,along,burn].every(Number.isFinite)||
     s1<=s0||s1-s0>=25||along<=0)return;
  const {from,to}=FOUNDRY_HEAT_RELAY;
  const front=Math.max(from,s0,run.heatFront??from),next=Math.min(to,s1);
  if(next<=front)return;
  // Reserve traversed ground regardless of throttle, contact, or jet state.
  // Only the actual fuel drain attributable to the in-strip fraction counts.
  run.heatFront=next;
  if(!blocked&&burn>0)run.heatBurn=(run.heatBurn??0)+burn*(next-front)/(s1-s0);
}
export function foundryHeatStatus(run){
  if(run.variant!=='foundry')return null;
  const collected=run.collectorCharge??0,burned=run.heatBurn??0;
  const ready=collected>=FOUNDRY_HEAT_RELAY.collect&&burned>=FOUNDRY_HEAT_RELAY.burn;
  const complete=Boolean(ready&&run.result&&run.result.runout==='SERVICE GANTRY'&&!run.result.misses&&!run.result.walls);
  return {collected,burned,ready,complete};
}
export const FOUNDRY_BED=Object.freeze({from:6560,shoulder:6571,to:6676,centre:2,half:5});
const FOUNDRY_COLLECTOR_LEAD=freezeLead([[6415,0],[6480,-7],[6530,-15],[6668,-15],[6720,-12],[6800,0]]);
export const foundryLead=(s,side)=>{
  if(side<0)return relayLineOffset({lead:FOUNDRY_COLLECTOR_LEAD},s);
  const ramps=[6465,6530,6690,6800];
  const u=Math.max(0,Math.min(1,(s-ramps[0])/(ramps[1]-ramps[0]),(ramps[3]-s)/(ramps[3]-ramps[2])));
  return u===0?0:12*u*u*(3-2*u);
};
const foundryPlanes=(()=>{
  const {from,shoulder,to,centre,half}=FOUNDRY_BED;
  const slope=half/(shoulder-from), diag=Math.hypot(slope,1);
  return [[-slope/diag,-1/diag,(-slope*from-centre)/diag],
    [-slope/diag,1/diag,(-slope*from+centre)/diag],
    [0,-1,half-centre],[0,1,half+centre],[1,0,to]];
})();
// Sweep against a five-sided footprint in course coordinates. Each edge
// uses the same perpendicular clearance, including the two sloped faces.
export function foundryBedHit(s0,x0,s1,x1,margin){
  const {from,shoulder,to}=FOUNDRY_BED;
  const tipClearance=margin*Math.hypot(shoulder-from,FOUNDRY_BED.half)/FOUNDRY_BED.half;
  if(Math.max(s0,s1)<from-tipClearance||Math.min(s0,s1)>to+margin)return null;
  let enter=0,exit=1,face=null;
  const ds=s1-s0,dx=x1-x0;
  for(const f of foundryPlanes){
    const [ns,nx,b]=f, p=ns*s0+nx*x0-b-margin, d=ns*ds+nx*dx;
    if(Math.abs(d)<1e-10){if(p>=0)return null;continue;}
    const t=-p/d;
    if(d<0&&t>=enter){enter=t;face=f;}
    if(d>0)exit=Math.min(exit,t);
    if(enter>=exit)return null;
  }
  if(!face)return null;
  const [ns,nx]=face;
  return {s:s0+ds*enter+ns*.025,x:x0+dx*enter+nx*.025,ns,nx,
    axis:Math.abs(ns)>Math.abs(nx)?0:1,side:Math.sign(Math.abs(ns)>Math.abs(nx)?ns:nx),foundry:true};
}
// Free-flowing spaces between two actual gate housings, not hidden checkpoints.
// A wide outer arc avoids the first drum; the inner cut changes sides before the second.
// A separate concrete caisson makes the braking lanes physically distinct.
// It ends before either driver needs to move toward the service gantry.
export const FLOOD_BRAKE_CAISSON=Object.freeze({from:7705,to:7818,centre:0,half:1.15});
export const FLOOD_BAFFLES=Object.freeze([
  {from:6525,to:6559,centre:-3,half:3.5},
  {from:6662,to:6710,centre:6,half:4.5}
].map(Object.freeze));
export const FLOOD_LINES=Object.freeze([
  freezeLead([[6380,0],[6440,-8],[6490,-13],[6590,-13],[6625,-10],[6720,-9],[6860,-8],[7010,-6],[7150,-9],[7290,-14],[7365,-12],[7435,-6],[7500,0]]),
  freezeLead([[6400,0],[6480,10],[6540,10],[6620,-9],[6718,-9],[6810,-4],[6990,8],[7140,8],[7320,11],[7365,12],[7435,6],[7500,0]])
]);
export const floodLead=(s,line)=>relayLineOffset({lead:FLOOD_LINES[line]},s);
// Keep the escape route open: these guides indicate the two playable sides of
// the existing pump island and converge only once the island is behind the car.
export const FLOOD_RUNOUT=Object.freeze([
  freezeLead([[7365,-12],[7455,-6],[7520,-5],[7670,-5],[7750,-4],[7910,-5]]),
  freezeLead([[7365,12],[7455,13],[7520,13],[7670,13],[7738,8],[7805,4],[7910,5]])
]);
export const floodRunout=(s,line)=>relayLineOffset({lead:FLOOD_RUNOUT[line]},s);
// Sheltered exit: stay on the dry side of the staggered concrete windbreak
// until the second nose is behind you, then merge toward the existing gantry.
export const RIFT_LEE_BAFFLES=Object.freeze([
  {from:7684,to:7743,centre:-1.6,half:1.2},
  {from:7741,to:7800,centre:.1,half:1.2}
].map(Object.freeze));
const RIFT_TIDE_BLOCKS=Object.freeze([...RIFT_LEE_BAFFLES,...RIFT_PUMP_BANKS]);
const RIFT_LEE_LINE=Object.freeze({lead:freezeLead([
  [7440,-5],[7525,-7],[7655,-9],[7715,-12],[7765,-11],[7810,-7],[7885,-2],[7930,0]
])});
export const riftLeeLead=s=>relayLineOffset(RIFT_LEE_LINE,s);
export const relayHasSpillway=variant=>variant==='rift-tide'||variant==='foundry'||variant==='floodgate';
// Swept five-sided nose, shared with the triangular drawn front. A
// glancing late line meets a tapered side rather than a flat dead end.
const shuntPlanes=(()=>{
 const {from,shoulder,to,centre,half}=FLOOD_SHUNT_DIVIDER;
 const slope=half/(shoulder-from),diag=Math.hypot(slope,1);
 return [[-slope/diag,-1/diag,(-slope*from-centre)/diag],
   [-slope/diag,1/diag,(-slope*from+centre)/diag],
   [0,-1,half-centre],[0,1,half+centre],[1,0,to]];
})();
export function shuntDividerHit(s0,x0,s1,x1,margin){
 const {from,shoulder,to,half}=FLOOD_SHUNT_DIVIDER;
 const tipClearance=margin*Math.hypot(shoulder-from,half)/half;
 if(Math.max(s0,s1)<from-tipClearance||Math.min(s0,s1)>to+margin)return null;
 let enter=0,exit=1,face=null;
 const ds=s1-s0,dx=x1-x0;
 for(const f of shuntPlanes){
  const [ns,nx,b]=f,p=ns*s0+nx*x0-b-margin,d=ns*ds+nx*dx;
  if(Math.abs(d)<1e-10){if(p>=0)return null;continue;}
  const t=-p/d;
  if(d<0&&t>=enter){enter=t;face=f;}
  if(d>0)exit=Math.min(exit,t);
  if(enter>=exit)return null;
 }
 if(!face)return null;
 const [ns,nx]=face;
 return {s:s0+ds*enter+ns*.025,x:x0+dx*enter+nx*.025,ns,nx,
  axis:Math.abs(ns)>Math.abs(nx)?0:1,side:Math.sign(Math.abs(ns)>Math.abs(nx)?ns:nx),shuntDivider:true};
}
export function relayObstacleHit(variant,s0,x0,s1,x1,margin){
  if(variant==='foundry'){
    const hit=foundryBedHit(s0,x0,s1,x1,margin);
    if(hit)return hit;
  }
  if(variant==='rift-tide'){
    for(const b of RIFT_TIDE_BLOCKS){
      if(Math.max(s0,s1)<b.from-margin||Math.min(s0,s1)>b.to+margin)continue;
      const hit=relayIslandHit(s0,x0,s1,x1,margin,b);
      if(hit)return {...hit,...(b.side?{riftPumpBank:b.side}:{riftLee:true})};
    }
  }
  if(variant==='floodgate'){
    const shunt=shuntDividerHit(s0,x0,s1,x1,margin);
    if(shunt)return shunt;
    if(Math.max(s0,s1)>=FLOOD_BRAKE_CAISSON.from-margin&&Math.min(s0,s1)<=FLOOD_BRAKE_CAISSON.to+margin){
      const hit=relayIslandHit(s0,x0,s1,x1,margin,FLOOD_BRAKE_CAISSON);
      if(hit)return {...hit,brakeCaisson:true};
    }
    for(const [index,baffle] of FLOOD_BAFFLES.entries()){
      if(Math.max(s0,s1)<baffle.from-margin||Math.min(s0,s1)>baffle.to+margin)continue;
      const hit=relayIslandHit(s0,x0,s1,x1,margin,baffle);
      if(hit)return {...hit,floodgate:index+1};
    }
  }
  return relayHasSpillway(variant)?relayIslandHit(s0,x0,s1,x1,margin):null;
}
const coaches=Object.freeze({
  cyan:Object.freeze({lane:0,brakeAt:7650,title:'CYAN ARC'}),
  amber:Object.freeze({lane:1,brakeAt:RELAY.brakeCue,title:'AMBER CUT'})
});
export const relayCoach=run=>Object.hasOwn(coaches,run.coach)?coaches[run.coach]:null;
export const relayBrakeAt=run=>relayCoach(run)?.brakeAt??RELAY.brakeCue;
export function relayBrief(variant,coach){
  const narrow=variant==='rift-tide'?'In the pinch, cyan ribs grip and the smooth amber deck carries the slide. ':relayUsesRift(variant)?'Set up before the basalt pinch. ':'';
  const current=relayUsesTide(variant);
  const island=variant==='floodgate'?' Hold your braking lane until the centre caisson ends.':relayHasSpillway(variant)?' Pass the spillway island on your chosen side.':'';
  const shelfBrief=variant==='rift-tide'?'Before Reversal, climb the cyan intake shelf for grip or stay on the low amber deck for pace. ':'';
  const catchBrief=variant==='rift-tide'?' Past the island, stay outside the cyan windbreak until its far end, or brake on the right mint drain ribs. After the Gantry split, thread right then left between the pump banks and finish at Tide Pump Lock. ':'';
  const vent=variant==='foundry'?' The amber exit crosses pulsing exhaust: countersteer, or use the cyan lee.':'';
  const foundry=variant==='foundry'?'Cross the amber Approach and Reversal posts; a wide miss has a forward red merge strip. Take the cyan collector to recover jet charge while rolling straight with Jet released, or the dry amber bypass around the casting bed. Optional HEAT RELAY: collect 12%, spend 8% on the white runout bars, finish the gantry clean. ':variant==='floodgate'?'Outside arc: stay left through Reversal. Cross-cut: cross from right to left through the housings, then peel right before the pinch. After a missed gantry, choose the blue left shunt or green centre return before the low splitter. ':'';
  if(coach==='cyan')return shelfBrief+foundry+narrow+(current?'Stay in Ice and keep left of the current. ':'Stay in Ice and take the wide cyan arc. ')+'Coast out and brake at the early cyan boards.'+island+catchBrief+vent;
  if(coach==='amber')return shelfBrief+foundry+narrow+'Switch to Grip after the reversal and take the amber cut. '+
    (current?'Use the right current, straighten, then brake earlier on the wet surface. ':'Straighten on the runout and brake at the amber boards.')+island+catchBrief+vent;
  return shelfBrief+foundry+narrow+(current?'The right current adds speed. ':'Either sweeper line is valid. ')+'Brake below 250 km/h for the gantry, or recover through the red apron.' +island+catchBrief+vent+(variant==='floodgate'?' If you miss, use the red apron. Brake to 240 km/h for the centre strip, or to 205 km/h and stay left for the blue shunt.':'');
}
export function startBasinRelay(variant='open',coach='off',reference=null,showGhost=true){
  return {variant,showGhost,ghostTape:reference?.variant===variant?null:[],reference:reference?.variant===variant?reference:null,coach:Object.hasOwn(coaches,coach)?coach:"off",previous:RELAY.spawn,previousX:0,previousSpeed:0,greenTick:null,launch:null,splits:[],walls:0,bankAtEntry:0,jetTicks:0,line:null,misses:0,recovering:false,tidalTicks:0,runout:null,runoutMiss:null,entryKmh:null,result:null};
}
export function stepBasinRelay(run,tick,car,banked,wall){
  if(run.result||!Number.isFinite(car.s)||!Number.isFinite(car.x))return run.result;
  const before=run.previous,oldX=run.previousX,oldV=run.previousSpeed,s=car.s,cursor=run.splits.length;
  run.previous=s;
  run.previousX=car.x;
  run.previousSpeed=Number.isFinite(car.speed)?car.speed:0;
  if(wall)run.walls++;
  if(run.walls||run.misses)run.ghostTape=null;
  const sample=ghostSample(run,tick,car);
  if(sample&&sample[0]%3===0)run.ghostTape.push(sample);
  const gate=relayGate(run);
  const advance=s>before&&s-before<25;
  const bedMid=(FOUNDRY_BED.from+FOUNDRY_BED.to)/2;
  if(run.variant==='foundry'&&!run.foundrySide&&advance&&before<bedMid&&s>=bedMid){
    const x=oldX+(car.x-oldX)*(bedMid-before)/(s-before);
    if(x<=FOUNDRY_BED.centre-FOUNDRY_BED.half)run.foundrySide='CASTING BED LEFT';
    else if(x>=FOUNDRY_BED.centre+FOUNDRY_BED.half)run.foundrySide='CASTING BED RIGHT';
  }
  if(run.variant==='floodgate'&&advance){
    const sides=run.floodSides??(run.floodSides=[]);
    FLOOD_BAFFLES.forEach((gate,index)=>{
      const mid=(gate.from+gate.to)/2;
      if(sides[index]||before>=mid||s<mid)return;
      const x=oldX+(car.x-oldX)*(mid-before)/(s-before);
      if(x<=gate.centre-gate.half)sides[index]='LEFT';
      else if(x>=gate.centre+gate.half)sides[index]='RIGHT';
    });
  }
  if(cursor===3&&advance&&car.ice?.boost>0)run.jetTicks++;
  if(relayUsesTide(run.variant)&&advance&&tidalAt(s,car.x)>.32)run.tidalTicks++;
  if(!advance)return null;
  const earlyMerge=foundryGateRecovery(run);
  const apron=gate===RELAY.apron;
  let drainRoute=null;
  if(apron){
    if(!relayApronEntered(before,oldX,s,car.x))return null;
    if(run.variant==='floodgate'){
      run.apronTick=tick;
      return null;
    }
  }else if(earlyMerge){
    // A lateral-only motion, reversal or leap across the entire strip may
    // not clear the missed gate. Interpolate the actual in-strip crossing.
    if(!floodReturnCleared(before,oldX,oldV,s,car.x,run.previousSpeed,{...earlyMerge,maxKmh:Infinity}))return null;
  }else if(gate===FLOOD_RETURN){
    if(floodReturnCleared(before,oldX,oldV,s,car.x,run.previousSpeed))drainRoute=FLOOD_RETURN;
    else if(floodReturnCleared(before,oldX,oldV,s,car.x,run.previousSpeed,FLOOD_SHUNT))drainRoute=FLOOD_SHUNT;
    else return null;
  }else if(gate===RIFT_PUMP_RECOVERY){
    if(!floodReturnCleared(before,oldX,oldV,s,car.x,run.previousSpeed,gate))return null;
  }else if(before>=gate.at||s<gate.at)return null;
  const ratio=(gate.at-before)/(s-before),x=oldX+(car.x-oldX)*ratio;
  if(run.variant==='foundry'&&cursor<2&&!earlyMerge&&Math.abs(x)>gate.half){
    run.earlyGateMiss=cursor;
    (run.earlyGateMisses??=[]).push(gate.name);
    run.misses++;
    run.ghostTape=null;
    return null;
  }
  if(earlyMerge)run.earlyGateMiss=null;
  if(gate.lanes){
    const lane=gate.lanes.find(({lo,hi})=>x>=lo&&x<=hi);
    if(!lane){run.misses++;run.recovering=true;return null;}
    run.line=lane.name;
  }else if(cursor===2&&run.recovering){
    if(Math.abs(x)>gate.half)return null;
    run.line='RECOVERY LINE';
    run.recovering=false;
  }else if(cursor===4){
    if(!run.runoutMiss){
      const kmh=(oldV+(run.previousSpeed-oldV)*ratio)*3.6;
      run.entryKmh=kmh;
      const reason=Math.abs(x)>gate.half?'Missed gantry':kmh>gate.maxKmh?'Too fast at gantry':null;
      if(reason){run.runoutMiss=reason;run.misses++;return null;}
      run.runout='SERVICE GANTRY';
    }else{
      run.runout=drainRoute?.name??'ESCAPE APRON';
    }
  }
  if(gate===RIFT_PUMP_LOCK&&Math.abs(x)>gate.half){
    run.finishMiss='Missed Pump Lock';run.misses++;run.ghostTape=null;return null;
  }
  if(!cursor){
    run.bankAtEntry=banked;
    run.launch={ticks:run.greenTick===null?null:tick-run.greenTick,
      kmh:(earlyMerge?run.previousSpeed:oldV+(run.previousSpeed-oldV)*ratio)*3.6,charge:car.ice?.charge??null};
  }
  run.splits.push(tick);
  if(run.reference&&!run.misses&&run.greenTick!==null&&Number.isFinite(run.reference.gateTicks[cursor])){
    run.splitDelta={ticks:tick-run.greenTick-run.reference.gateTicks[cursor],gate:gate.name,at:tick};
  }
  if(run.splits.length===relayGates(run).length){
    if(sample&&run.ghostTape.at(-1)?.[0]!==sample[0])run.ghostTape.push(sample);
    run.result={ticks:tick-run.splits[0],gridTicks:run.greenTick===null?null:tick-run.greenTick,launch:run.launch,splits:run.splits.slice(1).map((t,i)=>t-run.splits[i]),
      walls:run.walls,points:Math.floor(Math.max(0,banked-run.bankAtEntry)),jetTicks:run.jetTicks,tidalTicks:run.tidalTicks,line:run.line,misses:run.misses,runout:run.runout,runoutMiss:run.runoutMiss,entryKmh:run.entryKmh,...(run.variant==='rift-tide'?{finishGate:RIFT_PUMP_LOCK.name,finishKmh:(gate===RIFT_PUMP_RECOVERY?run.previousSpeed:oldV+(run.previousSpeed-oldV)*ratio)*3.6,...(run.finishMiss?{finishRecovery:RIFT_PUMP_RECOVERY.name}:{})}:{}),...(run.variant==='floodgate'?{floodSides:[...(run.floodSides??[])],floodContact:run.floodContact??0,...(run.shuntDividerContact?{shuntDividerContact:true}:{}),...(run.apronTick==null?{}:{apronTick:run.apronTick-run.greenTick})}:{}),...(run.foundrySide?{foundrySide:run.foundrySide,foundryContact:!!run.foundryContact}:{}),...(run.earlyGateMisses?{earlyGateMisses:[...run.earlyGateMisses]}:{})};
    if(run.variant==='foundry')run.result.heatRelay=foundryHeatStatus(run);
  }
  return run.result;
}
// Judge the forward motion that actually lies within the marked apron, not a
// single line across it. A late merge is recoverable without reversing.
export function relayApronEntered(s0,x0,s1,x1){
  const {at,to,half}=RELAY.apron;
  const ds=s1-s0;
  if(ds<=0||ds>=25||s1<at||s0>=to)return false;
  const lo=x0+(x1-x0)*(Math.max(at,s0)-s0)/ds;
  const hi=x0+(x1-x0)*(Math.min(to,s1)-s0)/ds;
  return Math.min(lo,hi)<=half&&Math.max(lo,hi)>=-half;
}
// Clip the same forward motion segment to the red return strip, its speed
// window and the lateral bounds: satisfying them at different points is not enough.
export function floodReturnCleared(s0,x0,v0,s1,x1,v1,strip=FLOOD_RETURN){
  if(![s0,x0,v0,s1,x1,v1].every(Number.isFinite)||s1<=s0||s1-s0>=25)return false;
  const {at,to,half,maxKmh,centre=0}=strip;
  let lo=0,hi=1;
  for(const [a,b,min,max] of [[s0,s1,at,to],[x0,x1,centre-half,centre+half],[v0,v1,0,maxKmh/3.6]]){
    const d=b-a;
    if(d===0){if(a<min||a>max)return false;continue;}
    const first=(min-a)/d,last=(max-a)/d;
    lo=Math.max(lo,Math.min(first,last));hi=Math.min(hi,Math.max(first,last));
    if(lo>hi)return false;
  }
  return true;
}
export function relayGate(run){
  const earlyMerge=foundryGateRecovery(run);
  if(earlyMerge)return earlyMerge;
  if(run.variant==='rift-tide'&&run.finishMiss)return RIFT_PUMP_RECOVERY;
  if(run.recovering)return RELAY.rejoin;
  if(run.splits.length===4&&run.runoutMiss)
    return run.variant==='floodgate'&&run.apronTick!=null?FLOOD_RETURN:RELAY.apron;
  const gates=relayGates(run);
  return gates[Math.min(run.splits.length,gates.length-1)];
}
// Advisory only: the actual gate still judges the interpolated crossing.
export function relayApproachCue(run,car){
  const gate=RELAY.gates[4];
  if(run.splits.length!==4||run.runoutMiss||car.s<relayBrakeAt(run)||car.s>=gate.at)return null;
  if(!Number.isFinite(car.speed)||!Number.isFinite(car.x))return null;
  const speed=car.speed*3.6;
  const kph=Math.round(speed);
  const speedLabel=kph===gate.maxKmh&&speed>gate.maxKmh?'>'+gate.maxKmh:String(kph);
  const pace=speed>gate.maxKmh?'BRAKE':'PACE OK';
  const alignment=car.x < -gate.half?'MOVE RIGHT':car.x>gate.half?'MOVE LEFT':'CENTERED';
  return pace+' '+speedLabel+'/'+gate.maxKmh+' KM/H / '+alignment;
}
export function relayHUD(run,distance,car,tick){
  const gates=relayGates(run),i=Math.min(run.splits.length,gates.length-1),gate=relayGate(run),{at,name,hint}=gate;
  const coach=relayCoach(run);
  const early=relayBrakeAt(run);
  const insideApron=i===4&&run.runoutMiss&&distance>=RELAY.apron.at&&distance<RELAY.apron.to;
  const flood=run.variant==='floodgate';
  const floodExit=run.line==='RIGHT LINE'?'AMBER / USE CURRENT, THEN MERGE LEFT':'CYAN / STAY SHELTERED, THEN BRAKE';
  const inLeftShunt=car&&car.x<-12;
  const returnCue=distance>FLOOD_SHUNT.to?'RETURN MISSED / RETRY OR RE-CROSS':
    distance<FLOOD_SHUNT_DIVIDER.from&&!run.shuntDividerContact?'CHOOSE BLUE LEFT 205 / CENTRE 240 BEFORE SPLITTER':
    distance<FLOOD_SHUNT_DIVIDER.to?(run.shuntDividerContact?'SPLITTER HIT / '+(car&&car.x<FLOOD_SHUNT_DIVIDER.centre?'STEER LEFT':'STEER RIGHT')+' / BRAKE':inLeftShunt?'HOLD LEFT SHUNT / BRAKE TO 205':'HOLD CENTRE / BRAKE TO 240'):
    inLeftShunt?'LEFT SERVICE SHUNT / '+(car.speed*3.6>FLOOD_SHUNT.maxKmh?'BRAKE TO 205 KM/H':'PACE OK'):
    !car?'CENTRE 240 / LEFT SHUNT 205 KM/H':
    (car.x < -FLOOD_RETURN.half?'MOVE RIGHT':car.x > FLOOD_RETURN.half?'MOVE LEFT':'CENTERED')+
    (car.speed*3.6>FLOOD_RETURN.maxKmh?' / BRAKE TO 240 KM/H':' / PACE OK');
  const lockCue=distance>=at?'RE-CROSS FORWARD BETWEEN WHITE POSTS':
    distance<RIFT_PUMP_BANKS[0].to?'PUMP LOCK / KEEP RIGHT OF THE INTAKES':
    distance<RIFT_PUMP_BANKS[1].to?'CROSS LEFT / KEEP CLEAR OF THE PUMP HOUSE':'PUMP LOCK CLEAR / FINISH BETWEEN WHITE POSTS';
  const earlyMerge=foundryGateRecovery(run);
  const cue=earlyMerge?(distance>=earlyMerge.to?'MERGE MISSED / RETRY OR RE-CROSS FORWARD':earlyMerge.hint):gate===RIFT_PUMP_RECOVERY?(distance>=RIFT_PUMP_RECOVERY.to?'PUMP RUNOFF MISSED / RETRY':car&&car.speed*3.6>RIFT_PUMP_RECOVERY.maxKmh?'PUMP RUNOFF / BRAKE TO 220 KM/H':'PUMP RUNOFF / MERGE BETWEEN AMBER MARKS'):gate===RIFT_PUMP_LOCK?lockCue:gate===FLOOD_RETURN?returnCue:insideApron?'MERGE BETWEEN RED MARKS':distance>=at?'RE-CROSS FORWARD':
    i===1&&run.variant==='rift-tide'&&distance<INTAKE_SHELF.to?'INTAKE SHELF / CYAN HIGH GRIP OR AMBER LOW PACE':
    i===1&&run.variant==='floodgate'&&distance<FLOOD_BAFFLES[1].to?(run.floodContact&&distance<FLOOD_BAFFLES[run.floodContact-1].to?'FLOODGATE HIT / STEER AROUND THE HOUSING':'FLOODGATES / OUTSIDE ARC OR CROSS BETWEEN'):
    i===1&&run.variant==='foundry'&&distance<FOUNDRY_BED.to?
      (run.foundryContact&&!run.foundrySide?'CASTING BED HIT / STEER CLEAR ALONG THE LIT EDGE':
        car&&foundryCollectorAt(distance,car.x)>.1?'COLLECTOR / RELEASE JET AND STRAIGHTEN':
        distance<FOUNDRY_COLLECTOR.to?'FOUNDRY SPLIT / COLLECTOR LEFT, BYPASS RIGHT':'FOUNDRY SPLIT / REJOIN AHEAD'):
    i===2&&!run.recovering&&coach?(coach.lane===0?'CYAN ARC / SET LEFT IN ICE':'AMBER CUT / SWITCH TO GRIP')+(relayUsesRift(run.variant)?' / NARROW RIFT':''):
    i===2&&!run.recovering&&relayUsesRift(run.variant)?'NARROW RIFT / SET YOUR LINE EARLY':
    i===2&&!run.recovering?'TAKE LEFT OR RIGHT Ã‚Â· CYAN ARC / AMBER CUT':
    i===3&&flood&&run.line!=='RECOVERY LINE'?floodExit:
    i===3&&run.variant==='foundry'&&distance>=FOUNDRY_VENT.from-80&&distance<FOUNDRY_VENT.to?
      'RIGHT CURRENT / EXHAUST PUSHES OUT / CYAN LEE LEFT':
    i===3&&coach?(coach.lane===0?'COAST LEFT / CYAN BRAKE BOARDS AHEAD':relayUsesTide(run.variant)?'RIGHT CURRENT / THEN STRAIGHTEN':'STRAIGHTEN / JET OPTIONAL'):
    i===3&&run.variant==='rift-tide'?'RIGHT CURRENT / CYAN WIND SHELTER':
    i===4&&run.variant==='rift-tide'&&!run.runoutMiss&&run.line==='LEFT LINE'&&distance<RIFT_LEE_BAFFLES[1].to?'STAY LEFT OF THE WIND BREAK / BRAKE':
    i===4&&run.variant==='rift-tide'&&!run.runoutMiss&&run.line==='LEFT LINE'&&distance>=RIFT_LEE_BAFFLES[1].to?'WIND BREAK CLEAR / '+(car?relayApproachCue(run,car)??hint:hint):
    i===3&&relayUsesTide(run.variant)?'RIGHT CURRENT / CALM LEFT':
    i===3?(distance<RELAY.jetCue?'WHITE BARS MARK JET':'HOLD JET OR COAST'):
    i===4&&run.runoutMiss?run.runoutMiss.toUpperCase()+' / '+hint:
    i===4&&flood&&distance<RELAY_ISLAND.to?(run.line==='RIGHT LINE'?'KEEP RIGHT OF PUMP ISLAND':'KEEP LEFT OF PUMP ISLAND'):
    i===4&&flood&&distance>=FLOOD_BRAKE_CAISSON.from-58&&distance<FLOOD_BRAKE_CAISSON.to?
      (run.brakeCaissonContact?'CAISSON HIT / KEEP TO ONE SIDE':(car?.speed*3.6>RELAY.gates[4].maxKmh?(floodWashAt(distance,car?.x??0)>.25?'BRAKE IN LANE / WET DECK':'BRAKE IN LANE / NO CROSSOVER'):'HOLD LANE / GANTRY AHEAD')):
    i===4&&run.variant==='foundry'&&distance<FOUNDRY_BANK.to?(car&&foundryBank(distance,car.x).deck>.1?'CYAN BANK / COAST AND MERGE TO GANTRY':'CYAN BANK LEFT / OPTIONAL COAST OR CENTRE BRAKE'):
    i===4&&distance<early?'BRAKE BOARDS AHEAD' :i===4&&car?(relayApproachCue(run,car)??hint):hint;
  const split=run.splitDelta, recent=split&&Number.isFinite(tick)&&tick-split.at<150;
  const compare=recent&&!run.misses?' / '+split.gate+' '+relayDelta(split.ticks):'';
  const heat=foundryHeatStatus(run);
  const heatCue=heat?' / HEAT '+Math.floor(100*heat.collected)+'/12% TAKEN, '+Math.floor(100*heat.burned)+'/8% USED'+(heat.ready?' / CLEAN FINISH':''):'';
  return relayVariantTitle(run.variant)+' '+(i+1)+'/'+gates.length+' / '+name+' '+Math.max(0,Math.round(((gate===FLOOD_RETURN||gate===RIFT_PUMP_RECOVERY||earlyMerge)&&distance>=at?gate.to:insideApron?RELAY.apron.to:at)-distance))+'m / '+cue+compare+heatCue;
}
// Sample the committed simulation, not screen frames. The tape is only held
// in this page, only for the first clean run on each terrain, and never races.
function ghostSample(run,tick,car){
  if(!run.ghostTape||run.greenTick===null)return null;
  const elapsed=tick-run.greenTick;
  if(elapsed<0||elapsed>65*360||(!run.ghostTape.length&&elapsed!==0))return null;
  const yaw=Number.isFinite(car.yaw)?car.yaw:0;
  return [elapsed,car.s,car.x,yaw];
}
export function relayGhostPose(run,tick){
  const tape=run?.reference?.tape;
  if(!run?.showGhost||run.greenTick===null||!tape||run.walls||run.misses||run.result)return null;
  const elapsed=tick-run.greenTick;
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>=tape.at(-1)[0])return null;
  let lo=0,hi=tape.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(tape[mid][0]<=elapsed)lo=mid;else hi=mid;
  }
  const a=tape[lo],b=tape[hi],f=(elapsed-a[0])/(b[0]-a[0]);
  const turn=Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]));
  return {s:a[1]+(b[1]-a[1])*f,x:a[2]+(b[2]-a[2])*f,yaw:a[3]+turn*f,team:1,speed:0,vx:0,slide:0};
}
export function cleanRelayReference(run){
  if(!run.result||run.result.walls||run.result.misses||run.result.runout!=='SERVICE GANTRY'||run.greenTick===null||run.splits.length!==relayGates(run).length)return null;
  const guide=relayCoach(run);
  if(guide&&run.result.line!==RELAY.gates[2].lanes[guide.lane].name)return null;
  const tape=run.ghostTape?.length>1&&run.ghostTape.at(-1)[0]===run.splits.at(-1)-run.greenTick?
    Object.freeze(run.ghostTape.map(sample=>Object.freeze([...sample]))):null;
  return Object.freeze({variant:run.variant,gateTicks:Object.freeze(run.splits.map(t=>t-run.greenTick)),points:run.result.points,tape});
}
function relayDelta(ticks){
  return ticks===0?'ON REFERENCE':(Math.abs(ticks)/60).toFixed(2)+'s '+(ticks<0?'AHEAD':'BEHIND');
}
export function relayResult(run){
  const r=run.result;
  const label=run.variant==='rift-tide'||run.variant==='foundry'||run.variant==='floodgate'?relayVariantTitle(run.variant):'BASIN RELAY';
  if(!r)return {title:label+' INCOMPLETE',text:'Retry from the grid. Pass every beacon in order.'};
  const [first,second]=r.floodSides??[];
  const floodLabel=second==='LEFT'&&first==='LEFT'?'OUTSIDE ARC':second==='LEFT'&&first==='RIGHT'?'CROSS-CUT':first&&second?'FIRST '+first+' / SECOND '+second:'';
  return {title:r.misses?label+' RECOVERED':r.walls?label+' FINISHED':'CLEAN '+label,
    text:(r.gridTicks===null?'Timed course '+(r.ticks/60).toFixed(2):'Grid to finish '+(r.gridTicks/60).toFixed(2))+' s / '+r.points+' banked points / '+(r.walls?'Wall contact':'No wall contact')+
    (r.launch?.ticks==null?'':'\nLaunch '+(r.launch.ticks/60).toFixed(2)+' s / '+Math.round(r.launch.kmh)+' km/h / '+Math.round(r.launch.charge*100)+'% jet left')+
    '\n'+(floodLabel?floodLabel+(r.floodContact?' (AFTER CONTACT)':'')+' / ':'')+(r.foundrySide?r.foundrySide+(r.foundryContact?' (AFTER CONTACT)':'')+' / ':'')+r.line+' / Reversal '+(r.splits[0]/60).toFixed(2)+' s / Sweeper '+(r.splits[1]/60).toFixed(2)+
    ' s / Runout '+(r.splits[2]/60).toFixed(2)+' s / '+(r.jetTicks?'Jet used':'No jet')+
    (relayUsesTide(run.variant)?' / '+(r.tidalTicks>=12?'Current used':'Sheltered line'):'')+
    '\n'+r.runout+' / '+(r.splits[3]/60).toFixed(2)+' s after jet split / '+Math.round(r.entryKmh)+' km/h at gantry'+
    (r.runoutMiss?' / '+r.runoutMiss:'')+(r.earlyGateMisses?' / RECOVERED '+r.earlyGateMisses.join(' + '):'')+(r.finishGate?'\n'+(r.finishRecovery?'RECOVERED VIA '+r.finishRecovery:r.finishGate)+' / '+(r.splits[4]/60).toFixed(2)+' s beyond '+(r.runoutMiss?'the apron':'the gantry')+' / '+Math.round(r.finishKmh)+' km/h':'')+' / unranked.'+
    (r.heatRelay?'\nHeat Relay: '+(r.heatRelay.complete?'COMPLETE':r.heatRelay.ready?'NOT CLEAN':'NOT COMPLETE')+' / '+Math.floor(r.heatRelay.collected*100)+'% collected / '+Math.floor(r.heatRelay.burned*100)+'% runout jet / target 12% + 8%':'')+
    (run.reference?(r.misses?(r.finishGate||r.earlyGateMisses?'\nRecovery finish: not compared with the clean reference.':'\nRecovery finish: not compared at the gantry.'):r.gridTicks===null?'':'\nFirst clean run: '+relayDelta(r.gridTicks-run.reference.gateTicks.at(-1))+' / '+(r.points-run.reference.points>0?'+':'')+(r.points-run.reference.points)+' banked points vs reference.'):
      cleanRelayReference(run)?'\nFirst clean run saved for this terrain and line guide until you close or reload.':
      !r.misses&&!r.walls&&relayCoach(run)?'\nClean finish on the other line; this guide\'s practice reference was not saved.':'')};
}
