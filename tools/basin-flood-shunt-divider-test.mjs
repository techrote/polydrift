import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawBasinRelay} from '../src/render/coast-catch-gate.js';
import {md} from '../src/render/colour.js';
import { BTN } from '../src/constants.js';
import { makeRace,step } from '../src/game/sim.js';
import { player,worldOf } from '../src/game/state.js';
import { freshDrift } from '../src/game/drift.js';
import { driftCourse,wrapAngle } from '../src/game/ice-kart.js';
import { setRoadMode } from '../src/game/road-modes.js';
import * as R from '../src/game/basin-relay.js';
const {RELAY,FLOOD_RETURN,FLOOD_SHUNT,riftCutCourse,floodLead,floodRunout,startBasinRelay,stepBasinRelay}=R;
function drive(choice){
 const state=makeRace({route:RELAY.route,mode:'qual',seed:9});
 state.drift=freshDrift();state.drift.handling=state.drift.initialHandling='ice';
 state.route=riftCutCourse(driftCourse(state.route,'basin'));state.basinRelay=startBasinRelay('floodgate');
 state.laps=1;state.clock=360;state.lights=60;const c=player(state),run=state.basinRelay;
 Object.assign(c,{s:RELAY.spawn,x:0,lap:0});let switched=false,trace=[],walls=[];const digest=createHash('sha256');let cue=null,beforeHit=null;
 for(let i=0;i<5000&&!run.result;i++){
  if(!switched&&c.s>=6810){setRoadMode(state,'grip');switched=true;}
  const v=c.speed,now=worldOf(state.route,c.s,c.x),look=c.s+Math.max(22,v*.63);
  let bias=c.s<7370?floodLead(look,1):c.s<7930?floodRunout(Math.min(7905,look),1):0;
  if(run.runoutMiss)bias=choice==='left'?-18:choice==='wrong'?(run.shuntDividerContact?0:c.s<8236?-13.0:0):0;
  const aim=worldOf(state.route,look,bias),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
  const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
      .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
  const bend=Math.abs(wrapAngle(worldOf(state.route,c.s+v*1.14+25,0).a-now.a));
  const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
  const target=run.runoutMiss?(choice==='left'?51:run.shuntDividerContact&&c.s<8234?35:60):c.s>=6430&&c.s<6720?Math.min(raw,56):raw;
  const mask=(steer<-.048?BTN.LEFT:steer>.048?BTN.RIGHT:0)|(v>target+3?BTN.DOWN:0)|(v<target?BTN.UP:0);
  step(state,mask);
  if(run.greenTick===null&&state.lights<=0)run.greenTick=state.tick;
  const wall=state.events.some(e=>e.mine&&e.t==='wall');stepBasinRelay(run,state.tick,c,state.drift.banked,wall);
  digest.update(JSON.stringify([mask,c.s,c.x,c.speed,c.ice?.heading,c.ice?.vx,c.ice?.vz,state.drift.banked,wall])+'\n');
  if(wall){walls.push([i,c.s,c.x,c.speed]);if(!cue&&run.shuntDividerContact){cue=R.relayHUD(run,c.s,c,state.tick);beforeHit=v;}}if(c.s>8130&&i%8===0)trace.push([i,c.s,c.x,c.speed]);
  if(c.s>FLOOD_RETURN.to+3)break;
 }
 assert.ok(run.result);assert.equal(run.result.misses,1);assert.equal(run.result.runoutMiss,'Too fast at gantry');assert.ok(!R.cleanRelayReference(run));
 return {choice,finish:c.s,x:c.x,speed:c.speed,gridTicks:run.result.gridTicks,points:run.result.points,walls:run.result.walls,runout:run.result.runout,divider:!!run.shuntDividerContact,firstWall:walls[0]??null,beforeHit,cue,digest:digest.digest('hex')};
}
const stock=process.argv.includes('--stock'),rows=['centre','left','wrong'].map(drive);
console.log(JSON.stringify(rows));
assert.deepEqual(rows.slice(0,2).map(r=>r.digest),[
 '5dd149d1183ad1d984632618aa41670fd1eed1853af585fda7d0e8ac9e879c51',
 '229afd6f87973624a5b415ea2a19be44ddbb4a5c36be08b76d637a181c77302e',
]);
assert.equal(rows[0].runout,'DRAINAGE RETURN');assert.equal(rows[0].gridTicks,1677);assert.equal(rows[0].walls,0);
assert.equal(rows[1].runout,'LEFT SERVICE SHUNT');assert.equal(rows[1].gridTicks,1728);assert.equal(rows[1].walls,0);
assert.equal(rows[2].runout,'DRAINAGE RETURN');
if(stock){assert.equal(rows[2].walls,0);assert.equal(rows[2].gridTicks,1702);}
else{
 assert.equal(rows[2].walls,1);assert.ok(rows[2].divider&&rows[2].beforeHit>59&&rows[2].firstWall[3]<50);
 assert.match(rows[2].cue,/SPLITTER HIT \/ STEER RIGHT \/ BRAKE/);
 const d=R.FLOOD_SHUNT_DIVIDER;
 assert.equal(R.relayObstacleHit('floodgate',d.from-8,-18,d.to+6,-18,1.05),null);
 assert.equal(R.relayObstacleHit('floodgate',d.from-8,0,d.to+6,0,1.05),null);
 for(const variant of ['open','rift-cut','tidal-reach','rift-tide','foundry'])assert.equal(R.relayObstacleHit(variant,d.from-8,d.centre,d.to+6,d.centre,1.05),null);
 const hit=R.relayObstacleHit('floodgate',d.from-8,d.centre+.15,d.shoulder+2,d.centre+.15,1.05);
 assert.ok(hit?.shuntDivider&&hit.ns<0&&hit.nx>0&&Math.abs(hit.nx)>.9);
 assert.ok(d.to+1.05<FLOOD_RETURN.at&&d.centre-d.half>FLOOD_SHUNT.centre+FLOOD_SHUNT.half&&d.centre+d.half<-FLOOD_RETURN.half);
 // Exercise the real drawing function, recording emitted original world vertices.
 const state=makeRace({route:RELAY.route,mode:'qual',seed:9});state.route=riftCutCourse(driftCourse(state.route,'basin'));
 const car=player(state);car.s=d.from-28;car.x=0;
 const draw=variant=>{state.basinRelay=startBasinRelay(variant);Object.assign(state.basinRelay,{splits:[1,2,3,4],runoutMiss:'Too fast at gantry',apronTick:5});
 const quads=[],g={emissive:0,quad(...args){quads.push(args)}};drawBasinRelay(g,state,car);return quads;};
 const quads=draw('floodgate'),xyz=(s,x,h)=>{const p=worldOf(state.route,s,x,h);return [p.x,p.y,p.z]};
 const find=(points,color)=>quads.some(a=>JSON.stringify(a)===JSON.stringify([...points.flatMap(p=>xyz(...p)),color]));
 assert.ok(find([[d.from,d.centre,1.25],[d.shoulder,d.centre+d.half,1.25],[d.shoulder,d.centre-d.half,1.25],[d.from,d.centre,1.25]],md(128,154,153)),'actual emitted exact nose top');
 assert.ok(find([[d.shoulder,d.centre-d.half,1.25],[d.shoulder,d.centre+d.half,1.25],[d.shoulder+13,d.centre+d.half,1.25],[d.shoulder+13,d.centre-d.half,1.25]],md(55,78,88)),'actual emitted exact body footprint');
 assert.ok(!draw('open').some(a=>JSON.stringify(a.at(-1))===JSON.stringify(md(55,78,88))));
}
const normal=makeRace({route:'pass',mode:'qual',seed:9}),cn=player(normal),h=createHash('sha256');
for(let i=0;i<180;i++){step(normal,i<120?BTN.UP:BTN.RIGHT|BTN.UP);h.update(JSON.stringify([cn.s,cn.x,cn.speed,normal.tick,normal.events]));}
const classic=h.digest('hex');assert.equal(classic,'4977473978b0cb38c7620dc885c4852a00bf859b1e2b204e791e4183e3d39109');console.log('CLASSIC',classic);

