# Handling changes across two-way Basin sectors

## Try it on The Pass

1. Choose **Drift attack → Open plasma basin → The pass**. Set **Starting handling** to **Ice / momentum**. Leave **Equip Drift** off for this comparison: Ice and Grip are available without enabling the fourth mode.
2. Make one run staying on Ice. On a second run, try Grip as the steering direction reverses in the tight S-bend about 6.8 km along the course. Keep jet off through the pair so you can compare the catch, not the boost. Ice is normally **3** and Grip **1**; use the keys shown on the live handling buttons if you remapped them.
3. Look for a cleaner catch and whether your first slide still banks. On a gentler pair such as The Boulevard, try keeping Ice to carry the slide instead. A run that uses multiple modes is recorded as mixed handling, not compared against a single-mode best.

The replay found a small gain on The Pass: about 0.08 seconds over the 795 m sector, with the same banked score. Treat the cleaner catch as the useful thing to test. This is a suggested human drill, not a human-tested line or a full-lap advantage.

## Replay and results

Run `node tools/chicane-mode-study.mjs` from the repository. The replay uses the actual Basin layouts, normal 60 Hz game step and button masks, one fixed seed, no boost, and the same Ice approach in every arm. It drives from the starting grid rather than placing the car at a corner. The first sector button is issued at entry; mixed modes issue a second one at the geometry-defined reversal. The test checks that the switch itself writes no pose, momentum, fuel or score and that the mixed runs retain the Arsenal suffix.

Each sector spans 795 metres. The Pass turns approximately −96.5° then +97.7° over the two measured 320 m arcs (switch at s=6,810 m). The Boulevard reverses +32.4°/−31.3° (11,870 m); The Grand Circuit +40.0°/−39.8° (16,590 m). Steering inputs adapt to the car using one common policy; identical approach is checked, not identical post-switch inputs. `pace` scales that policy’s target speed and is not a game setting.

At nominal pace, each table entry is **ticks / drift points banked during the sector**, rounded to whole points:

| Basin sector | Keep Ice | Grip at entry | Slide at entry | Slide → Grip | Ice → Grip |
| --- | ---: | ---: | ---: | ---: | ---: |
| The Pass | 599 / 1793 | 588 / 217 | 592 / 1181 | 591 / 1181 | 594 / 1793 |
| The Boulevard | 451 / 698 | 448 / 0 | 449 / 168 | 449 / 168 | 450 / 523 |
| The Grand Circuit | 462 / 562 | 459 / 0 | 460 / 126 | 460 / 126 | 460 / 562 |

All 30 arms (including the matched 85% pace) reached the sector exit with no emitted wall impacts or boundary-clamp samples. Entry was roughly 280–283 km/h. On The Pass, switching Ice → Grip shaved five ticks from holding Ice without losing the banked score at either pace. At full pace it increased minimum boundary clearance from 45.80 to 47.38 m and lowered peak absolute slip from 30.0° to 25.5°. On The Boulevard it lost about a quarter of the banked score for only one tick at nominal pace. Grip from entry set the quickest sector in all six comparisons, regularly sacrificing most or all drift points.

A narrow result, not a universal tuning rule: bank the first drift and try Grip at the reversal on The Pass; don’t assume that will pay on a gentler circuit. This is a DevRig CPU replay on `5fd4a048de8c54037c4d14b7cde34e04b58b6198`, not a full lap, timed human run, frame-rate benchmark or recommendation to change defaults.
