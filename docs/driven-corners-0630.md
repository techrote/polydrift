# Driven mode comparison — 06:30 UK

This is an offline engineering witness on the unchanged 05:30 game, not a new player build or a human playtest. Run `node tools/route-corner-test.mjs [seed]`. The test runs the existing step() loop with real route data and legal button masks. It does not teleport ahead, set velocity after launch, award a mode-switch bonus, or touch the owner previews. Each row is at 60 simulation Hz, not browser frame rate.

## Whole laps, seed 9

| Route | Grip | Slide | Ice | Curvature-switch | Contacts (G/S/I/M) |
|---|---:|---:|---:|---:|---|
| Pass basin | 131.82s | 132.17s | 132.68s | 132.32s | 0/0/0/0 |
| Coast basin | 173.33s | 173.73s | 174.08s | 173.80s | 0/0/0/0 |
| Grand basin | 246.62s | 247.25s | 247.85s | 247.23s | 0/0/0/0 |
| Monaco classic | 96.37s | 92.25s | 95.55s | 94.47s | 26/30/40/23 |

All 12 basin runs hit 600 km/h with jet and spent 93.1–96.8% of the lap over 300. Monaco intentionally uses a slower shared speed policy and no automated jet; it finished but is not clean qualification. The mixed full-lap policy switches 23/26/42 times across the basins (67 on Monaco); it is a diagnostic, not a recommended player strategy. Grip was always quicker on the three clean full laps under this policy. A centre-seeking driver likely favors its correction behavior; these numbers are neither skill ceilings nor proof of optimal controller tuning.

## Same-state bends, seed 9

The mode-blind search chooses a sustained bend on each real route. Each arm drives in using Ice and switches only upon crossing the same entry; exact entry state is asserted equal. The optional 13 m brake/handbrake trigger is kept separate from steering-only arms. Each actual switch preserves pose, velocity, angular velocity, jet remaining/charge and scoring instantaneously.

- **Pass, 47°/72 m:** late Slide→Grip exits 338.2 km/h at 2.95 s versus fastest single-mode exit 332.7 km/h (Slide, also 2.95 s). Mean centre error 3.39 vs Slide 3.70 m. Earlier Grip handoff reduces mean error further to 3.18 m, trades exit speed down to 334.3 km/h.
- **Grand, 40.3°/72 m:** early handoff 2.75 s and 357.7 km/h vs fastest single-mode time 2.77 s (Grip) and fastest exit 352.8 km/h (Slide). Exit angle was still >8° at times after apex; the reported last-above-threshold value is not a claim of settled tyres beyond the measurement window.
- **Coast, 28.5°/72 m:** late handoff 354.4 km/h vs best single 349.9, but Grip alone holds the tighter line (2.91 vs 3.31 m mean absolute offset). Don't equate fastest exit with best line.
- Under the forced brake/handbrake input Slide reached 40.9–43.3° peak slip vs 13.7–19.6° Grip and 40.1–42.4° Ice. This isolates an input response on real geometry; it does not claim recovered Sega Rally constants or that a brake tap is always fastest.

36 corner arms on these routes, all exited no-wall. Both seed 9 and seed 71 also pass exact-invariant and basin acceptance assertions. These trajectories share the same controller, not independently optimized strategies. Next: tune a conservative classic driving arm that completes Monaco without wall contact, add a short release-then-catch visual benchmark on one real bend; then qualify documented slots and switch receipts on a crest. No game source, graphics or HTML changed.
