import assert from 'node:assert/strict';
import { driftResult, freshDrift } from '../src/game/drift.js';

const records = new Map();
globalThis.localStorage = {
  getItem: key => records.get(key),
  setItem: (key, value) => records.set(key, value)
};
const result = (route, props, { classic = false, done = true } = {}) =>
  driftResult(route, {
    finished: done, route: { basinScale: classic ? 0 : 1 },
    drift: { ...freshDrift(), banked: 12.95, ...props }
  });
const base = 'polydrift.rocket-basin.best.';
assert.deepEqual(result('monza', {}), {
  title: 'DRIFT LAP COMPLETE', text: '12 points / Ice personal best 12'
});
const practice = {
  driftPractice: true, initialHandling: 'drift', modeChanges: [{ to: 'ice' }], banked: 35
};
assert.deepEqual(result('monza', practice, { done: false }), {
  title: 'DRIFT PRACTICE SESSION OVER', text: '35 points / practice personal best 35'
});
assert.deepEqual(result('monza', { ...practice, banked: 21 }), {
  title: 'DRIFT PRACTICE LAP COMPLETE', text: '21 points / practice personal best 35'
});
assert.equal(result('monza', { initialHandling: 'grip' }).text, '12 points / Grip personal best 12');
assert.equal(result('monza', { initialHandling: 'slide' }).text, '12 points / Slide personal best 12');
assert.equal(result('monza', { modeChanges: [{ to: 'grip' }] }).text,
  '12 points / mixed-handling personal best 12');
assert.equal(result('monza', practice, { classic: true }).title, 'DRIFT PRACTICE LAP COMPLETE');
assert.deepEqual(Object.fromEntries(records), {
  [base + 'monza']: '12', [base + 'monza/practice-drift']: '35',
  [base + 'monza/grip']: '12', [base + 'monza/slide']: '12',
  [base + 'monza/arsenal']: '12', [base + 'monza/classic/practice-drift']: '35'
});
console.log('Drift result copy, completion states and all six existing key variants pass.');
