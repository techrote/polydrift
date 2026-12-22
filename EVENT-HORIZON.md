# Event Horizon and the basalt shore

On the Drift Attack basin, winding terraces and occasional mineral faces mark the actual outside edge. The rock geometry starts past the existing physical lip; no racing width, collision, handling, scores, or race rules change. The terrain is built once from stable world coordinates and is retained by both renderers.

Select Event Horizon in the Backdrop menu or press B. The black silhouette, hot disk, front transit, photon-like rim and distorted star field are built directly into the WebGPU atmosphere. The visible placement is selected when enabling the preset or starting a run, then remains world-fixed. Foreground plasma and car waves still work. Existing Plasma Ocean stays the default; the selected look is a local preference. WebGL fallback retains the basalt terrain and existing sky, with the backdrop selector disabled.

Visual reference: [ASTRA XI by userpx1](https://github.com/userpx1/astra-11). No donor shader, code, textures or screenshots are included; no repository reuse license was verified. The Polydrift effect is an art approximation, not a scientific Kerr raytracer.

Checks: drift simulation and directional jet regression; matched browser controls and paused A/B backdrop change with exact vehicle and tick parity; forced WebGL route. Use tools/event-horizon-smoke.mjs with the same local Playwright module path as for the existing WebGPU smoke test.

## Owner tuning pass
Drift Attack drive thrust is 42 m/s² at launch rather than 14, with the same softened speed-dependent curve, 28/40 m/s normal/jet caps and separate jet impulse. Matched simulation: 0–72 km/h in 0.883 s vs 3.017 s. Camera position and pitch follow the centreline grade rather than suspension, wave height or side-bank height. Drift-only roll and vertical collision bob are removed; the car still visibly pitches and rolls with the plasma. Lateral camera guidance and ordinary race modes remain. Deterministic tests and actual WebGPU keyboard drift/catch, boost, sky toggle and WebGL fallback all passed.
