# Foundry Circuit

**Challenges â†’ Basin Relay â†’ Foundry Circuit** starts from the same standing grid on The Pass. The first approach leads into a physical casting bed between the Approach and Reversal beacons. Its offset footprint leaves a broad cyan line on the left and a shorter lead-in to the amber line on the right. You can use either handling mode on either side. The cue dashes are advisory; they don't score points or open invisible checkpoints. Real collision and the rendered bed share the same footprint.

- **Cyan:** Set up early on the left in Ice, hold the outside sweeper line, take the sheltered side of the spillway and brake for the gantry.
- **Amber:** Pass the right of the bed, switch to Grip near the reversal if you want, then use the right-hand current and brake before the service gantry.
- **Overcook it:** A gantry miss can still finish through the existing escape apron. A miss or collision is reported, not quietly erased. The results now record which side of the casting bed you used as well as the existing sweeper line.

The older Open Basin, Rift Cut, Tidal Reach and Rift to Tide stay as separate selections. Classic handling, records and Free Basin are unaffected. This route is unranked.

## Focused verification

`node tools/basin-foundry-test.mjs` verifies both corridors are open, center and side impacts refer to the same footprint, the old Rift-to-Tide route does not acquire the bed, and an actual 75 m/s center-line attempt hits the Foundry bed while the older route drives through that point. The existing spillway and Classic layout tests were also run.

The 390Ã—740 scripted browser runs use the standard pad and normal mode selection from the standing grid in Chrome software WebGL on DevRig. No pose injection or forced finish. These are not human or hardware-controller times.

| Drive | Grid to finish | Banked | Result |
|---|---:|---:|---|
| Cyan, Ice | 23.62 s | 3,521 | Service gantry, clean |
| Amber, switch Ice â†’ Grip | 23.23 s | 2,043 | Service gantry, clean |
| Amber, late/no gantry brake | 24.17 s | 2,066 | Escape apron, Too fast at gantry |
## Recovering a casting-bed strike

The lit wedge now has the same angled collision faces as its visible nose. A glancing strike sheds speed and deflects the car toward the side it actually hit, instead of bouncing straight back from a flat face. Steer clear along that lit edge; switching to Grip at a manageable pace can help regain the line. You still lose speed and the result still reports the contact. No extra checkpoint, traction boost or automatic steering is added.

A 390x740 Chrome software-WebGL run used standard pad input from the grid, deliberately aimed at the wedge at roughly 34 m/s, then switched to Grip using the normal controls. The on-hit HUD appeared; it passed the left side, all five gates and the service gantry in 27.35 s with 724 banked points and two wall contacts. No pose changes, reset or forced finish. An earlier uncontrolled fast strike was not recovered by the scripted driver; this is a demonstrated recovery, not a guarantee for every approach. Reproduce with RELAY_FOUNDRY=1 and RELAY_FOUNDRY_CONTACT=1 in tools/basin-tidal-browser.mjs.

## Take the collector or bypass it

The cyan chevrons at the left of the casting bed lead onto a flush charge
collector at 6568â€“6672 m. Release Jet and roll straight across the plates
to put charge back into the same tank you use at the grid and the runout.
The dry amber side leaves the collector out of the line and still feeds into
the right-side current later. Neither path is required to finish. Charging gives
no speed impulse and no drift points. It is earned only on newly covered
forward ground, so parking, reversing or crossing a charged section again
does not yield extra fuel. Finish, retry and ranked record rules are unchanged.

Isolated rendered Chrome/WebGL, real input adapter via scripted controller,
both from the standing grid with launch jet: cyan stayed in Ice and collected
19 percentage points of extra jet charge, finished clean in 24.08 s with
3,514 points. Amber went around the dry side, switched to Grip, rode the
current and finished clean in 23.93 s with 1,379 points and no collector
charge. Both used the same Service Gantry finish, without contact or gate
misses. These are representative different drives, not an isolated
timing comparison or a human lap. No runout jet was required in either proof.

## Exhaust crossing on the exit

On Foundry Circuit only, the amber runout passes three illuminated extraction
stacks. Their pulse lights show a lateral push toward the outside of the
current over the 7486â€“7605 m approach. Countersteer in the current, or stay
left in the sheltered cyan runout. The force tapers at the ends and sides;
nothing changes at an artificial split gate. The cyan lane remains exactly
outside the gust: a matched 45-tick simulation replay in the lee was
identical with and without it. At one matched amber entry it moved the car
1.54 m farther outward over those 45 ticks. This is a handling difference,
not a speed or human-pace guarantee.

Both rendered intervention runs started from the standing grid and cleared
the Service Gantry with no misses or wall contacts. Cyan Ice finished in
24.08 s with 3,514 points; amber Grip/current finished in 23.93 s with
1,362 points. Browser controls were scripted, not human.


## Approach discipline and a forgiving return (2027-01-01)

Foundry now actually judges the visible amber timing apertures at Approach
(6410 m) and Reversal (6810 m). Previously these two gates accepted a crossing
at any lateral position, so an over-wide line could silently earn a clean
reference. The timed crossing is interpolated at the gate, between the posts
at +/-18 m; the player can continue to choose the collector/left and dry/right
routes without extra compulsory maneuvers.

A miss lights a red forward merge strip on the same physical basin:
6440-6500 m before the casting bed, or 6850-6920 m before the sweeper.
Enter within +/-22 m while actually moving forward. There is no teleport,
boost, automatic steering, invisible wall, or score bonus. A stationary
sideways slide, reverse movement, or skipping past the strip does not qualify.
You retain the original grid clock and can continue with either route; the
result identifies each recovered checkpoint and excludes the attempt from
the first-clean reference. Overshoot the entire strip and you must re-cross
it forward or retry. The launch split on an Approach miss measures the
time to the accepted merge; it is not compared with the clean launch.
Only Foundry changes; the five other Relay variants retain their prior
rules. Classic/normal handling, saved scores and published preview are untouched.

Production JS fixed-step simulation at 60 Hz, from the normal 6160 m standing
grid with four ordinary driving bits (no intermediate pose/velocity writes):
| Strategy | Grid to gantry | Points | Misses | Contacts |
| --- | ---: | ---: | ---: | ---: |
| Cyan Ice, clean | 23.50 s | 4063 | 0 | 0 |
| Amber Ice to Grip, clean | 23.22 s | 2066 | 0 | 0 |
| Deliberately wide Amber approach, merge at reduced pace, switch to Grip | 29.17 s | 1951 | 1 | 0 |

The first two native drives establish clean references; the third has no
eligible reference. The test also exercises both missed early gates in a
separate crossing unit test and checks reverse, stationary and skipped
merge rejection plus five unchanged variant controls.

Reproduce with `node tools/basin-foundry-approach-test.mjs`. In DevRig
isolated headless Chrome software WebGL, ordinary scripted standard-pad
inputs also finished the two clean strategies from the standing grid
(23.50 s / 4063 points, 23.22 s / 2042 points, no contact or miss). The
first wide-driver attempt ended clean, meaning it failed to exercise the
negative; the driver was adjusted to stay wide until crossing and slow
to 36 m/s to merge. This is a driver adjustment, not an easing of gate rules.
Run `RELAY_FOUNDRY=1 RELAY_EARLY_GATE_PROOF=1 node tools/basin-tidal-browser.mjs`
for all three; additionally set `RELAY_EARLY_ONLY=1` for just the negative.
The corrected browser negative passed independently from the true grid:
29.17 s, 1951 points, one Approach miss, zero wall contacts, normal
Ice-to-Grip switch, Service Gantry finish at 7930.24 m and 217.96 km/h.
The live merge cue and exclusion of its ghost tape were asserted. The
browser returned to the original GP route and the planted ranked record
was unchanged. No human/physical-controller or hardware performance claim.

## Optional Heat Relay contract (2027-01-01)

An additional playable objective on the normal Foundry Circuit, with no
new menu or compulsory checkpoint. Use launch jet to make room in the tank,
release Jet on the cyan collector, then use at least 8% of tank capacity
while actually crossing the existing white jet runout bars (7505–7620 m).
Collect at least 12% from the actual collector and finish a clean Service
Gantry (no wall contacts or checkpoint misses) to complete the Heat Relay.
The live HUD reports both amounts; the finish report identifies completion,
incomplete or not clean. It is unranked and independent of the existing
clean reference, drift points, ordinary finish, and optional amber bypass.
No extra boost, score, gate changes or fuel are awarded. Jet use is measured
from actual fuel consumed, prorated to the in-strip part of the first forward
travel, not from the held button or elapsed time. Reversing, stationary burn,
re-crossing or a blocked segment cannot earn more credit.

Native Node production simulation from the standing grid, no intermediate
pose writes, ordinary digital drive/steering and jet controls:
- Cyan collector + brief jet burst into white runout bars: 25.04% collected,
  15% actual in-strip jet burned, 22.733 s, 4,107 banked points, clean and
  contract completed.
- Cyan collector without runout jet: same 25.04% collected, zero in-strip
  burn, 22.733 s, 4,106 points, clean ordinary finish, contract incomplete.
- Amber bypass + jet burst: zero collector, 15% actual in-strip burn,
  22.433 s, 1,984 points, clean ordinary finish, contract incomplete.

The driver used launch jet until 195 m from the grid, then the brief
runout burst on its first 32 m, followed by normal braking. The
focused test also proves fractional boundary accounting, stationary/reverse/
re-cross and blocked/outside negatives, recovery rejection, a clean ordinary
reference, separate variant and fresh retry. Run
`node tools/basin-foundry-heat-relay-test.mjs`; it is included in the normal
npm test chain. Actual browser/rendering and human pace not qualified this
turn; DevRig foreground hardware was active. No new geometry or existing
physics/handling/record changes.

## Heat Relay browser evidence (2027-01-01 20:30 lane)

The preceding browser hold is now closed for the exact draft source
afd8233ec29fdc6ff31a43b6a3a344eb19f936c2. All 68 executable/menu/style/icon/data
source inputs were reconstructed from exact Git blob identities before this
test. Isolated DevRig Chrome software WebGL2 (ANGLE Vulkan SwiftShader
Subzero), no owner foreground or physical GPU. The regression uses ordinary
menu selection, Foundry Circuit launch, retry and the production standard-pad
input reader with a synthetic pad sampled from game telemetry. It does not
inject position, score, intermediate physics or finish states.

| Route from standing grid | Time | Bank | Recovered / used | Contract |
| --- | ---: | ---: | ---: | --- |
| Cyan with runout jet | 22.733s (1364 ticks) | 4107 | 25.043% / 15.000% | Complete |
| Cyan without runout jet | 22.733s (1364 ticks) | 4106 | 25.043% / 0% | Not complete |
| Amber bypass with runout jet | 22.433s (1346 ticks) | 1978 | 0% / 15.000% | Not complete |

All three finish at Service Gantry, zero wall contacts/misses, ordinary clean
Foundry result and correct Heat Relay result. The amber run invokes the
ordinary Grip button once, the two cyan runs remain Ice. HUD shows the
collector and runout progress; each retry begins at s=6160, speed=0,
collector=0 and runout burn=0. Ranked localStorage sentinel unchanged, no
extra ranked records, no uncaught page errors. Existing display rounds down
the floating-point 0.14999999999999947 burn value to 14%; exact ledger is
15% within floating precision; this is noted rather than altered in a
qualification-only lane. No simulation, rank, or live-preview source edits.

Optional browser regression: use Node 24 and an existing playwright-core
installation; set POLYDRIFT_PLAYWRIGHT to its package directory if not
installed in this checkout and CHROME to the test browser executable,
then run node tools/basin-foundry-heat-browser.mjs. Context blocks service
workers and external requests; Chrome is software-only. Browser results
are not human play or hardware timing evidence. Actual log SHA256
8f51b6dda6160750f349ecedc2bef1538d10c49587c98c1c0a2b825d1796e8fd.
