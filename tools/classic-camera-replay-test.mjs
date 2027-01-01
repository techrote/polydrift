import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BTN } from '../src/constants.js';
import { freshDrift } from '../src/game/drift.js';
import { NITRO } from '../src/game/ice-kart.js';
import { CLASSIC_TUNE } from '../src/game/rc-tuning.js';
import { makeRace, step } from '../src/game/sim.js';
import { player, worldOf } from '../src/game/state.js';
import { projectedSide } from '../src/render/edge-camera.js';
import { Renderer } from '../src/render/renderer.js';

// Force no pose or velocity. Record and replay identical legal controls from a
// standing start. The independent camera arm changes only an RC camera knob.
const matrix = [['monaco', 0], ['spa', 0], ['monza', 0]];
function race(route, start, assist) {
  const s = makeRace({ route, mode: 'qual', seed: 9 });
  s.drift = freshDrift();
  s.drift.holdHandbrake = true;
  s.drift.initialHandling = s.drift.handling = 'ice';
  s.classicTune = CLASSIC_TUNE;
  if (assist === 0) s.rc = { ...CLASSIC_TUNE, edgeAssist: 0 };
  s.lights = 0;
  s.clock = 360;
  s.laps = 1;
  const p = player(s);
  p.s = start; p.x = 0; p.speed = 0;
  return s;
}
function snapshot(s) {
  const p = player(s);
  return [s.tick, p.s, p.x, p.speed, p.vx, p.yaw, p.ice, s.drift, s.events];
}
function replay(route, start, side, [w, h], pulse) {
  const tape = Array.from({ length: 215 }, (_, i) => {
    const steer = i >= 52 && i < 52 + pulse ? side : i >= 52 + pulse && i < 70 + pulse ? -side : 0;
    return (i < 52 || i >= 70 + pulse ? BTN.UP : 0)
      | (i >= 11 && i < 38 ? NITRO : 0) | (steer > 0 ? BTN.RIGHT : steer < 0 ? BTN.LEFT : 0);
  });
  const pair = [race(route, start, 0), race(route, start, 1)];
  const renderers = pair.map(() => {
    const r = Object.create(Renderer.prototype);
    r.rt = { w, h }; r.reset(); return r;
  });
  let walls = 0, wide = 0, improved = 0, worsened = 0, outside = [0, 0];
  let noProjection = 0, maxPan = 0;
  const sha = createHash('sha256');
  for (const mask of tape) {
    for (const s of pair) step(s, mask);
    assert.deepEqual(snapshot(pair[0]), snapshot(pair[1]));
    sha.update(JSON.stringify(snapshot(pair[0])));
    const s = pair[0], p = player(s);
    walls += s.events.filter(e => e.t === 'wall' && e.mine).length;
    const track = worldOf(s.route, p.s, p.x), spine = worldOf(s.route, p.s, 0);
    const cams = renderers.map((r, i) => r.follow(pair[i], player(pair[i])));
    assert.deepEqual(snapshot(pair[0]), snapshot(pair[1]));
    const view = cams.map((cam, i) => projectedSide(cam, {
      x: track.x, y: spine.y + .8, z: track.z, // Grade reference, not a mesh visibility test.
    }, renderers[i].rt.focal, w));
    const pan = Math.abs(cams[1].yaw - cams[0].yaw);
    maxPan = Math.max(maxPan, pan);
    assert.ok(pan <= .087001 && (cams[1].y - cams[0].y) <= .290001);
    if (view.some(x => x.depth <= 0)) { noProjection++; continue; }
    const a = Math.abs(view[0].horizontal), b = Math.abs(view[1].horizontal);
    if (a > 1) outside[0]++;
    if (b > 1) outside[1]++;
    if (a > .63) {
      wide++;
      if (a - b > .03) improved++;
      if (b - a > .03) worsened++;
    }
  }
  return { route, side, viewport: [w, h], pulse, ticks: tape.length, walls, wide, improved,
    worsened, outside, noProjection, maxPan: +maxPan.toFixed(5), digest: sha.digest('hex') };
}
const rows = [];
for (const [route, start] of matrix) for (const side of [-1, 1]) for (const pulse of [19, 32])
  for (const viewport of [[1440, 900], [390, 740]]) rows.push(replay(route, start, side, viewport, pulse));
for (let i = 0; i < rows.length; i += 2) assert.equal(rows[i].digest, rows[i+1].digest);
assert.ok(rows.some(r => r.improved > 0), 'the replay must exercise active framing');
console.log(JSON.stringify(rows, null, 2));
