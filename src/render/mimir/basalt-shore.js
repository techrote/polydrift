// A split volcanic shelf outside the ice basin. This is retained decoration:
// nothing in this file can alter the route, the wall, or car physics.

const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const mix = (a, b, t) => a + (b - a) * t;
const fract = x => x - Math.floor(x);
const smooth = x => x * x * (3 - 2 * x);

function seed(x, z, salt) {
  return fract(Math.sin(x * 117.19 + z * 181.43 + salt * 37.1) * 15319.2719);
}

function field(x, z, salt) {
  const a = Math.floor(x), b = Math.floor(z);
  const u = smooth(fract(x)), v = smooth(fract(z));
  return mix(mix(seed(a, b, salt), seed(a + 1, b, salt), u),
    mix(seed(a, b + 1, salt), seed(a + 1, b + 1, salt), u), v);
}

function profile(n, side) {
  // Sample world position instead of segment number so adjacent segments and the
  // final-to-first join share all vertices, even when the road width varies.
  const salt = side < 0 ? 7 : 43;
  const chips = field(n.x * .066, n.z * .066, salt + 2);
  const ledge = field(n.x * .032, n.z * .032, salt + 1);
  const mass = field(n.x * .015, n.z * .015, salt);
  const knot = smooth(clamp((mass - .43) * 2.25, 0, 1));
  const front = 1.1 + .7 * ledge + 1.6 * knot;
  const peak = (3.6 + 8.4 * ledge + 2.8 * chips) * knot;
  // Five plates between a low toe and the old far-side bedding. The repeated
  // offsets give each break a cold, narrow upper face and a dark lower face.
  return [
    [.12, -1.6],
    [2.0 + 1.0 * chips, -.8 + .7 * chips],
    [4.2 + 1.7 * ledge, front - 1.15],
    [5.5 + 1.8 * ledge, front],
    [10.0 + 2.0 * chips, .6 + .64 * peak],
    [16.0 + 3.5 * ledge, peak - 1.7],
    [22.5 + 2.3 * chips, -2.6 + .25 * peak],
    [28, -5],
  ];
}

const rock = [
  [34, 29, 45], [47, 42, 58], [69, 63, 77], [51, 54, 69],
  [65, 60, 78], [46, 46, 62], [30, 22, 48],
];
const ember = [99, 65, 66];
const crystal = [79, 93, 109];

/**
 * Add one continuous section of decorative basalt on both sides.
 * The caller supplies the same road-offset projection and colour packing used
 * by the retained world mesh, so this works on WebGPU and the WebGL fallback.
 */
export function emitBasaltShore(g, a, b, aw, bw, i, v, colour) {
  const wx = (a.x + b.x) * .5, wz = (a.z + b.z) * .5;
  for (const side of [-1, 1]) {
    const pa = profile(a, side).map(([out, y]) => v(a, side * (aw + out), y));
    const pb = profile(b, side).map(([out, y]) => v(b, side * (bw + out), y));
    for (let band = 0; band < rock.length; band++) {
      const l = pa[band], r = pb[band], rs = pb[band + 1], ls = pa[band + 1];
      const fleck = seed(wx, wz, band + 7 * side);
      const split = band !== 6 && (band === 2 || band === 4 || band === 5);
      const rgb = rock[band];
      const c = colour(...rgb.map(k => Math.round(k * (band === 6 ? 1 : .84 + .27 * fleck))));
      // Reverse winding on the other bank so the upper face retains its normal.
      if (!split) {
        if (side < 0) g.quad(...l, ...r, ...rs, ...ls, c);
        else g.quad(...r, ...l, ...ls, ...rs, c);
      } else {
        const accent = band === 2 && fleck > .955 ? ember :
          band === 5 && fleck < .075 ? crystal : rgb.map(x => Math.round(x * (.77 + .16 * fleck)));
        const d = colour(...accent);
        if (side < 0) {
          g.tri(...l, ...r, ...rs, c);
          g.tri(...l, ...rs, ...ls, d);
        } else {
          g.tri(...r, ...l, ...ls, c);
          g.tri(...r, ...ls, ...rs, d);
        }
      }
    }
  }
}
