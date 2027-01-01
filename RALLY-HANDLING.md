# Sega Rally handling reference for Polydrift

## What Sega actually documents

Sega’s [Model 2 arcade archive](https://www.sega.jp/history/arcade/product/7420/) documents real-car testing and advice from rally drivers. Producer [Tetsuya Mizuguchi](https://www.mzgc.net/hello-world-2.html) describes repeatedly driving a dirt course to understand drift feel. He treats gravel sound, steering reaction and cabinet vibration as separate cues; a game can transfer the useful timing without reproducing the cabinet feedback. The [arcade Twin manual](https://wiki.himuland.eu/bornes/sega_rally_championship/sega_rally_manuel_twin.pdf#page=23) documents analog calibration; centering raw steering values 0x7D–83 does not reveal the in-game steering curve. I did not find documented original tire coefficients, yaw constants, or simulation frequency.

The [Windows 95 manual](https://segaretro.org/images/7/71/SegaRally_PC_US_Manual.pdf) gives a useful repeatable test path: Time Attack / Free Run, stock Celica and Delta, Normal handling, manual gear and live speed/gear/RPM. It describes lift/reapply, brake taps and downshifts as different corner entries. Test the PC release first if available and compare the same stock car and techniques on the cabinet; do not pool telemetry or take the advertised equivalence as a measured fact. The [current MAME driver](https://github.com/mamedev/mame/blob/master/src/mame/sega/model2.cpp#L6855-L6859) marks the Sega Rally sets not working, so don't prescribe MAME for this experiment.

## Characterization protocol

Record calibrated, timestamped steering, brake, throttle and gear and align them with unique game frames. Run the same flat patch on dirt and asphalt; repeat at several measured speeds and with mirrored inputs. Begin at matched entry speed, hold a short steer pulse, then compare release, countersteer, throttle lift and brief brake. Use static landmarks or recover ground-plane pose to compensate the chase camera. Raw pixels of a car in a moving chase camera are not world positions.

For ground-plane car pose p(t) and heading ψ(t):
- Steering response: yaw rate r = ψ̇, time to 63% of the first response, maximum yaw rate, and r/(v δ) for calibrated steering command δ. Do not call δ road-wheel angle unless confirmed.
- Slides: β = wrap(arg(ṗ) − ψ), the travel–nose angle; peak and sustained |β|, plus speed retained v_exit/v_entry. Curvature κ = (ẋÿ − ẏẍ)/|ṗ|³ estimates lateral acceleration v²κ only once distance scale is good.
- Recovery: time to |β| < 5°, reverse-slip overshoot, and lateral velocity decay. If the residual supports an exponential fit, report half-life ln(2)/λ; if not, report the actual response curve, not one magic friction number.
- Compare multiple runs and report range or median, not a single aesthetically chosen corner. Use matched capture to compare steering timing before trying to fit individual coefficient values.

## What this prototype implements

The solo Ice Basin mode keeps a ground velocity vector separate from hull yaw, with a short yaw response and modest self-alignment, slip-dependent lateral damping, and weaker rear-like grip under the handbrake. It is an arcade controller rather than a fitted two-axle Sega model. Nitro applies a timed acceleration along the current hull axis; it doesn't replace or point the momentum vector. The ordinary race simulation is separate. The plasma floor's harmonics are shared between WGSL vertex displacement and the kart's slope, pitch and roll sampling.

Measured here, not Sega telemetry: at 17.35 m/s entry (~62 km/h), the two scripted mirrored handbrake/countersteer runs peaked at 30.2° and 32.5° and regained |β| <5° in 0.38 and 0.42 s after the countersteer began. The matched right steer without handbrake peaked at 13.4°. The directional jet arm was 8.56 m/s ahead of the no-jet control at the comparison sample after the burst. These are one course and input pattern; they don't establish handling quality across speeds or terrain.

If tuning needs more control over front response versus rear release, measure before replacing this with a two-axle model. A candidate is Fy = Fmax tanh(Cα/Fmax) on each axle, with slip angles derived from body velocity, yaw rate and steering, and ṙ proportional to front minus rear moments. [Stanford drifting research](https://ddl.stanford.edu/publications/thesis/dynamics-and-control-drifting-automobiles) is a reference for that model family, not evidence of Sega's implementation.
