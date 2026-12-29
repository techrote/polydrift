# Basin Relay: Rift to Tide

Under **Challenges → Basin Relay terrain**, choose **Rift to Tide** and start Basin Relay. It's one run from the standing grid through the basalt pinch to the tidal exit, with both alternatives visible before you commit.

- **Sheltered Ice line:** take the left cyan gate through the rift. Stay away from the current and brake early for the service gantry.
- **Grip cut and current:** switch to Grip after the reversal, make the right amber gate and hold the right-hand mint chevrons as the shore opens. Leave the current in time to straighten and brake.
- **Overspeed recovery:** if you overcook the service gantry, stay in the run and aim between the red posts at the escape apron. The result explicitly marks the recovery.

The rift narrows the same terrain the car collides with. The forward and lateral current acts on the right as that shore opens, with no jet fuel cost. The standing start, jet, normal finish, escape and unranked scoring are shared with the other Relay layouts. The three existing terrain settings remain selectable.

## Intake Shelf

Between **Approach** and **Reversal**, follow the cyan pilot lights left up the
bank if you want more grip and a calmer entry. Ease the steering across the
side slope, stay in Ice, and let the shelf roll back down into Reversal.
Alternatively, stay beside the amber marks on the low deck to carry speed,
then switch to Grip after Reversal and follow the right line into the current.
Neither fork adds a gate or makes the other line mandatory.

A from-grid deterministic drive of the full six-gate run reached Tide Pump Lock
in 42.42 s on cyan (3,580 banked points, no jet) and 41.53 s on amber
(2,012 points, jet through the runout). Both were clean. These are two valid
strategies, not a like-for-like claim about which surface is faster. The
older timing table below predates the shelf and the Pump Lock finish.

## Historical rendered verification

DevRig Chrome software WebGL at 390 × 740, synthetic pad input from the normal grid, no position injection. All three logged no wall contact, no jet, and retained a previously saved practice best:

| Line | Grid to finish | Banked points | Current ticks | Outcome |
| --- | ---: | ---: | ---: | --- |
| Sheltered Ice | 23.57 s | 3,710 | 0 | Service gantry at 218 km/h |
| Right, Ice → Grip | 22.75 s | 2,012 | 132 | Service gantry at 217 km/h |
| Right, braking omitted | 23.70 s | 1,981 | 133 | Escaped after 372 km/h gantry refusal |

These are different driving strategies, not a matched isolated time gain. Classic and the selected normal circuit were preserved. To repeat the connected-route witness set `RELAY_COMBINED=1` before running `node tools/basin-tidal-browser.mjs` with the normal browser tool setup.
