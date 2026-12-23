# Polydrift / Cloudline

**Current controls:** WASD or arrows drive. In the Drift practice handling mode, handbrake forces are always active; other unlatched road modes use Space manually. Hold either Shift or X (or hold the touch JET button) to thrust with remaining charge, release to stop, and release before trying again if the tank drained. Earlier burst specs below are historical.

A local WebGPU drift edition of techrote/polydrift (WebTrack fork), base `10e1cba`. Run `node tools/preview.mjs` and open http://127.0.0.1:41728/. It uses no CDN or remote service in the default Drift Attack mode. The original Grand Prix and Qualifying circuits and simulation remain available. No public site or leaderboard is part of this delivery.

- Arrows drive. Space or either Shift initiates a handbrake slide in Drift Attack. Use steering and throttle to link it, countersteer to recover, then straighten to bank. Wall hits, spins, and leaving the road lose the current chain. One lap; personal bests stay local, separate from existing race records. Touch has a separate Drift pedal.
- F toggles advanced XenoField atmosphere. The Mímir directional background remains. V toggles shell waves, without altering physics, wheels or suspension. R retries a drift run, Escape pauses, M toggles the old frame meter.
- Chrome/Edge with WebGPU are the intended test path. If GPU initialization fails before canvas configuration, the original WebGL renderer is used and labeled. Use `?gpu=off` to request it deliberately. WebGL doesn't draw the new atmosphere or displacement.

## Render implementation

The existing circuit geometry, chase camera, car topology and HUD submit through a new native WebGPU batch. The Mímir exterior WGSL and HDR output are extracted unchanged from techrote/mimir-WebGPU at `25f53d3`. Global fog uses Mímir's FogExp2 curve scaled for road distances. The bundled donor XenoField/Pretty Plasma compositor actually executes SceneAux, the volume/cloud raymarch and composite, and bloom. The Mímir-only hard-coded shaft cloud density cutoff is removed; the road version uses a world-scale cloud box. Driveable geometry supplies real depth. Mímir's water harmonics and ripple finish are adapted to tessellated body panels using body-relative positions, normal gradients, and XenoField ocean FFT. None of it modifies handling or collisions.

This port does not reproduce all of the original WebGL renderer's effects: retained static circuit, normal lighting and contact blobs are supported; the original sun shadow map, screen flares and exact surface libraries remain on the WebGL path. On this private evaluation, donor source and notices are retained; no broader redistribution licence is asserted. See the bundled XenoField notices and the upstream WebTrack LICENSE.

## Checks

`node tools/drifttest.mjs` verifies fixed-step initiation, deceleration, recovery and score banking, and impact loss. The inherited `node tools/simtest.js` regression suite exercises the ordinary modes independently of drift. No performance guarantee for all GPUs or browsers.


Browser smoke: install Playwright Core separately, set PLAYWRIGHT_MODULE (a module name or file URL) and optionally CHROME_BIN, run node tools/webgpu-smoke.mjs from this checkout. It starts and stops an ephemeral loopback server, blocks external network requests, captures test frames in the parent folder, and checks active depth/cloud/volume, keyboard gameplay and the explicit fallback. Native Windows Chrome saw NVIDIA Turing, not a software adapter. The fixed-step control test banked the slide; the browser's first scripted live input run built a chain but did not bank it. No Firefox, controller, or physical touch device qualification yet.

## Ignited Electrochemical pass

The track now passes between emitter pylons and through translucent, three-dimensional folded discharges. Shoulder guides preserve the racing line through low violet smog. Sliding cars leave short plasma filaments instead of the original block smoke on the native path, and the body surfaces carry animated interference and larger local FFT/harmonic displacement. The XenoField native graph receives the donor Pretty Plasma Void Halo configuration plus a live SkySynth texture; on-screen passes also include depth effects, chromatic distortion, masked feedback and positive/dark bloom. Lighting and atmosphere remain absent from the deterministic game state. F is a calm comparison, not a separate game. Road geometry and collision tests still share the same original simulation.

## Ice Basin — current build

The default solo mode swaps track-constrained handling for an icy arcade kart with separate nose heading and momentum. Use arrows to drive, hold Space/Shift briefly to rotate, countersteer to catch, and tap **X** for a 0.46-second hull-axis jet. Gas-only top speed is capped at 28 m/s (101 km/h); jet cap 40 m/s (144 km/h). Jet charge slowly replenishes and recovers faster through a useful slide. Score banks only after the nose and movement agree again; a sustained overrotation or wall hit loses the unbanked chain.

The old tarmac, painted edges and inside barriers are not rendered or enforced in this mode. The driveable plasma basin runs all the way out to its actual perimeter, varying from about 26 to 58 m wide. Hold the outer wall as the only boundary; Grand Prix and Qualifying still have their old road layout and controls. The tiled basin mesh displaces from the same generated travelling-wave function that feeds contact slope, kart heave, pitch and roll. The floor uses interference, wet grazing highlights and moving colour veins. WebGL fallback keeps the new karts but does not displace or shade the floor. See RALLY-HANDLING.md for sources, measurement procedure and our measured baseline. Hardware Chrome verified keyboard drift, clean banking and the quick-tap jet on the moving surface.

## RC Mode
Select RC Mode and pick any original circuit, then open RC tuning in the setup or pause screen. The original geometry stays untouched. Body scale and collision width are separately adjustable; the chase framing and motor have their own controls. RC settings persist separately and are portable via preset JSON. RC laps never save or submit a record.

### Classic circuit scale tune
Original circuits in Drift Attack use the fixed Classic preset; RC Mode starts from that same preset and allows unranked editing. Existing RC customizations remain editable. Rocket Basin, legacy Arcade qualifying and Grand Prix are untouched. Classic Drift stores new-tune personal bests separately from old physics. The motor and jet values are ceilings, not guaranteed speeds.
