# Rift to Tide | Spillway Island

**Race Setup → Challenges → Basin Relay → Rift to Tide.** A concrete spillway runs down the start of the tidal reach. Its nose and sides are real collision surfaces, not just scenery. The island sits right of centre to leave room for the broad, sheltered **Cyan Arc** while leaving the **Amber Cut** a narrower, faster path through the existing current. Choose a side before the nose. Cyan and amber signal lamps face their respective channels. The channels rejoin ahead of the 250 km/h gantry; the red escape apron still handles a late or missed gantry.

Island contact is confined to this unranked layout. The swept car movement and rendered island share the same bounds. No changes to Classic, RC, ranked records, the individual Rift Cut or Tidal Reach layouts, the current's force, or the live preview.

`node tools/basin-tidal-test.mjs` checks both clear sides and the corresponding actual nose collision in the simulation. The browser witness uses ordinary synthetic controller controls from the grid in isolated WebGL. It is not a human or hardware performance benchmark.
