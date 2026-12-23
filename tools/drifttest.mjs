import assert from 'node:assert/strict';
import { DRIFT, freshDrift, tickDriftScore } from '../src/game/drift.js';
import { makeRace, step } from '../src/game/sim.js';
import { player,worldOf } from '../src/game/state.js';
import { BTN } from '../src/constants.js';
import { NITRO,basinHalf,rocketBasin } from '../src/game/ice-kart.js';
import { ocean } from '../src/game/plasma-ocean.js';
function scenario() {
 const s=makeRace({route:'pass',mode:'qual',seed:9});
 s.drift=freshDrift();s.route=rocketBasin(s.route);s.lights=0;s.clock=180;s.laps=1;
 const c=player(s);c.s=0;c.lap=0;c.x=0;return s;
}
function steerCase(turn,hand) {
 const s=scenario(),c=player(s);
 for(let i=0;i<130&&c.speed<17.25;i++)step(s,BTN.UP);
 const entry=c.speed;
 let peak=0,fittedSteering=0;
 for(let i=0;i<19;i++){
  step(s,BTN.UP|turn|(hand?DRIFT:0));
  peak=Math.max(peak,s.drift.angle);fittedSteering=Math.max(fittedSteering,Math.abs(c.ice.omega));
 }
 let catchTime=null;
 for(let i=0;i<100;i++){
  const counter=turn===BTN.RIGHT?BTN.LEFT:BTN.RIGHT;
  step(s,(i<19?counter:0)|(i<50?BTN.UP:0));
  peak=Math.max(peak,s.drift.angle);
  if(s.drift.angle<5&&catchTime===null)catchTime=(i+1)/60;
 }
 assert.ok(Math.abs(c.x)<basinHalf(worldOf(s.route,c.s,c.x).node,s.route));
 return {entry,peak,catchTime,fittedSteering,points:s.drift.banked,x:c.x};
}
const left=steerCase(BTN.LEFT,true),right=steerCase(BTN.RIGHT,true),normal=steerCase(BTN.RIGHT,false);
for(const arm of [left,right]){
 assert.ok(arm.peak>15&&arm.peak<36);
 assert.ok(arm.catchTime>0&&arm.catchTime<.65);
 assert.ok(arm.points>20);
}
assert.ok(right.peak>normal.peak+10);
let plain=scenario(),charged=scenario();
for(const s of [plain,charged])for(let i=0;i<98&&player(s).speed<14.4;i++)step(s,BTN.UP);
const start=player(charged).ice.charge;
step(plain,BTN.UP);
step(charged,BTN.UP|NITRO);
const first=player(charged);
assert.ok(first.jet>0&&first.ice.charge<start);
assert.ok(first.speed>player(plain).speed+.30);
for(let i=0;i<69;i++){step(plain,0);step(charged,NITRO);}
assert.ok(player(charged).speed>player(plain).speed+4);
assert.ok(first.jet>0&&first.ice.charge<.45, 'a held jet continues and spends fuel over time');
step(charged,0);
assert.equal(first.jet,0,'jet stops on the first released tick');
const released=first.ice.charge;
for(let i=0;i<15;i++)step(charged,0);
assert.ok(first.ice.charge>released,'released jet regenerates');
step(charged,NITRO);
assert.ok(first.jet>0,'renewed press lights immediately');
const wall=scenario(),outside=player(wall);outside.x=basinHalf(worldOf(wall.route,0,0).node,wall.route)-1.0;
for(let i=0;i<45;i++)step(wall,BTN.UP|BTN.RIGHT|DRIFT);
assert.ok(Math.abs(outside.x)<=basinHalf(worldOf(wall.route,outside.s,outside.x).node,wall.route)+.01);
assert.notEqual(ocean(10,13,0).y,ocean(10,13,2).y);
const d=freshDrift(),c={vx:-2,yaw:.37,speed:22,outside:0,spinT:0};
for(let i=0;i<40;i++)tickDriftScore(d,c,[],1/60);
assert.ok(d.chain>45);
tickDriftScore(d,c,[{t:'wall',mine:true}],1/60);
assert.equal(d.chain,0);assert.equal(d.banked,0);assert.equal(d.callout,'CHAIN LOST');
console.log(JSON.stringify({left,right,normal,jetDelta:player(charged).speed-player(plain).speed},null,2));
console.log('Ice handling, clean banking, directional jet, hold, release and recharge, and wall test passed.');
