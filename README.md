# R6 Pose Studio

A touch-first web app for iPad that lets artists pose a Roblox R6 character (male or female) in 3D and use it as drawing reference.

- Exact R6 proportions: Torso 2x2x1, Arms and Legs 1x2x1, Head 2x1x1, with Motor6D pivot positions for Neck, Shoulders and Hips.
- Tap a part, then drag the gizmo rings or use sliders. Move the whole body with the Root joint.
- 14 preset poses, mirror, undo/redo, saved poses, JSON import/export.
- Camera presets, adjustable field of view, background colours, transparent PNG export.
- Add to Home Screen on iPad for a full-screen app.

Static site, no build step. Three.js is vendored in `vendor/`.
