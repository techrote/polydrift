import assert from 'node:assert/strict';
import {CLASSIC_TUNE, courseTune, fixedClassicTune, holdHandbrakeByDefault, initialRoadHandling, sanitizeRc} from '../src/game/rc-tuning.js';
import {driftCourse, NITRO} from '../src/game/ice-kart.js';
import {makeRace,step} from '../src/game/sim.js';
import {DRIFT,freshDrift,driftResult} from '../src/game/drift.js';
import {ROUTES,player} from '../src/game/state.js';
import {BTN} from '../src/constants.js';
const expected={"bodyScale": 0.5, "collisionScale": 0.4, "cameraBack": 2.4, "cameraHeight": 1, "cameraAhead": 12, "cameraFov": 45, "cameraPitch": 2, "cameraResponse": 0.2, "cameraShake": 0.04, "edgeAssist": 1, "driveTop": 600, "jetTop": 900, "driveLow": 82, "driveHigh": 64, "curveStart": 300, "curveEnd": 900, "curveShape": 1, "topTaper": 1, "brake": 1, "steer": 1.6, "grip": 1.2, "jetThrust": 0.6, "jetFuel": 0.4};
assert.equal(initialRoadHandling('auto'),'ice');
assert.equal(initialRoadHandling('slide'),'slide');
assert.equal(holdHandbrakeByDefault('drift',true),true);
assert.equal(holdHandbrakeByDefault('drift',false),false);
assert.equal(holdHandbrakeByDefault('rc',true),true);
assert.deepEqual(CLASSIC_TUNE,expected);assert.deepEqual(sanitizeRc({}),expected);
for(const [key,entry] of Object.entries(ROUTES)) {
 const r=makeRace({route:key,mode:'qual',seed:4}).route;
 assert.equal(driftCourse(r,'classic',entry.real),r);
 assert.equal(fixedClassicTune('drift',r),CLASSIC_TUNE);
 assert.equal(fixedClassicTune('drift',driftCourse(r,'auto',entry.real)),entry.real?CLASSIC_TUNE:undefined);
 assert.equal(fixedClassicTune('drift',driftCourse(r,'basin',entry.real)),undefined);
 for(const mode of ['gp','qual','rc']) assert.equal(fixedClassicTune(mode,r),undefined);
}
const race=()=>Object.assign(makeRace({route:'monza',mode:'qual',seed:4}),{drift:freshDrift(),lights:0,clock:360,laps:1});
const fixed=race(),custom=race(); fixed.classicTune=CLASSIC_TUNE;fixed.drift.holdHandbrake=true;custom.rc=sanitizeRc({});
for(let i=0;i<240;i++){
 const mask=BTN.UP|(i<200?NITRO:0);step(fixed,mask);step(custom,mask|DRIFT);
 assert.deepEqual(player(fixed).ice,player(custom).ice);
}
assert.equal(courseTune(fixed),CLASSIC_TUNE);
const userRc=sanitizeRc({collisionScale:2});
assert.equal(courseTune({rc:userRc,classicTune:CLASSIC_TUNE}),userRc);
const keys=[];globalThis.localStorage={getItem:()=>0,setItem:(k)=>keys.push(k)};
driftResult('monza',fixed);driftResult('monza',race());
assert.ok(keys[0].endsWith('/classic/scale-v2/held'));assert.ok(keys[1].endsWith('/classic'));
console.log('Classic preset: 23 exact fields, 27 original layouts, RC parity, isolated records and unchanged basin/arcade routing.');
