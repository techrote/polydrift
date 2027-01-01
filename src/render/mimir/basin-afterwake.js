import { ocean } from '../../game/plasma-ocean.js';
import { md, mix, shade } from '../colour.js';

const LIFE = 72, INTERVAL = 3, MAX_POINTS = 20;
const CYAN = md(56, 215, 239), VIOLET = md(157, 97, 244);
const AMBER = md(255, 178, 95), EMBER = md(203, 70, 164);
const clamp01 = n => Math.max(0, Math.min(1, n));

// A presentation echo, not a tyre force or a particle sim. Record only the
// player's track through world space; lifting the throttle can't rotate it.
export class BasinAfterwake {
  points = [];
  state = null;
  lastTick = -1;

  draw(g, state, car, pose) {
    const active = g.worldSky && g.visual?.wakes !== false &&
      state.drift && state.route.basinScale;
    if (state !== this.state || state.tick < this.lastTick || !active) {
      this.points.length = 0;
      this.lastTick = -1;
      this.state = state;
    }
    if (!active || !car.ice) return;
    const tick = state.tick, sampleTime = (tick + (state.alpha || 0)) / 60;
    // Only sample on a new simulation tick, even at high refresh rates.
    // A gap in contact or rendering breaks the ribbon rather than bridging it.
    if (this.lastTick < 0 || tick - this.lastTick >= INTERVAL) {
      this.lastTick = tick;
      const yaw = pose.a + car.yaw;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const speed = Math.hypot(car.ice.vx, car.ice.vz);
      const side = car.ice.vx * fz - car.ice.vz * fx;
      const drift = speed > 9 ? clamp01((Math.abs(side) - 3.1) / 11) : 0;
      const jet = car.jet > 0 && speed > 5;
      const x = pose.x - fx * 1.9, z = pose.z - fz * 1.9;
      const floor = pose.y - ocean(pose.x, pose.z, sampleTime).y
        - (pose.slope || 0) * 1.9 * Math.cos(car.yaw)
        + ((pose.bank || 0) * .12 + (pose.dish || 0)) * 1.9 * Math.sin(car.yaw);
      this.points.push({tick, x, z, floor, jet, drift, side});
    }
    while (this.points.length > MAX_POINTS || tick - this.points[0]?.tick > LIFE)
      this.points.shift();

    const oldEmissive = g.emissive, oldStipple = g.stipple;
    const vertex = (p, nx, nz, width) => {
      const x = p.x + nx * width, z = p.z + nz * width;
      return [x, p.floor + (g.waves ? ocean(x, z, sampleTime).y : 0) + .16, z];
    };
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1], b = this.points[i];
      if (!(a.jet || a.drift > .08) || !(b.jet || b.drift > .08)) continue;
      const elapsed = b.tick - a.tick, dx = b.x - a.x, dz = b.z - a.z;
      const span = Math.hypot(dx, dz);
      if (elapsed > LIFE / 3 || span < .05 || span > elapsed * 5) continue;
      const age = clamp01((tick + (state.alpha || 0) - a.tick) / LIFE);
      if (age >= .97) continue;
      const tail = a.jet && b.jet;
      const strength = tail ? .94 : Math.max(a.drift, b.drift) * .7;
      const width = (.09 + strength * .27) * (1 - age * .78);
      const nx = -dz / span, nz = dx / span;
      const c = tail ? mix(AMBER, EMBER, age) : mix(CYAN, VIOLET, a.side > 0 ? .22 : .72);
      g.emissive = age < .35 ? 2 : 0;
      g.stipple = age < .38 ? 0 : 2;
      g.quad(...vertex(a, nx, nz, width), ...vertex(a, nx, nz, -width),
        ...vertex(b, nx, nz, -width), ...vertex(b, nx, nz, width),
        shade(c, (1 - age) * (.52 + strength * .48)));
    }
    g.emissive = oldEmissive;
    g.stipple = oldStipple;
  }
}
