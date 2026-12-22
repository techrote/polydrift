# Event Horizon and the basalt shore

On the Drift Attack basin, winding terraces and occasional mineral faces mark the actual outside edge. The rock geometry starts past the existing physical lip; no racing width, collision, handling, scores, or race rules change. The terrain is built once from stable world coordinates and is retained by both renderers.

Select Event Horizon in the Backdrop menu or press B. The black silhouette, hot disk, front transit, photon-like rim and distorted star field are built directly into the WebGPU atmosphere. The visible placement is selected when enabling the preset or starting a run, then remains world-fixed. Foreground plasma and car waves still work. Existing Plasma Ocean stays the default; the selected look is a local preference. WebGL fallback retains the basalt terrain and existing sky, with the backdrop selector disabled.

Visual reference: [ASTRA XI by userpx1](https://github.com/userpx1/astra-11). No donor shader, code, textures or screenshots are included; no repository reuse license was verified. The Polydrift effect is an art approximation, not a scientific Kerr raytracer.

Checks: drift simulation and directional jet regression; matched browser controls and paused A/B backdrop change with exact vehicle and tick parity; forced WebGL route. Use tools/event-horizon-smoke.mjs with the same local Playwright module path as for the existing WebGPU smoke test.

## Owner tuning pass
Drift Attack drive thrust is 42 m/s² at launch rather than 14, with the same softened speed-dependent curve, 28/40 m/s normal/jet caps and separate jet impulse. Matched simulation: 0–72 km/h in 0.883 s vs 3.017 s. Camera position and pitch follow the centreline grade rather than suspension, wave height or side-bank height. Drift-only roll and vertical collision bob are removed; the car still visibly pitches and rolls with the plasma. Lateral camera guidance and ordinary race modes remain. Deterministic tests and actual WebGPU keyboard drift/catch, boost, sky toggle and WebGL fallback all passed.

## Rocket Basin tuning

Drift mode scales the three routes horizontally by 3.4 while keeping their
route shape and order. The standard racing modes are unchanged. Drift's
throttle ceiling is 468 km/h, jet ceiling 600 km/h. The jet starts modestly
from a standstill but carries much more authority on a fast clean exit;
braking authority also rises at speed. Speed is integrated in world metres,
not rescaled on the HUD. Prior ice scores remain stored under the old key;
the larger basin has separate local bests.

The shared CPU/GPU track profile has a 0.273 m worst-case height envelope
(previously 0.921 m). It uses seven directional components. The GPU uses its
live XenoField FFT as a reflective surface detail without changing collision
height; V disables that appearance but leaves the physical track alone.
The kart still sits on the visible surface. It gets lower, filtered wave-
driven pitch and roll, gentler slope impulses and a stronger planing wake;
the chase camera remains tied to smooth centreline grade rather than bob.

Run node tools/rocket-basin-test.mjs for fixed-input traffic-free laps on
Pass, Coast and Grand plus slope parity and the measured 600 km/h boost.
Those controller-assisted qualification laps are not a substitute for an
owner handling review. Use tools/drifttest.mjs, tools/steady-camera-test.mjs,
and tools/event-horizon-smoke.mjs for complementary checks.

## Original circuits in Drift Attack

The Drift Layout menu defaults to original geometry for surveyed classics
such as Monaco and Spa, and the open plasma basin for the three fictional
routes. Choose Original circuit or Open plasma basin to override it on any
track. Classic keeps the original metre scale, scenery, bridge and tunnel
geometry, and barrier locations. Drift inputs, boost, car effects and the
steady chase camera are shared. The original solid road has no hidden wave
forces, and Drift scores for the two layouts are recorded separately. Grand
Prix and Qualifying do not use the layout choice.

tools/classic-drift-test.mjs checks all 27 routes for original dimensions,
solid placement, working boost and barrier agreement. Run
tools/classic-drift-browser.mjs with PLAYWRIGHT_MODULE and POLY_OUT set for
the native browser menu, input and render smoke.

## Authentic ASTRA XI backdrop

Event Horizon now means the actual upstream Kerr renderer from
https://github.com/userpx1/astra-11 at 754314962ac563b6a3add7f8e91087e54759ac2c.
The Sky menu still uses the compatible event-horizon preference value.
The upstream repository does not include a license, so this is a local
optional adapter, not a vendored or publicly bundled renderer. Put an
unchanged index.html from that revision under src/render/mimir/astra-local/
to enable it. The adapter verifies the complete file digest and will display
the normal plasma sky, with an explicit diagnostic, if it cannot run the
original. There is no imitation fallback.

Only the upstream startup/view selection is adapted. The original Black Hole
preset and its actual shaders render into a sandboxed WebGL 2 frame. The
host composites that frame behind its world in a fixed direction. While
racing, Polydrift holds a real frame instead of repeatedly running the full
raytracer against the game. In menus the source is capped around 2 FPS;
there is never more than one frame in flight.
