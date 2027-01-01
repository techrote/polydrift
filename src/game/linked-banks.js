// Free Basin only. Observe two stock banks; never add points or change grip.
const WINDOW=8*60;
export function observeLinkedBanks(run,tick,car,drift,events){
 const earned=drift.banked-run.banked;
 run.banked=drift.banked;
 if(events.some(e=>e.mine&&['wall','touch','spin'].includes(e.t))||car.spinT>0||car.outside>.42){
  run.last=null;run.peak=0;return;
 }
 if(run.last&&tick-run.last.tick>WINDOW)run.last=null;
 if(earned>0){
  const sign=Math.sign(run.peak);
  if(Math.abs(run.peak)>=30){
   if(run.last&&run.last.sign!==sign){
    run.links++;run.flashUntil=tick+120;run.last=null;
   }else run.last={sign,tick};
  }else run.last=null;
  run.peak=0;
 }else if(drift.chain<=0)run.peak=0;
 else if(car.ice){
  const {vx,vz,heading}=car.ice;
  const angle=Math.atan2(vx*Math.cos(heading)-vz*Math.sin(heading),vx*Math.sin(heading)+vz*Math.cos(heading))*180/Math.PI;
  if(Math.abs(angle)>Math.abs(run.peak))run.peak=angle;
 }
}
export function newLinkedBanks(){return {banked:0,peak:0,last:null,links:0,flashUntil:0};}
export function linkedBankCue(run,tick){
 if(tick<run.flashUntil)return 'LINKED '+run.links;
 if(run.last)return 'BANK THE OTHER WAY';
 return '';
}
