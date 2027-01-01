import assert from 'node:assert/strict';
import {InputDevices} from '../src/input.js';
import {BTN} from '../src/constants.js';

const input = Object.create(InputDevices.prototype);
let pads;
let reads = 0;
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: {getGamepads: () => { reads++; return pads; }},
});
const pad = (mapping, connected, pressed) => ({
  mapping, connected, axes: [0,0],
  buttons: Array.from({length:17}, (_,i) => ({pressed: pressed.includes(i)})),
});
const opts = {jet: BTN.FIRE, handbrake: 0x1000};
const cases = [
  ['standard shoulder', [pad('standard',true,[5])], BTN.FIRE],
  ['null disconnect slot', [null], 0],
  ['stale trigger on disconnected slot', [pad('standard',false,[7])], 0],
  ['stale unmapped slot', [pad('',false,[7])], 0],
  ['legacy connected slot', [pad('',true,[7])], BTN.FIRE],
  ['legacy unmapped slot one', [null,pad('',true,[7])], 0],
  ['standard slot one survives stale slot zero', [pad('',false,[5]),pad('standard',true,[7])], BTN.UP],
];
for (const [label,state,expected] of cases) {
  pads=state;
  reads=0;
  assert.equal(input.practiceGamepadMask(0,opts), expected, label);
  assert.equal(reads,1,'each decision uses one snapshot');
}
pads=[pad('',false,[7])];
assert.equal(input.gamepadMask(0),BTN.FIRE,'historical ranked adapter untouched');
console.log('Eight practice disconnect/legacy compatibility checks passed.');
