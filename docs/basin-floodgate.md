# Floodgate Works

In **Challenges → Basin Relay**, pick **Floodgate Works** from the terrain selector. Two actual gate housings sit at different lateral offsets before Reversal. Their painted edges and guide dashes refer to the same positions and dimensions the cars collide with. Guide paint does not steer the car, advance a split, or change the grip. From there the drive continues through the Rift, current and spillway, then to the speed-limited service gantry.

- **Cyan outside arc:** Keep both housings to your right; use the wide left Sweeper line and sheltered left side of the current. Stay in Ice if prioritizing drift points.
- **Amber cross-cut:** Take the right of the first housing, then cross left before the second. From Reversal, Grip makes the tight right Sweeper and current approach easier to place.
- **Gantry recovery:** If you enter too fast, continue through the red escape apron instead of restarting. The result records the miss and the recovery. Retry returns to the same Floodgate standing grid.

The result calls out the line you actually drove, independent of the optional guide. If you clip a housing, steer around it and keep going; the HUD calls out the hit and the result remembers it.

The native geometry test drives into each new housing and compares with the same point on Rift to Tide, where neither housing exists. Both guided centerlines clear the new solids. Existing Relay, Foundry and exact Classic baseline tests pass. This is a separate unranked route variant; the original tracks, Classic handling, normal leaderboard and live preview are unchanged.

Rendered proof uses normal scripted pad input from the grid in 390×740 Chrome software WebGL, with the standard menu and retry actions. No pose injection, forced finish, controller hardware or human-time claim.

| Rendered drive | Grid to finish | Banked points | Finish |
|---|---:|---:|---|
| Cyan outside / Ice | 24.82 s | 3,049 | Gantry, no wall contacts |
| Amber cross-cut / switched to Grip at Reversal | 24.35 s | 1,362 | Gantry, no wall contacts |
| Amber cross-cut / too fast at Gantry | 25.30 s | 1,353 | Escape apron, no wall contacts |

The cyan witness passed the housing midpoints at x=-11.34 and -8.52. Amber passed at x=+11.45 and -6.14, verifying an actual change of side rather than simply a different coaching label. Main menu selection, Retry and the existing ranked record fixture were preserved. Run the rendered proof with RELAY_FLOODGATE=1 in tools/basin-tidal-browser.mjs.

**Compare lines without a leaderboard.** The first clean run on each Basin Relay terrain becomes a page-session reference. Try Again keeps it, even if you change lines on the next attempt. Each clean gate briefly shows time ahead or behind. The finish compares both time and banked points against the same run. A recovery finish deliberately does not compare its apron time with the gantry. No reference is saved to a record or carried into another terrain.

## Through Reversal into the Sweeper

The painted lines no longer both fold back to the centre after the second housing. Stay left on the cyan arc through Reversal and into the left Sweeper gate, or take the amber cross-cut, clear the second housing on its left, then peel right before the pinch. The chevrons continue into the corresponding Sweeper gate. They are optional advice, not invisible checkpoints. The housings, Rift walls, existing current, gate widths and other variants are unchanged.

DevRig, normal standing grid, scripted standard-pad input, Chrome software WebGL. Both clean runs used no jet. Cyan stayed in Ice, finished in 25.00 s, banked 3,199, and used no right-channel current. Amber switched Ice → Grip near 6816 m, used 132 current ticks, finished in 24.12 s, and banked 1,486. The overspeed amber run missed the gantry limit at 373 km/h and finished in the recovery apron in 25.07 s. All three ran without recorded contact; these are illustrative lines, not a speedup versus the previous build or a human-controller test.

## From the spillway to the gantry

The outside line now keeps its cyan dashes on the sheltered side of the pump island and marks an earlier brake point. The amber chevrons stay on the powered side until the island is behind the car, then bend toward the 250 km/h gantry. Separate brake paint makes that decision legible even with coaching off. Neither line adds a gate or changes the existing current, collision shapes, or records.

Driven from the usual grid in isolated DevRig Chrome software WebGL using the normal standard-pad adapter, both clean strategies reached the gantry without jet or contact. Cyan/Ice finished in 24.98 s for 3,079 points, with no current. Amber/Grip finished in 24.12 s for 1,486 points and 132 current ticks. The overspeed amber run recorded a 372 km/h miss and cleared the escape apron in 25.07 s, also without contact. The narrow proof checks opposite sides of the island, the in-game cues and preservation of the baseline record. These are scripted controls, not human timings or physical controller evidence.

## Brake in your lane

A real concrete caisson now splits the Floodgate braking approach after the pump island, from 7705 m to 7818 m. Stay in the sheltered left lane to brake early, or run the current out on the right and brake later. Only merge toward the wide service gantry after the striped end. The object drawn in-game uses the same bounds the car hits. It does not change the current, braking forces, target speed, or available escape apron. An early cut into it costs momentum but can still be corrected without restarting.

From the normal standing grid in the deterministic game simulation, cyan Ice cleared in 1499 ticks, 3,079 points, 0 contacts; amber Grip in 1447 ticks, 1,486 points, 0 contacts and 132 ticks in the current. They passed the caisson midpoint at x=-4.83 / +8.71 m. A deliberate cyan early crossover made 2 contacts, reduced the midpoint speed to 179 km/h, and still got through the gantry at tick 1510. The overspeed amber run entered the gantry at 372 km/h, missed, and took the escape apron without contact. This is scripted simulation evidence, not rendered or human drive times. No Classic, ranked record, or live preview change.

## Braking traction after the spillway

Floodgate Works alone now has a dark, shallow wash ribbon on the right of the braking caisson from 7690 m to 7824 m. It tapers in and out with the lane edges. The wet core reduces braking force by up to 26% and sideways tyre recovery by up to 15%; it has no automatic steering or speed cut. The cyan lane stays dry and unchanged. For the amber line, straighten in the current and start braking before the wash rather than relying on a late correction. Neither the current nor the service gantry's acceptance changes.

`node tools/basin-wash-test.mjs` compares equal entry speeds and unchanged geometry on the wet band versus the sibling relay with no wash. `node tools/basin-caisson-test.mjs` verifies both normal standing-grid lines and the existing physical recovery branches under the new traction. These are scripted simulation checks, not human drive times.

## Drainage Return: save an overspeed run

Floodgate Works now treats the red escape apron as an entry, not a finish. After a missed service gantry, enter the apron between the red marks, then brake and centre the car in the marked Drainage Return strip. It accepts forward motion at or below 240 km/h between 8240 and 8370 m, within 10 m of centre. The full strip counts, not just its leading edge: you can enter fast or slightly wide and still correct before its end. The finish remains unranked and never replaces a clean gantry reference. Other Basin Relay variants retain their original apron finish.

Standing-grid simulation with ordinary controls: both clean lines still reach the service gantry, and the right line can recover after a 372 km/h miss without contact. Driving all the way through the return without braking does not finish. `node tools/basin-caisson-test.mjs` checks both outcomes and the return strip's speed, width and direction together.


DevRig headless Chrome software WebGL, normal scripted gamepad input from the grid: cyan Ice 24.98 s, amber Grip 24.08 s, and overspeed amber recovered in 27.95 s after missing at 373 km/h. All three had no wall contact. The rendered cue and result were inspected; Retry preserved the clean reference, and Back restored the unchanged Monza GP setup. These are not human or hardware performance timings.


## Read the two finishes at speed

The clean finish runs under the high, glazed service bridge. If you miss the gantry, stay with the red apron, then look for the lower concrete drain mouth with ribbed sidewalls and amber bars. The green strip is still the confirmation that you are slow enough and centred; the amber bars identify the structure, not a new timing gate. The two structures are scenery and leave the existing collision, timing and scoring unchanged.

For normal driving-view captures, set RELAY_CAPTURE to an existing folder and run the rendered proof with RELAY_FLOODGATE=1 and RELAY_LANDMARK_PROOF=1. It captures the service bridge before the clean finish and the drain approach after apron entry.

### Left service shunt

Floodgate Works now keeps two ways to save an overspeed gantry miss. Enter
between the red apron marks, then choose the existing wide centre return at
240 km/h or the narrower blue service strip on the left at 205 km/h. The
unmarked gap between strips awards nothing, and reversing or rejoining after
both end marks does not finish the run. Both branches remain recovered and
unranked; they do not replace clean guide records or add collision barriers.

DevRig Chrome software WebGL, normal grid with scripted standard pad: cyan
and amber cleared the regular gantry in 24.98 s and 24.08 s with no walls.
A third run missed the gantry at 372.52 km/h, entered the apron, braked and
kept left to earn LEFT SERVICE SHUNT at 28.80 s, also without a wall. The
prior centre return and no-brake failure passed the focused simulation
fixture. Run the rendered scenario with RELAY_FLOODGATE=1 and RELAY_SHUNT=1.

### 2027-01-02: choose the recovery lane before the splitter

A physical low, tapered lane divider now occupies only the shared Floodgate recovery apron (8195 to 8234 m chainage, -11.5 m centre; 1.5 m body width). It ends before the existing left and centre timing strips. Choose the blue left service shunt or mint centre drainage return early; a glancing strike uses the ordinary collision response and gives a steer/brake cue, not an automatic recovery. No new points, force, score eligibility, or route tuning.

Focused stock/candidate production Node 24.24.0 fixed-step witness (normal race-grid start, same ordinary steering/throttle/brake):
- Centre: 1677 ticks, 1486 points, zero walls, exact per-tick digest equal to stock.
- Left: 1728 ticks, 1568 points, zero walls, exact per-tick digest equal to stock.
- Wrong approach (-13 m target after the missed gantry): stock crosses freely (1702 ticks, zero walls). Candidate makes one glancing physical contact at 8191.738 m, slowing 60.431 to 46.793 m/s, then the driver follows the visible right/brake cue and recovers to the centre strip (1712 ticks, one wall). Miss remains an invalid clean reference.
- All non-Floodgate variants remain clear at the divider coordinates; tapered contact normal points outward. An independent Classic 180-tick trace is bit-exact. Actual production drawing emits the same exact tapered nose and rectangular body footprint as the new collision polygon.

Run `node tools/basin-flood-shunt-divider-test.mjs`. Graphics qualification is limited to actual emitted world vertices; Chromium wrapper exists but executable is absent on the isolated Cloud host, so no browser/pixel or human play claim.
