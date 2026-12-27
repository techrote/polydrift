# Basin Relay: optional line guide

In **Challenges → Basin Relay**, choose your terrain and a Line guide before starting. Use **Rift to Tide** to compare both of these strategies on the same continuous course:

- **Cyan arc / Ice:** turn in early for the longer left-hand rift line. Stay out of the right current. The guide makes the cyan lead-in easier to follow and moves its first brake board forward to 7,650 m.
- **Amber cut / Grip:** switch manually after the reversal and take the later right-hand line. Use the right current where present, straighten, and brake at the regular 7,740 m boards.
- **Off / both lines:** the original two visual lines and brake boards remain. Both gates remain open on either guide. The guide never changes the vehicle, gates, current, recovery, timing, score, or record eligibility. You can use the other line at any time.

The brief changes with the terrain so it never teaches a current that isn't there. The chosen guide survives a normal retry. The escape apron still handles a missed or overspeed gantry; it takes priority over coaching advice.

## Verification

Rendered Chrome software WebGL at 390 × 740 on DevRig, using synthetic controller input from the standing grid:

| Guide and drive | Time | Points | Current ticks | Finish |
| --- | ---: | ---: | ---: | --- |
| Cyan, stay Ice | 23.57 s | 3,710 | 0 | Gantry at 218 km/h |
| Amber, manually switch Ice → Grip | 22.77 s | 1,998 | 132 | Gantry at 216 km/h |
| Retry Amber, omit braking | 23.70 s | 1,996 | 133 | Recovered after a 372 km/h gantry refusal |

All three had zero wall contacts and used no jet. Retry retained the active guide even when the menu selector was changed off-screen. Returning left the selected normal circuit, GP mode and saved record unchanged. The main physics module and Classic tune were not edited. The lead-in and runout were inspected in rendered play. These are driving-strategy demonstrations, not paired speed benchmarks.

To reproduce, set `RELAY_COMBINED=1` and `RELAY_COACH=1` for `node tools/basin-tidal-browser.mjs`. The existing standard witness still defaults to coaching off.
