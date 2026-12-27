// A continuous unranked run on The Pass. Beacons never alter collision.
export const RELAY=Object.freeze({route:'pass',spawn:6160,gates:Object.freeze([
  {at:6410,name:'APPROACH',hint:'BUILD SPEED',half:18},
  {at:6810,name:'REVERSAL',hint:'HOLD ICE OR SWITCH TO GRIP',half:18},
  {at:7365,name:'SWEEPER',hint:'STAY SETTLED THROUGH THE BEND',half:18},
  {at:7620,name:'JET RUNOUT',hint:'JET OPTIONAL / KEEP A CLEAN EXIT',half:18},
].map(Object.freeze))});
export function startBasinRelay(){
  return {previous:RELAY.spawn,splits:[],walls:0,bankAtEntry:0,jetTicks:0,result:null};
}
export function stepBasinRelay(run,tick,car,banked,wall){
  if(run.result||!Number.isFinite(car.s))return run.result;
  const before=run.previous,s=car.s,cursor=run.splits.length;
  run.previous=s;
  if(wall)run.walls++;
  const gate=RELAY.gates[cursor];
  const advance=s>before&&s-before<25;
  if(cursor===3&&advance&&car.ice?.boost>0)run.jetTicks++;
  if(!advance||before>=gate.at||s<gate.at)return null;
  if(!cursor)run.bankAtEntry=banked;
  run.splits.push(tick);
  if(run.splits.length===RELAY.gates.length){
    run.result={ticks:tick-run.splits[0],splits:run.splits.slice(1).map((t,i)=>t-run.splits[i]),
      walls:run.walls,points:Math.floor(Math.max(0,banked-run.bankAtEntry)),jetTicks:run.jetTicks};
  }
  return run.result;
}
export function relayHUD(run,distance){
  const i=Math.min(run.splits.length,3),{at,name,hint}=RELAY.gates[i];
  const cue=distance>=at?'RE-CROSS FORWARD':hint;
  return 'BASIN RELAY '+(i+1)+'/4 / '+name+' '+Math.max(0,Math.round(at-distance))+'m / '+cue;
}
export function relayResult(run){
  const r=run.result;
  if(!r)return {title:'BASIN RELAY INCOMPLETE',text:'Retry from the grid. Pass every beacon in order.'};
  return {title:r.walls?'BASIN RELAY FINISHED':'CLEAN BASIN RELAY',
    text:`Time ${(r.ticks/60).toFixed(2)} s / ${r.points} banked points / ${r.walls?'Contact on course':'No wall contact'}`+
    '\nReversal '+(r.splits[0]/60).toFixed(2)+' s / Sweeper '+(r.splits[1]/60).toFixed(2)+
    ' s / Runout '+(r.splits[2]/60).toFixed(2)+' s / '+(r.jetTicks?'Jet used':'No jet')+' / unranked.'};
}
