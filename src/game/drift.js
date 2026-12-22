export const DRIFT = 64;

export function freshDrift(){
  return {banked:0,chain:0,angle:0,quiet:.25,active:0,callout:'HOLD THROTTLE • TAP DRIFT IN A TURN'};
}

export function tickDriftScore(d,c,events,dt,finished=false){
  const slip=Math.atan2(c.vx,Math.max(1,c.speed));
  d.angle=Math.abs(c.yaw-slip)*180/Math.PI;
  if(c.outside>.42||c.spinT>0||events.some(e=>(e.t==='wall'||e.t==='touch'||e.t==='spin')&&e.mine)){
    if(d.chain>0)d.callout='CHAIN LOST';
    d.chain=0;d.active=0;d.quiet=.25;return;
  }
  const moving=c.speed>13 && c.speed<83 && d.angle>=11 && d.angle<=54;
  if(moving&&!finished){
    d.active+=dt;d.quiet=0;
    if(d.active>.10)d.chain+=dt*c.speed*d.angle*.18*(1+Math.min(2,d.active/2.5));
  } else {
    d.quiet+=dt;d.active=0;
    if(d.chain>0&&(d.quiet>.24||finished)){
      d.banked+=d.chain;d.callout='BANKED +'+Math.floor(d.chain);d.chain=0;
    }
  }
}

export function localBest(route,score){
  const key='polydrift.local.best.'+route;
  try {
    const best=Math.max(score,Number(globalThis.localStorage?.getItem(key))||0);
    globalThis.localStorage?.setItem(key,String(best));return best;
  } catch {return score;}
}

