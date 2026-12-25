# Reversal Lab

Race Setup → **Reversal Lab** starts on The Pass in the open plasma basin. There are 250 m to build speed, then 795 m of timed road with two opposite bends. Hold Ice to set a reference, then use **Try Again** and switch to Grip as the HUD reaches the reversal. The actual handling buttons and saved bindings still work. A switch is not a condition for finishing.

The first complete pass in the set is the reference. Each retry starts in Ice at the same place and seed. Results split at the bend reversal and compare total time, drift points banked inside the sector, and ticks with a native wall event. Nothing combines these into one score. An unfinished run does not replace the reference; leaving and starting another lab starts a fresh set.

Gates on the existing route are 6410, 6810 and 7205 m. They require real forward crossings in order. No changes to geometry, forces, car tuning, jets, or speed limits. The lab is unranked and does not read or write course bests or ghosts. Race Setup selections are retained when you return.

`node tools/reversal-lab-test.mjs` exercises the counter rules. `node tools/reversal-lab-browser.mjs` drives a reference and a mixed line in isolated Chrome using injected normal controls. This is not a physical controller test or a WebGPU performance measurement.

