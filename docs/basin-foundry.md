# Foundry Circuit

**Challenges → Basin Relay → Foundry Circuit** starts from the same standing grid on The Pass. The first approach leads into a physical casting bed between the Approach and Reversal beacons. Its offset footprint leaves a broad cyan line on the left and a shorter lead-in to the amber line on the right. You can use either handling mode on either side. The cue dashes are advisory; they don't score points or open invisible checkpoints. Real collision and the rendered bed share the same footprint.

- **Cyan:** Set up early on the left in Ice, hold the outside sweeper line, take the sheltered side of the spillway and brake for the gantry.
- **Amber:** Pass the right of the bed, switch to Grip near the reversal if you want, then use the right-hand current and brake before the service gantry.
- **Overcook it:** A gantry miss can still finish through the existing escape apron. A miss or collision is reported, not quietly erased. The results now record which side of the casting bed you used as well as the existing sweeper line.

The older Open Basin, Rift Cut, Tidal Reach and Rift to Tide stay as separate selections. Classic handling, records and Free Basin are unaffected. This route is unranked.

## Focused verification

`node tools/basin-foundry-test.mjs` verifies both corridors are open, center and side impacts refer to the same footprint, the old Rift-to-Tide route does not acquire the bed, and an actual 75 m/s center-line attempt hits the Foundry bed while the older route drives through that point. The existing spillway and Classic layout tests were also run.

The 390×740 scripted browser runs use the standard pad and normal mode selection from the standing grid in Chrome software WebGL on DevRig. No pose injection or forced finish. These are not human or hardware-controller times.

| Drive | Grid to finish | Banked | Result |
|---|---:|---:|---|
| Cyan, Ice | 23.62 s | 3,521 | Service gantry, clean |
| Amber, switch Ice → Grip | 23.23 s | 2,043 | Service gantry, clean |
| Amber, late/no gantry brake | 24.17 s | 2,066 | Escape apron, Too fast at gantry |
## Recovering a casting-bed strike

The lit wedge now has the same angled collision faces as its visible nose. A glancing strike sheds speed and deflects the car toward the side it actually hit, instead of bouncing straight back from a flat face. Steer clear along that lit edge; switching to Grip at a manageable pace can help regain the line. You still lose speed and the result still reports the contact. No extra checkpoint, traction boost or automatic steering is added.

A 390x740 Chrome software-WebGL run used standard pad input from the grid, deliberately aimed at the wedge at roughly 34 m/s, then switched to Grip using the normal controls. The on-hit HUD appeared; it passed the left side, all five gates and the service gantry in 27.35 s with 724 banked points and two wall contacts. No pose changes, reset or forced finish. An earlier uncontrolled fast strike was not recovered by the scripted driver; this is a demonstrated recovery, not a guarantee for every approach. Reproduce with RELAY_FOUNDRY=1 and RELAY_FOUNDRY_CONTACT=1 in tools/basin-tidal-browser.mjs.
