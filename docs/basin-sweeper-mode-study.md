# The fast sweeper rewards committing early

Roadmap #1, with handling comparisons for #6 and #7. This is a measured sector comparison, not a new course, tune, or player-facing feature.

Run `node tools/sweeper-mode-study.mjs`. From the real Pass, Coast and Grand Rocket Basin layouts the witness picks a 390 m sustained bend, using six sampled heading increments, then measures from 70 m before it to 75 m after. Every arm drives from the grid in Ice to the same exact starting state at each location. The same feedback pilot uses ordinary steering, throttle and braking at two target-pace multipliers (0.85, 1.00). The practice flag allows all four modes equally. No boost, handbrake input, injected mid-run pose, artificial points, or edits to physics. The late switches occur 70% into the bend, not at the sector finish. Exact pose, momentum, fuel and score hold at the switch itself.

| Route | Sector (m) | Bend | Faster pace: Ice / Grip / Slide / Drift / Slide→Grip / Ice→Grip (60 Hz ticks) |
| --- | ---: | ---: | --- |
| The Pass | 6830–7365 | 137.2° | 393 / 387 / 389 / 488 / 388 / 393 |
| Coast | 1400–1935 | 124.6° | 380 / 373 / 377 / 478 / 377 / 379 |
| Grand | 3200–3735 | 127.5° | 385 / 378 / 382 / 559 / 381 / 384 |

- **Early Grip is the faster line in this fixture.** It gains 4–7 ticks (0.07–0.12 seconds) over Ice across all six route/pace pairs, but Ice banks more in every pair. Late Ice→Grip gains at most one tick and banks fewer points in all six. Late Slide→Grip also saves at most one tick and banks fewer. No reason to force a late swap or add a bonus to make it pay.
- **Dedicated Drift is situational, not a free speed boost.** It is slower than Ice in every arm, but banks more on slower Coast (4310 vs 1879) and slower Grand (3073 vs 1818); at faster Coast it banks zero before the sector ends. This is a steady-line pilot, not an optimized Drift driver. Large angles or points still unbanked at the boundary are not evidence of a useful exit.
- All 36 sectors finished, with zero emitted player wall events and positive computed margin. DevRig repeated the complete JSON exactly on Node 24.21.0 and passed the handling, Classic tune and Rocket Basin suites. Not a human lap, visual test, or benchmark for rendering. This compares two target paces, not two different sector-entry speeds.

Baseline: `2550d36c831f0f953a05743e53476b238b1cf398`. Use the fast sweeper as the long, low-input section of an eventual mixed-course drill: take Grip early for time, hold Ice for points, and reserve the forced reversal for a different section. Do not add mandatory switches or retune Classic to fit this result.
