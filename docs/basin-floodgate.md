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
