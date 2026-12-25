import { roadRecordSuffix } from './road-modes.js';

export const DRIFT = 64;

export function automaticHandbrake(d){
  return d.holdHandbrake===true||d.handling==='drift';
}

export function driftHudCallout(d){
  return d.callout || (automaticHandbrake(d)?'AUTO HANDBRAKE':'HOLD DRIFT IN A TURN')+' / STRAIGHTEN TO BANK';
}

export function freshDrift(){
  return {handling:'ice',initialHandling:'ice',modeChanges:[],banked:0,chain:0,angle:0,quiet:.25,active:0,over:0,callout:''};
}

export function tickDriftScore(d,c,events,dt,finished=false){
  const slip=Math.atan2(c.vx,Math.max(1,c.speed));
  d.angle=(c.slipAngle ?? Math.abs(c.yaw-slip))*180/Math.PI;
  if(c.outside>.42||c.spinT>0||events.some(e=>(e.t==='wall'||e.t==='touch'||e.t==='spin')&&e.mine)){
    if(d.chain>0)d.callout='CHAIN LOST';
    d.chain=0;d.active=0;d.quiet=.25;d.over=0;return;
  }
  const moving=c.speed>8.5 && d.angle>=10 && d.angle<=65;
  if(d.angle>74 && c.speed>4){
    d.over+=dt;d.quiet=0;
    if(d.over>.36 && d.chain>0){d.callout='OVERROTATED';d.chain=0;d.active=0;}
  } else {
    d.over=0;
    if(moving&&!finished){
      d.active+=dt;d.quiet=0;
      if(d.active>.10)d.chain+=dt*c.speed*d.angle*.18*(1+Math.min(2,d.active/2.5));
    } else if(d.angle<8){
      d.quiet+=dt;d.active=0;
      if(d.chain>0&&(d.quiet>.22||finished)){
        d.banked+=d.chain;d.callout='BANKED +'+Math.floor(d.chain);d.chain=0;
      }
    } else {
      d.quiet=0;
    }
  }
}

export function localBest(route,score){
  const key='polydrift.rocket-basin.best.'+route;
  try {
    const best=Math.max(score,Number(globalThis.localStorage?.getItem(key))||0);
    globalThis.localStorage?.setItem(key,String(best));return best;
  } catch {return score;}
}

/** Describe the same record category used by the existing local best key. */
export function driftResult(route, state) {
  const d = state.drift;
  const suffix = roadRecordSuffix(d);
  const key = route + (state.route.basinScale ? '' : state.classicTune ? (d.holdHandbrake ? '/classic/scale-v2/held' : '/classic/scale-v2') : '/classic') + suffix;
  const score = Math.floor(d.banked);
  if(d.xLab)return {title:'BASIN X / '+(state.finished?'LAP COMPLETE':'SESSION OVER'),
    text:score.toLocaleString()+' points / Experimental session. No record saved.'};
  const category = suffix === '/practice-drift' ? 'practice'
    : suffix === '/arsenal' ? 'mixed-handling'
    : suffix ? suffix.slice(1).replace(/^./, c => c.toUpperCase()) : 'Ice';
  return {
    title: (d.driftPractice ? 'DRIFT PRACTICE' : 'DRIFT') +
      (state.finished ? ' LAP COMPLETE' : ' SESSION OVER'),
    text: score.toLocaleString() + ' points / ' + category + ' personal best ' +
      localBest(key, score).toLocaleString()
  };
}
