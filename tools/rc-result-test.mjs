import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {freshDrift} from '../src/game/drift.js';
import {driftCourse} from '../src/game/ice-kart.js';
import {rcResult,RC_DEFAULTS} from '../src/game/rc-tuning.js';
import {makeRace,step} from '../src/game/sim.js';
import {formatTime,player} from '../src/game/state.js';

// The practice result must not read or write personal bests.
Object.defineProperty(globalThis, 'localStorage', {
  get() { assert.fail('RC result accessed record storage'); }
});

function run() {
  const state = makeRace({route:'monza', mode:'qual', seed:4});
  state.rc = RC_DEFAULTS;
  state.route = driftCourse(state.route, 'classic', true);
  state.drift = freshDrift();
  state.drift.holdHandbrake = true;
  state.laps = 1; state.lights = 0; state.clock = 360;
  player(state).lap = 0;
  return state;
}
const complete = run();
const car = player(complete);
car.s = complete.route.metres - .15;
car.speed = 12;
complete.elapsed = 5100;
car.lapFrom = 120;
complete.drift.banked = 42;
for(let i=0; i<10&&!complete.finished; i++)step(complete,BTN.UP);
assert.ok(complete.finished && car.last>0,'crossed real Monza timing line in simulation');
assert.equal(car.last, complete.elapsed - 120);
assert.deepEqual(rcResult(complete),{
  title:'RC LAP COMPLETE',
  text:'Lap '+formatTime(car.last)+' / 42 drift points. Unranked; no record saved.'
});

const timedOut = run();
timedOut.clock = 0;
timedOut.drift.banked = 18;
step(timedOut,0);
assert.ok(timedOut.over && !timedOut.finished);
assert.deepEqual(rcResult(timedOut),{
  title:'RC SESSION OVER',
  text:'No completed lap / 18 drift points. Unranked; no record saved.'
});
console.log('RC result: timed game simulation finish, no-lap timeout, and no record access.');
