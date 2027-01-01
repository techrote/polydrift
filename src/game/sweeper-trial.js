// Fixed section on the shipped Pass Rocket Basin; no track or physics changes.
export const SWEEPER = Object.freeze({route:'pass', spawn:6580, entry:6830, exit:7365});

export function startSweeper() {
  return {previous:SWEEPER.spawn, entryTick:null, bankAtEntry:0, result:null};
}

export function stepSweeper(drill, tick, distance, banked) {
  if(drill.result || !Number.isFinite(distance)) return drill.result;
  const last=drill.previous;
  drill.previous=distance;
  // Count actual forward movement over ordered gates. A wrap or reverse visit is not a finish.
  if(distance<=last || distance-last>25) return null;
  if(last<SWEEPER.entry && distance>=SWEEPER.entry){
    drill.entryTick=tick;
    drill.bankAtEntry=banked;
  }
  if(drill.entryTick!==null && last<SWEEPER.exit && distance>=SWEEPER.exit){
    drill.result={ticks:tick-drill.entryTick, points:Math.floor(Math.max(0,banked-drill.bankAtEntry))};
  }
  return drill.result;
}

export function sweeperHUD(drill,tick,distance) {
  const metres=gate=>Math.max(0,Math.round(gate-distance))+'m';
  if(drill.entryTick===null)return 'SWEEPER / START '+metres(SWEEPER.entry);
  return 'SWEEPER '+((tick-drill.entryTick)/60).toFixed(1)+'s / EXIT '+metres(SWEEPER.exit);
}

export function sweeperResult(drill) {
  const result=drill.result;
  return result?{title:'SWEEPER TRIAL COMPLETE',text:(result.ticks/60).toFixed(2)+' s / '+result.points.toLocaleString()+' banked points / practice only'}
    :{title:'SWEEPER TRIAL ENDED',text:'The exit was not reached. Try again from the same approach.'};
}
