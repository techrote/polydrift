# Basin X: tight-exit clearance study

The previous input pulse established a score versus settle-time trade-off. This probe
asks whether it matters at an actual bend. It drives along the shipped Rocket Basin
geometry from the Coast/Pass practice-grid positions. The same Slide approach and
real brake/handbrake input are used within each comparison. After the pulse the
driver follows the same closed-loop input rule under each profile; it does not
inject pose or velocity. No boost, wall contact or gate-triggered score.

The proposed opening is a 12 m gate centered on the route (Coast s=1805;
Pass s=6795 control), with 1.5 m clearance reserved per side. Crossing is
interpolated between simulation ticks. The resulting test is
abs(lateral offset) <= 4.5 m. The posts are not in the shipped level yet;
this is a geometry check, not obstacle collision or render evidence.

| Coast approach | Hold Slide offset | Grip offset | X offset | Bank: Slide / Grip / X |
| --- | ---: | ---: | ---: | ---: |
| 24 ticks of right + brake + drift | +12.24 m | +8.49 m | **+1.26 m** | 1169 / 994 / 950 |
| 19 ticks of right + brake + drift | +8.55 m | +5.84 m | **+1.75 m** | 1451 / 1220 / 1124 |
| 19 ticks of left + brake + drift | −24.16 m | −24.09 m | −18.60 m | 1195 / 973 / 700 |

The right-approach pairs were selected from a discovery sweep, not independent
evidence. All three profiles miss on the wide-left negative control. On the easier
Pass control all three clear and staying in Slide banks the most, so X is not a
mandatory button or a universal win. The narrow Coast setup is worth a visible
practice trial: show the opening early, keep score separate from clearance, and
measure recovery via player inputs on varied entries before choosing the final width.

Run `node tools/basin-x-exit-gate.mjs`. The fixture measures stock simulation
handling only. No live preview, ranked scoring, track or physics changes.

## Try Coast Catch

Open **Challenges → Coast Catch**. You start in Slide on the Coast plasma basin.
Build a drift, then choose whether to keep it or straighten for the amber gate.
Use **5** (X handling), **2** (Slide), or **Y** on a standard controller to
switch between Slide and X. A clean Slide entry can fit; X is not required.
Continue past the gate to bank the attempt. The result separates clearance,
elapsed time and drift points. **Try Again** returns to the same start. The
trial does not write a ranked time or use the garage's Classic tune.

The two world-space posts define a 14 m opening. At the first forward
crossing the test checks a conservative yaw-adjusted 3.0 m × 5.2 m
vehicle envelope, independently of the chosen paint/body mesh. Posts are
visual references, not hard collision objects; a miss can continue into
the run-out. Existing wall contacts still disqualify the attempt.

### If the amber gate goes wide

Straighten and brake onto the wider blue apron, then drive through to the end
of the run-out. The apron checks clearance and speed on its painted crossbar.
It records a recovery, not a clean gate or a banked line. Overshooting or
hitting the wall still fails. The apron is visual road authoring, not a
hard barrier or a change to vehicle grip.
