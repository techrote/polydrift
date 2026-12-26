// The measured left/right reversal in the shipped Pass Rocket Basin.
export const REVERSAL=Object.freeze({route:'pass',spawn:6160,entry:6410,pivot:6810,exit:7205});

export function startReversal(reference=null){
  return {previous:REVERSAL.spawn,entryTick:null,pivotTick:null,bank:0,walls:0,result:null,reference};
}

export function stepReversal(drill,tick,s,banked,wall){
  if(drill.result||!Number.isFinite(s))return drill.result;
  const previous=drill.previous;
  drill.previous=s;
  const forward=s>previous&&s-previous<=25;
  if(forward&&previous<REVERSAL.entry&&s>=REVERSAL.entry){
    drill.entryTick=tick;
    drill.pivotTick=null;
    drill.bank=banked;
    drill.walls=0;
  }
  if(drill.entryTick===null)return null;
  if(wall)drill.walls++;
  if(!forward)return null;
  if(drill.pivotTick===null&&previous<REVERSAL.pivot&&s>=REVERSAL.pivot)drill.pivotTick=tick;
  if(drill.pivotTick!==null&&previous<REVERSAL.exit&&s>=REVERSAL.exit){
    drill.result={ticks:tick-drill.entryTick,first:drill.pivotTick-drill.entryTick,
      points:Math.floor(Math.max(0,banked-drill.bank)),walls:drill.walls};
  }
  return drill.result;
}

export function reversalHUD(drill,tick,s){
  const distance=gate=>Math.max(0,Math.round(gate-s))+'m';
  if(drill.entryTick===null)return (drill.reference?'COMPARE':'HOLD ICE')+' / START '+distance(REVERSAL.entry);
  const elapsed=((tick-drill.entryTick)/60).toFixed(1)+'s';
  if(drill.pivotTick!==null)return elapsed+' / EXIT '+distance(REVERSAL.exit);
  return elapsed+' / REVERSAL '+distance(REVERSAL.pivot);
}

export function reversalResult(drill){
  const {result:r,reference:b}=drill;
  if(!r)return {title:'REVERSAL INCOMPLETE',text:'No comparison saved. Retry from the same approach.'};
  const seconds=t=>(t/60).toFixed(2)+' s';
  const delta=(n,unit)=>(n>0?'+':'')+n+unit;
  const phase=seconds(r.first)+' / '+seconds(r.ticks-r.first);
  const totals=seconds(r.ticks)+' / '+r.points.toLocaleString()+' pts / '+r.walls+' wall ticks';
  const change=r.ticks-b?.ticks;
  const cmp=b?' vs first: '+delta(+(change/60).toFixed(2),' s')+', '+delta(r.points-b.points,' pts')+', '+delta(r.walls-b.walls,' wall ticks')+'.'
    :' Baseline saved for this set. Retry, then try Grip at the reversal.';
  return {title:'REVERSAL LAB COMPLETE',text:totals+'. Splits '+phase+'.'+cmp};
}
