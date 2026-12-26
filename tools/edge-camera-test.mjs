import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { DRIFT,freshDrift } from '../src/game/drift.js';
import { NITRO,driftCourse,basinHalf } from '../src/game/ice-kart.js';
import { makeRace,step } from '../src/game/sim.js';
import { player,worldOf } from '../src/game/state.js';
import { Renderer } from '../src/render/renderer.js';
import { edgeCameraTarget,easeEdgeCamera,projectedSide } from '../src/render/edge-camera.js';
export function driveCamera(side,visit,route='pass',layout='basin',pulse=35){
 const s=makeRace({route,mode:'qual',seed:9});
 s.drift=freshDrift();
 s.route=driftCourse(s.route,layout,route==='monaco');
 s.lights=0;s.clock=360;s.laps=1;
 const c=player(s);let wall=0;
 const turn=side>0?BTN.RIGHT:BTN.LEFT, counter=side>0?BTN.LEFT:BTN.RIGHT;
 for(let tick=0;tick<280;tick++){
  const steer=tick>=110&&tick<110+pulse?turn:tick>=110+pulse&&tick<118+pulse?counter:0;
  const power=tick<110||tick>151;
  const mask=steer|(power?BTN.UP:0)|(steer===turn?DRIFT:0)|(layout==='basin'&&tick===109?NITRO:0);
  step(s,mask);wall+=Number(s.events.some(e=>e.t==='wall'));visit(s,c,tick,wall);
 }
}

export function anchorOf(s,c){
 const a=worldOf(s.route,c.s,c.x),spine=worldOf(s.route,c.s,0);
 return {x:a.x,y:spine.y+.8,z:a.z};
}

function unit(){
 const center=edgeCameraTarget(0,12,{horizontal:.96,bearing:.6,depth:10});
 assert.deepEqual(center,{lift:0,pitch:0,pan:0});
 const r=edgeCameraTarget(10,12,{horizontal:1,bearing:.52,depth:10});
 const l=edgeCameraTarget(-10,12,{horizontal:-1,bearing:-.52,depth:10});
 assert.equal(r.lift,l.lift);assert.equal(r.pitch,l.pitch);assert.equal(r.pan,-l.pan);
 assert.ok(r.pan>0&&r.pan<=.087&&r.lift<=.29&&r.pitch<=.0105);
 assert.equal(edgeCameraTarget(10,12,{horizontal:1,bearing:.52,depth:-1}).pan,0);
 assert.equal(easeEdgeCamera({lift:0,pitch:0,pan:0},r,0).pan,0);
 let whole={lift:0,pitch:0,pan:0},split={...whole};
 for(let i=0;i<60;i++)whole=easeEdgeCamera(whole,r,1);
 for(let i=0;i<120;i++)split=easeEdgeCamera(split,r,.5);
 assert.ok(Math.abs(whole.pan-split.pan)<1e-9);
 const comparisons=[];
 for(const [route,layout] of [['pass','basin'],['monaco','classic']])for(const side of [-1,1]){
  for(const wh of [[1200,750],[390,740]]){
   const [w,h]=wh;
   const fake=Object.create(Renderer.prototype);fake.rt={w,h};fake.reset();
   let max={pan:0,gain:0,lift:0,firstTick:null,wallAtFirst:null,hit:0};
   driveCamera(side,(s,c,k,wall)=>{
     const old=[c.x,c.s,c.speed,c.yaw,s.tick,s.drift.banked];
     const cam=fake.follow(s,c), base=fake.cam;
     assert.deepEqual([c.x,c.s,c.speed,c.yaw,s.tick,s.drift.banked],old);
     const anchor=anchorOf(s,c);
     const oldX=projectedSide(base,anchor,fake.rt.focal,w).horizontal;
     const newX=projectedSide(cam,anchor,fake.rt.focal,w).horizontal;
     max.lift=Math.max(max.lift,cam.y-base.y);
     max.pan=Math.max(max.pan,Math.abs(cam.yaw-base.yaw));
     max.gain=Math.max(max.gain,Math.abs(oldX)-Math.abs(newX));
     if(Math.abs(oldX)>.63&&Math.abs(newX)<Math.abs(oldX)-.03){
       max.hit++;
       if(max.firstTick===null){max.firstTick=k;max.wallAtFirst=wall;}
     }
     assert.ok(cam.y-base.y<=.290001&&cam.pitch-base.pitch<=.010501&&Math.abs(cam.yaw-base.yaw)<=.087001);
   },route,layout);
   comparisons.push({route,layout,side,w,h,...max});
  }
 }
 console.log(JSON.stringify(comparisons,null,2));
 assert.ok(comparisons.filter(c=>c.hit>0).length>=4,'matched wide frames must gain breathing room');
}
if(globalThis.process?.argv?.[1]?.endsWith('edge-camera-test.mjs'))unit();
