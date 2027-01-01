# Crosscurrent Slalom

Open **Challenges → Offset Slalom → Crosscurrent**. Three bands across The Grand Circuit’s Plasma Ocean push the car alternately right, left, and right. They begin before the gates, rise gradually, and fade beyond the gate. Amber and cyan arrowheads point in the direction of travel of the current, not the direction you need to steer. Set up a little upstream, then straighten as you pass between the posts. Retry retains Crosscurrent and its own clean target.

The current changes actual lateral velocity in the practice challenge. It does not move the gates, steer the player, alter the existing wave model, or change normal Offset/Mirror, Free Basin, Relay or Classic. The effect is intentionally exaggerated for driving rather than a model of water drag. Each replay starts from the regular grid and uses the same hull and gate-width rules.

`node tools/basin-current-test.mjs` runs the direct driving comparison. The same feedback steering aimed at gates clears stock Offset, but misses all three on Crosscurrent without current compensation. An upstream approach clears all three with more than 2.6 m minimum clearance. A faster upstream approach also clears all three while retaining at least 1.7 m in the deterministic comparison. The compensation test is a witness, not an aim assist in the game.


## Rendered DevRig check

Muted Chrome software WebGL at 390×740 with ordinary injected gamepad input.
No wall contacts in these three runs.

| Input policy | Gates | Time after first beacon |
| --- | ---: | ---: |
| Earlier upstream setup | 3/3 | 14.22 s |
| Same pace, uncorrected | 0/3 | 14.20 s |
| Faster upstream setup | 3/3 | 10.32 s |

Retry preserved the current after changing the menu selection. The original GP
selection and an existing practice best were unchanged. This isn't a physical
controller, human lap or hardware benchmark.
