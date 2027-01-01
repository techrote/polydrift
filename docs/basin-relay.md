# Basin Relay

Open **Challenges → Basin Relay** for a continuous unranked run on The Pass, from the standing grid at 6160 m through the service gantry at 7930 m. The clock starts on green. The first beacon records a separate 250 m launch split, crossing speed and remaining jet charge. Use jet off the grid to gain launch time or keep the charge for the white runout marks. The four later splits still measure between beacons. The result shows the splits, banked points, jet and braking outcome, sweeper line, and wall contact.

- **Cyan arc:** Follow long dashes into the early left arc and aim between the tall cyan pylons. Ice gives you room to carry and bank the slide.
- **Amber cut:** Stay central longer, then follow amber chevrons right between the paired short posts. A switch to Grip after Reversal is one way to set up the late cut. Either mode can take either gate.
- **Sweeper recovery:** Miss both corridors and aim for the wide red gate without restarting. The clock keeps running and the finish is marked recovered, not clean. If you miss the recovery gate itself, re-cross it forward.
- **Jet and braking:** The three white strips mark an optional burn before the 7620 m split, not the finish. Lift early for an easy approach, or carry the jet to the split and brake at the amber countdown boards. Pass between the gantry legs at or below 250 km/h. The board and gantry are landmarks, not collision barriers.
- **Escape apron:** Too fast or outside the gantry marks the attempt recovered. Keep driving to the red apron at 8150 m. If you are wide at its entrance, merge between the red edge marks before the end posts at 8240 m. Forward motion into the apron finishes the run as recovered; sliding sideways while stopped, reversing, and merging beyond the end posts do not count. The result preserves your sweeper line and reports why the gantry was missed.

Retry starts from the same grid without changing your Drive circuit or ranked records. This challenge doesn't alter the track's normal handling, barriers, or the Classic settings.

## Race your first clean line

The first clean finish on each terrain and selected guide records its own pale
practice ghost. A guided run must clear its own sweeper gate to set that
reference; either gate still completes the challenge. Guide Off has a separate
reference that accepts either line. On Retry,
it leaves on the same green light and follows the earlier car's actual line,
including its drift angle. It cannot collide, affect a split, or replace the
ranked ghost. It disappears when either run falls out of clean comparison or
the recording reaches its finish. Turn it off under **Challenges → Race your
first clean run**; timing deltas still work. The reference stays in this page
only and cannot leak into a different terrain.

## DevRig rendered check
Scripted standard-pad input from the grid in muted Chrome software WebGL
at 390 × 740. No wall-contact events in any run.

| Drive | Finish | Time from first beacon | Speed at gantry | Banked |
|---|---|---:|---:|---:|
| Cyan, Ice, no jet, early braking | Gantry clean | 20.07 s | 228 km/h | 3,580 |
| Amber, Grip, 65 jet ticks and late braking | Gantry clean | 18.73 s | 227 km/h | 2,003 |
| Missed sweeper, recovered before the gantry | Gantry recovered | 18.87 s | 227 km/h | 3,735 |
| Cyan, jet, no deliberate braking | Apron recovered | 19.98 s | 374 km/h | 3,580 |

The browser checked that the existing practice best stayed intact and the
original GP circuit returned unchanged. This is not a hardware speed or
physical-controller measurement.

### Late merge at the escape apron

DevRig software WebGL, scripted standard-pad inputs from the normal grid:
the clean run finished at the gantry at 7931 m (228 km/h, 23.93 s);
the recovery run oversped the gantry at 373 km/h, stayed outside the apron
entrance, then merged forward and finished at 8199 m (27.32 s). No wall
contact in either run. The heading cue and low red markers were inspected at
normal camera scale. This run was unranked and not compared with a clean
sector reference. Repeat with RELAY_LATE_MERGE=1 and the normal browser tool.

### Per-guide targets

A rendered DevRig Rift to Tide replay from the normal grid saved Cyan/Ice
at 23.57 s and 3,710 points. The first Amber/Grip attempt started without
that ghost, then saved its own 22.77 s and 1,982 points. Retry retained and
showed the Amber ghost even with the menu selector changed to Cyan. The
overspeed retry finished on the escape apron and did not replace either
clean reference. All three had zero wall contacts. Synthetic standard pad
in muted Chrome software WebGL, not a physical-controller test.
Repeat with RELAY_COMBINED=1, RELAY_COACH=1 and RELAY_GUIDE_GHOST_PROOF=1.
