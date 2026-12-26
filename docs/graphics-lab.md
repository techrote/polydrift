# Polydrift graphics lab

The launcher foregrounds Drift Attack, classic circuits versus open basins,
Grand Prix and qualifying. The pause menu opens the same saved Graphics lab.
Clear line, Charged and Fever dream are game-specific effects presets; the
imported look bank supplies compatible plasma colours, generators and sky
tones rather than attempting to recreate the donor app's camera or AA stack.
Donor-only ABSURD AA is deliberately excluded. Nothing here changes physics.

The visible city lattice was isolated to negative bloom: the old wide sparse
blur duplicated thin depth edges at regular offsets. Polydrift now uses
closely spaced Gaussian taps, with bounded user-adjustable spread and strength.
Separately, the previous procedural cloud pass jittered every ray in low-resolution screen
space. Smooth cloud sampling is now a deterministic midpoint at zero grain,
separate from local plasma ray/voxel dither. Both are adjustable and default to
zero, with cloud rays and reconstruction independently tunable. Distance haze
remains an independent smooth shader. Use Charged for the standard look,
Clear line for clean visibility, and Fever dream for a stronger plasma layer.

WebGL fallback remains playable and disables unsupported GPU settings explicitly.
Kerr remains an optional local upstream renderer; its third-party files are
not part of this checkout. Browser validation should compare the same Monaco
camera, exercise real preset/slider state, and verify both menu and pause paths.

To share an exact custom look, open **Share a graphics look**, choose **Get
current code** and copy the selected text. Paste it into the same panel on
another browser and choose **Apply pasted code**. The code includes the look
bank selection and visual settings, including the backdrop and car effects.
It contains no controls, driving tune, route, or records. An unsupported
code does not replace your current look. The WebGL fallback leaves the
WebGPU controls, including this panel, disabled.
