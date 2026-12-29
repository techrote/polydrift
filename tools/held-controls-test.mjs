import assert from 'node:assert/strict';
import {JetKeys,isShiftJet,isPracticeShiftJet} from '../src/game/jet-keys.js';
import {BTN} from '../src/constants.js';
import {InputDevices,PRESETS,DRIVE_ALIASES} from '../src/input.js';
import {resolveRoadKeys} from '../src/game/road-keys.js';
import {makeRace,step} from '../src/game/sim.js';
import {player} from '../src/game/state.js';
import {freshDrift,DRIFT} from '../src/game/drift.js';
import {rocketBasin,NITRO} from '../src/game/ice-kart.js';
function make(mode='ice') {
 const s=makeRace({route:'pass',mode:'qual',seed:9});s.route=rocketBasin(s.route);s.drift=freshDrift();s.lights=0;s.clock=360;s.laps=1;
 s.drift.initialHandling=s.drift.handling=mode;s.drift.driftPractice=mode==='drift';
 return s;
}
const input=new InputDevices([PRESETS[1].bindings,PRESETS[1].bindings],{drivingAliases:true});
for(const [wasd,arrow,bit] of [['KeyW','ArrowUp',BTN.UP],['KeyS','ArrowDown',BTN.DOWN],['KeyA','ArrowLeft',BTN.LEFT],['KeyD','ArrowRight',BTN.RIGHT]]) {
 input.down=new Set([wasd]);assert.equal(input.mask(0),bit);
 input.down=new Set([arrow]);assert.equal(input.mask(0),bit);
 assert.ok(input.swallow.has(wasd));
}
input.down=new Set(['KeyW','ArrowLeft']);assert.equal(input.mask(0),BTN.UP|BTN.LEFT);input._onBlur();assert.equal(input.mask(0),0);
assert.notEqual(resolveRoadKeys(['KeyW','Digit2','Digit3'],Object.keys(DRIVE_ALIASES))[0],'KeyW');
const auto=make('drift'),manual=make('drift'),ice=make();
for(let i=0;i<80;i++) {
 const mask=BTN.UP|(i>30&&i<48?BTN.RIGHT:0);
 step(auto,mask);step(manual,mask|DRIFT);step(ice,mask);
 assert.deepEqual(player(auto).ice,player(manual).ice);
}
assert.ok(player(auto).ice.brake>.99);assert.equal(player(ice).ice.brake,0);
const charged=make(),car=player(charged);let events=0;
for(let i=0;i<120;i++){
 step(charged,NITRO);
 assert.ok(car.jet>0);
 events+=charged.events.filter(e=>e.t==='nitro').length;
}
assert.equal(events,1);assert.ok(car.ice.charge<1e-8&&car.ice.jetSpent);
for(let i=0;i<100;i++){step(charged,NITRO);assert.equal(car.jet,0);}
assert.ok(car.ice.charge>.08);
step(charged,0);assert.equal(car.jet,0);
step(charged,NITRO);assert.ok(car.jet>0);
step(charged,0);assert.equal(car.jet,0);
console.log('Verified both steering layouts, automatic held-drift parity, no jet latch on release, empty-tank protection and re-ignition.');

const keys=new JetKeys(), shiftRace=make(), shiftCar=player(shiftRace);
input.setBindings([PRESETS[1].bindings,PRESETS[1].bindings]);
input.down=new Set(['ShiftRight','ArrowUp']);
assert.equal(input.mask(0),BTN.SWITCH|BTN.UP);
assert.equal(input.mask(0,isShiftJet),BTN.UP);
assert.equal(keys.press({code:'ShiftRight'}),true);
for(let tick=0;tick<15;tick++)step(shiftRace,input.mask(0,isShiftJet)|(keys.active?NITRO:0));
assert.ok(shiftCar.jet>0&&shiftCar.ice.charge<1&&shiftCar.speed>0);
keys.press({code:'ShiftLeft'});keys.release('ShiftRight');assert.equal(keys.active,true);
keys.release('ShiftLeft');step(shiftRace,BTN.UP|(keys.active?NITRO:0));assert.equal(shiftCar.jet,0);
keys.press({code:'KeyX'});assert.equal(keys.active,true);keys.clear();
keys.press({code:'ShiftLeft',repeat:true});assert.equal(keys.active,false);
assert.equal(keys.press({code:'KeyX'},false),false);
console.log('Both Shift keys deliver real held thrust, release stops it, and old Shift brake does not fire simultaneously.');

for (const code of ['ShiftLeft','ShiftRight']) {
 const remapped={...PRESETS[0].bindings,up:code};
 const action=key=>Object.keys(remapped).find(a=>remapped[a]===key);
 const ignore=key=>isPracticeShiftJet(key,action(key));
 input.setBindings([remapped,PRESETS[1].bindings]);
 input.down=new Set([code]);
 assert.equal(input.mask(0),BTN.UP,'ranked honors the explicit binding');
 assert.equal(input.mask(0,ignore),BTN.UP,'practice also honors it');
 const remappedKeys=new JetKeys();
 assert.equal(remappedKeys.press({code},!action(code),ignore(code)),false);
 assert.equal(remappedKeys.active,false);
 const remappedRace=make();
 for(let tick=0;tick<15;tick++)step(remappedRace,input.mask(0,ignore)|(remappedKeys.active?NITRO:0));
 assert.ok(player(remappedRace).speed>0);
 assert.equal(player(remappedRace).jet,0);
 for(const legacy of [undefined,'fire','switch'])assert.equal(isPracticeShiftJet(code,legacy),true);
 for(const direction of ['up','down','left','right'])assert.equal(isPracticeShiftJet(code,direction),false);
}
console.log('Explicit Shift driving remaps preserve ranked and practice throttle without firing jet.');
