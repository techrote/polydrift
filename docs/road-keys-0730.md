# Remappable drift slots

Open Controls and choose one key for each Grip, Slide, and Ice slot. The usual defaults remain 1, 2, 3 if available. The menu hint, live buttons and active indicator show the key actually bound. Choosing another slot's key trades the keys; a reserved gameplay/browser key cannot be selected. A driver's new remap takes priority and moves the conflicting slot to the next available choice. Reset handling keys does not change driving controls.

Bindings persist on this origin in their own settings key. No automatic migration to another preview port, no new cloud record, no changes to physics, vehicle mode coefficients, boost or score identity. During a run the selected key goes through the existing non-impulsive road-mode switch. Shift can be held for a drift. Repeated keydown or a browser modifier chord cannot switch a mode.

Verification: `node tools/road-keys-test.mjs`, `node tools/handling-modes-test.mjs`. The separate launcher harness `tools/road-keys-browser.mjs` verifies swap, reload, remap, Shift-held switching and live boost, click switching, driving-input collision and reset on a temporary loopback origin. It does not assert physical controller remapping, archival replays, or dynamic/airborne mode feel.
