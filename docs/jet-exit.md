# Jet Exit | Coast
From Challenges, choose **Jet Exit**. It starts a short practice run on the existing Coast Rocket Basin in Grip. Drive normally through the bend and keep **at least half a tank** for the bend-exit gate shown by the HUD. Then hold your normal jet control while driving forward for at least 12 simulation ticks between the bend-exit line and the finish. The gate-crossing tick, stationary thrust and reversing outside the marked section do not count. Keep off the wall. You can change handling, but changing modes does not fill the tank or satisfy the jet requirement.

The finish card reports the real sector time, measured reserve at the bend exit, finish speed, and why a run did or did not clear. Retry starts from the identical approach; Back restores the previous menu. Ordinary lap/drift records and Classic or RC tuning are not changed.

## Matched native-simulation witness
`node tools/jet-exit-test.mjs` uses the stock Coast course, initial Grip, steering/accelerator/brake input and the existing jet bit. From matched starts: early jet was fastest at 499 ticks but had 24% in reserve, so it did not clear; saved jet retained 100% at release, fired for 54 exit ticks and cleared in 539 ticks. No jet also retained 100% but did not clear, at 541 ticks. No wall contacts in the three tested lines. These are scripted examples, not competitive or human times.
