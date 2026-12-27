// A continuous unranked run on The Pass. Beacons never change collision.
const lanes=Object.freeze([
  Object.freeze({name:'LEFT LINE',lo:-18,hi:-5}),
  Object.freeze({name:'RIGHT LINE',lo:5,hi:18}),
]);
export const RELAY=Object.freeze({route:'pass',spawn:6160,gates:Object.freeze([
  {at:6410,name:'APPROACH',hint:'BUILD SPEED',half:18},
  {at:6810,name:'REVERSAL',hint:'SET UP EITHER SWEEPER LINE',half:18},
  {at:7365,name:'SWEEPER SPLIT',hint:'TAKE LEFT OR RIGHT',half:18,lanes},
  {at:7620,name:'JET RUNOUT',hint:'JET OPTIONAL',half:18},
].map(Object.freeze)),rejoin:Object.freeze({at:7475,half:24,name:'RECOVERY GATE',hint:'AIM FOR THE RED POSTS'})});
export function startBasinRelay(){
  return {previous:RELAY.spawn,previousX:0,splits:[],walls:0,bankAtEntry:0,jetTicks:0,line:null,misses:0,recovering:false,result:null};
}
export function stepBasinRelay(run,tick,car,banked,wall){
  if(run.result||!Number.isFinite(car.s)||!Number.isFinite(car.x))return run.result;
  const before=run.previous,oldX=run.previousX,s=car.s,cursor=run.splits.length;
  run.previous=s;
  run.previousX=car.x;
  if(wall)run.walls++;
  const gate=relayGate(run);
  const advance=s>before&&s-before<25;
  if(cursor===3&&advance&&car.ice?.boost>0)run.jetTicks++;
  if(!advance||before>=gate.at||s<gate.at)return null;
  const x=oldX+(car.x-oldX)*(gate.at-before)/(s-before);
  if(gate.lanes){
    const lane=gate.lanes.find(({lo,hi})=>x>=lo&&x<=hi);
    if(!lane){run.misses++;run.recovering=true;return null;}
    run.line=lane.name;
  }else if(run.recovering){
    if(Math.abs(x)>gate.half)return null;
    run.line='RECOVERY LINE';
    run.recovering=false;
  }
  if(!cursor)run.bankAtEntry=banked;
  run.splits.push(tick);
  if(run.splits.length===RELAY.gates.length){
    run.result={ticks:tick-run.splits[0],splits:run.splits.slice(1).map((t,i)=>t-run.splits[i]),
      walls:run.walls,points:Math.floor(Math.max(0,banked-run.bankAtEntry)),jetTicks:run.jetTicks,line:run.line,misses:run.misses};
  }
  return run.result;
}
export function relayGate(run){
  return run.recovering?RELAY.rejoin:RELAY.gates[Math.min(run.splits.length,3)];
}
export function relayHUD(run,distance){
  const i=Math.min(run.splits.length,3),{at,name,hint}=relayGate(run);
  const cue=distance>=at?'RE-CROSS FORWARD':hint;
  return 'BASIN RELAY '+(i+1)+'/4 / '+name+' '+Math.max(0,Math.round(at-distance))+'m / '+cue;
}
export function relayResult(run){
  const r=run.result;
  if(!r)return {title:'BASIN RELAY INCOMPLETE',text:'Retry from the grid. Pass every beacon in order.'};
  return {title:r.misses?'BASIN RELAY RECOVERED':r.walls?'BASIN RELAY FINISHED':'CLEAN BASIN RELAY',
    text:'Time '+(r.ticks/60).toFixed(2)+' s / '+r.points+' banked points / '+(r.walls?'Wall contact':'No wall contact')+
    '\n'+r.line+' / Reversal '+(r.splits[0]/60).toFixed(2)+' s / Sweeper '+(r.splits[1]/60).toFixed(2)+
    ' s / Runout '+(r.splits[2]/60).toFixed(2)+' s / '+(r.jetTicks?'Jet used':'No jet')+' / unranked.'};
}
