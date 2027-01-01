export const JET_EXIT=Object.freeze({route:'coast',spawn:1160,entry:1400,release:1820,finish:2110,reserve:.50});
export function startJetExit(){
 return {previous:JET_EXIT.spawn,entry:null,release:null,charge:null,exitJetTicks:0,walls:0,result:null};
}
export function stepJetExit(run,tick,car,wall=false){
 if(run.result||!Number.isFinite(car.s))return run.result;
 const last=run.previous,s=car.s;run.previous=s;
 const forward=s>last&&s-last<20,cross=g=>forward&&last<g&&s>=g;
 if(run.entry===null&&cross(JET_EXIT.entry))run.entry=tick;
 if(run.entry===null)return null;
 if(wall)run.walls++;
 if(run.release===null&&cross(JET_EXIT.release)){
  run.release=tick;run.charge=car.ice?.charge??1;
 }
 // Count real forward jet travel inside the exit corridor. The crossing tick
 // itself started before the release line, and reverse or stationary thrust is
 // not a demonstration of acceleration out of the bend.
 if(run.release!==null&&forward&&last>=JET_EXIT.release&&s<=JET_EXIT.finish&&car.ice?.boost>0)run.exitJetTicks++;
 if(run.release!==null&&cross(JET_EXIT.finish)){
  const qualified=run.charge>=JET_EXIT.reserve&&run.exitJetTicks>=12&&run.walls===0;
  run.result={qualified,ticks:tick-run.entry,split:run.release-run.entry,charge:run.charge,
   jetTicks:run.exitJetTicks,walls:run.walls,speed:Math.round(car.speed*3.6)};
 }
 return run.result;
}
export function jetExitHUD(run,tick,s,charge){
 const near=g=>Math.max(0,Math.round(g-s))+'m',fuel=Math.round(charge*100)+'%';
 if(run.entry===null)return 'JET EXIT / START '+near(JET_EXIT.entry)+' / '+fuel;
 if(run.release===null)return 'SAVE '+(JET_EXIT.reserve*100)+'% / BEND EXIT '+near(JET_EXIT.release)+' / '+fuel;
 return (run.charge<JET_EXIT.reserve?'RESERVE MISSED':run.exitJetTicks>=12?'JET BANKED':'JET NOW')+
  ' / FINISH '+near(JET_EXIT.finish)+' / '+fuel+' / '+((tick-run.entry)/60).toFixed(1)+'s';
}
export function jetExitResult(run){
 const r=run.result;
 if(!r)return {title:'JET EXIT INCOMPLETE',text:'Retry from the same approach.'};
 const why=r.qualified?'Clean exit':r.walls?'Wall contact':r.charge<JET_EXIT.reserve?'Less than half a tank at the bend exit':'Hold jet while driving forward from the bend exit to the finish';
 return {title:r.qualified?'JET EXIT CLEARED':'JET EXIT ATTEMPT',text:
  why+' / '+(r.ticks/60).toFixed(2)+'s / '+Math.round(r.charge*100)+'% at release / '+r.speed+' km/h at finish.'};
}
