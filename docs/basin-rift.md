# Rift Cut

In **Challenges**, choose **Rift Cut: narrow basalt channel** under Basin Relay terrain, then start Basin Relay. **Open Basin** is still the default. Retry retains the terrain you drove rather than reading the menu again.

The basalt boundaries actually close in before the split: the road is 46 m across at the two sweeper gates instead of about 172 m on Open Basin. Both paths still fit. The cyan outside arc asks you to commit before the walls close; the amber line leaves the switch later but still needs a decisive cut. On a miss, keep moving: the walls open into the existing wide recovery gate before the jet segment. Both terrains use the same countdown, controls, handling, scoring, gates and braking finish. This is a practice-only geometry variant, not new ranked tuning.

Drawing and collision use the same width. The direct contact test puts the same car and momentum at the lip in both versions; only Rift Cut emits a wall hit. The browser witness uses ordinary synthetic controller input from the standing grid, not injected car poses or a physical gamepad. Run `node tools/basin-rift-test.mjs` for geometry/contact and `node tools/basin-rift-browser.mjs` for the rendered drive.

## Rendered result

| Line | Green to finish | Drift points | Wall events |
| --- | ---: | ---: | ---: |
| LEFT LINE | 23.93 s | 3580 | 0 |
| RIGHT LINE | 22.60 s | 1996 | 0 |
| RECOVERY LINE | 23.85 s | 3735 | 0 |

Muted DevRig Chrome software WebGL, 390×740. The right line switched Ice to Grip once and used the jet; the recovered line missed the sweeper on purpose and crossed the wider forward recovery opening. The saved practice best and selected GP circuit were unchanged.
