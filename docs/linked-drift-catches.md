# Linked drift catches: first measured window

This continues the opt-in Drift practice work in issue #7. It does not alter gameplay, scoring, records, control mappings, browser code, or defaults.

Run `node tools/linked-drift-study.mjs`. The fixture uses the real game simulation on the seed-9 Pass rocket basin entry. It drives to at least 17.25 before the first handbrake pulse, with no injected mid-run pose or velocity. It uses left/right mirror arms, four second-pulse centres (48/60/72/84 ticks), five offsets each (-4 to +4), and a genuine jet ignition or unboosted second release. The pre-fork prefix is exact between arms of a mode. Entry speed is a floor, not a claim of cross-mode state parity. A pass means the two phases bank separately, opposing >30° slips, no reported contact and >0.02 clearance, and 15 settled ticks below 12° absolute slip.

| Mode | Plain pass | Jet pass | Timing points passing both directions, plain / jet |
|---|---:|---:|---:|
| Drift | 36/40 | 36/40 | 18/20 / 18/20 |
| Slide | 34/40 | 34/40 | 17/20 / 17/20 |
| Ice | 14/40 | 12/40 | 7/20 / 6/20 |

All 240 arms recovered and stayed clear of walls in this deliberately open fixture. The most frequent Ice failure was not generating opposite signed slips of sufficient magnitude, not contact. The two studied modes were close: Drift widened the two-bank window modestly, not dramatically. At centre 60 without jet, the representative right-first run peaked at -52.74°/+42.99° in Drift and -49.43°/+41.12° in Slide; both banked, but Slide banked more and had a higher exit speed in this example. Jet didn't improve pass counts in this fixture. This is useful differentiation but not a reason to retune again yet.

Qualification reference: `23fd5f9cac09683579675e704b000601fd41e4ef`. This is reproducible simulation evidence from DevRig, not a browser replay, frame pacing test, physical playtest, or a complete driven lap. Next, use one representative linked line for a captured gameplay replay before making wider claims, then test a bounded X-mode concept rather than adding more Drift coefficient sweeps.
