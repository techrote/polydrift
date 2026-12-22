# Handling-mode handoff over moving plasma crests

Test-only qualification on DevRig at the exact 0830 gameplay baseline. Run
`node tools/crest-handoff-test.mjs` from the worktree. No gameplay, scoring,
surfaces, renderer, saved records, or browser settings are changed.

An ordinary-input route follower accelerates, steers and brakes from the real
start. After 12% of the circuit, it finds a positive local height maximum of
the same moving ocean function the renderer samples, along the car's actual
trajectory. These are course-relative samples of travelling waves, not a
global spatial maximum or evidence the wheels left the surface. The current
kart is a planar solver with wave pitch/roll and slope effects; it has no
vertical velocity or tyre-contact-loss state to qualify as 'airborne'.

At two selected points per route (one under live jet), replay the exact
same input history through the detected crest and compare no switch,
Ice -> Grip -> Ice, and Ice -> Slide -> Ice. The second switch comes nine
ticks after the first; the window ends 30 ticks after the crest. Entry
speeds for seed 9, ordinary/boost (km/h): Pass 424.73/436.21, Boulevard
422.68/531.13, Grand 231.74/520.46. Seeds 9 and 71 agreed because practice
runs are empty; that is repeatability, not additional traffic diversity.
Unknown route keys and duplicate first-seed route sample poses are refused.

36 arms, 48 switches; immediately at each switch, complete sampled pose,
velocity, yaw/rate, control state, live jet and charge, drift chain and
banked score are exactly preserved. The first post-switch driving tick
blends coefficients rather than snapping. No wall impacts, extra ignitions
or positive jumps in live boost state in any selected reaction window.
Once the ordinary tyre forces advance, traces are allowed to diverge:
roughly +0.04 km/h up to -0.76 km/h at the window end among these arms.
This is not a claim that a switch makes a faster line, a whole-lap clean
record, a rendered playtest, real airborne physics, or completed issue #3.

