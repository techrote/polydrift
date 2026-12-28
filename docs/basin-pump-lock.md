# Tide Pump Lock

Rift to Tide keeps the current/windbreak decision, then continues 810 m past Service Gantry to a new finish at Tide Pump Lock. No separate start, menu entry, boost bonus, or ranked timing. The gantry's existing half-width, pace check and red escape apron still apply; taking the apron rejoins the same sixth leg and remains a recovered run.

Follow the white pilot lights: right for the cut into the old intake platform, left across the switching basin around the dry pump house, then centre between the white end posts. The collision-bearing platforms share exact draw and physics dimensions. They reach the outer road walls and overlap across the centre line, so neither straight-centre driving nor skirting their far ends bypasses the reversal. The raised header and lock signage are visual rather than additional drive-blocking objects. The pump machinery is scenery, not a claimed interactive fluid simulation.

Only the unranked Rift-to-Tide variant gets the sixth timed leg. The other Basin Relay variants still finish on their original fifth leg. An in-memory clean practice ghost follows the whole run, while an apron recovery is excluded from clean references.

`node tools/basin-pump-lock-test.mjs` checks the split/finish distinction, existing variants, rejecting a crossing outside the finish posts, shared physical footprints, red-apron continuation and complete clean reference. With Chrome configured for browser tools, run `RELAY_COMBINED=1 RELAY_ISLAND_PROOF=both node tools/basin-tidal-browser.mjs` for both normal-start grid approaches. The witness sends ordinary pad controls; it does not reposition the car.

In two normal-start rendered runs with the final collision footprint, left Ice crossed the intake and dry-house sample marks at x=+10.09 m and -9.80 m (42.12 s green to finish; 3,498 points). The right Grip-switch/current line crossed at +10.55 m and -11.41 m (41.67 s; 1,996 points). Both finished at the 8740 m gate without wall contacts, misses or jet use. These are two viable lines, not a matched test of speed or score improvement.

If you miss the white end posts, keep going into the marked amber runoff, slow to 220 km/h or less and merge forward between the marks. The recovery counts as a missed finish and cannot set a clean reference. Crossing back through the old finish or reversing through the runoff does not finish the run.

In the isolated DevRig Chrome WebGL grid replay, a normal right Grip-switch line missed the white posts, merged forward between the amber marks, and finished recovered at 8794.06 m, about 54 m past the original line, at 175.93 km/h. One miss, zero wall contacts and no jet. The ranked-record control remained unchanged. The source-level gate checks separately cover clean references, overspeed, reversing and the other five-gate variants.
