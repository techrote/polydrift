# Classic layout qualification — 08:30 UTC

On unchanged gameplay from 98cf764, a conservative button-input pilot now finishes the original Monaco course with none of the wall contacts seen in the prior controller. It anticipates curvature over 68 m, backs speed down for a tight bend, and uses a forward seek distance rather than waiting to correct at the wall. It submits normal steer, throttle and brake masks on the existing 60 Hz simulation; no nitro, instant reposition, cutoff shortcut or automatic game driving is shipped.

| Original classic circuit | Grip | Slide | Ice | Wall events |
|---|---:|---:|---:|---:|
| Monaco, 3318 m | 156.98 s | 158.53 s | 159.22 s | 0 / 0 / 0 |
| Spa | 252.20 s | 252.83 s | 253.18 s | 0 / 0 / 0 |
| Monza | 196.93 s | 197.47 s | 197.68 s | 0 / 0 / 0 |

Clean peak was 123.4 km/h by design; this is a conservative feasibility witness, not a reintroduced speed cap or a race benchmark. Monaco's minimum approximate sampled margin from the classic wall (near-node width, not exact contact surface) was 4.74/3.88/3.62 m. Repeated using seeds 9 and 71 yielded the same metrics; empty practice/no boost means these are repeat witnesses, not meaningful random-world diversity. The shortened-lookahead Ice negative remains sensitive: 13 wall events. The old faster ~92–96 s Monaco controller used 23–40 wall events and is not a valid clean target.

Run `node tools/classic-clean-lap.mjs`; optional `--survey` emits the development parameter matrix. Existing renderer, actual browser controls and preview still use the unchanged previous build. This pass does not add camera/UX changes, human driving, a graphics benchmark, or joystick/airborne qualification.
