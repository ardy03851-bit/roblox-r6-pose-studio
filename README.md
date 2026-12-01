# R6 Pose Studio

A touch-first web app for iPad that lets artists pose a Roblox R6 character (male or female) in 3D and use it as drawing reference.

- R6 block sizes and Motor6D pivots (Neck, Shoulders, Hips), with smooth rounded limbs and a separate female body shape.
- Tap a part, then drag the gizmo rings or use sliders. Move the whole body with the Root joint.
- 14 preset poses, mirror, undo/redo, saved poses, JSON import/export.
- Camera presets, adjustable field of view, background colours, transparent PNG export.
- Add to Home Screen on iPad for a full-screen app.

Static site, no build step. Three.js is vendored in `vendor/`.

## Build
`npx esbuild src/main.js --bundle --minify --target=safari15 --format=iife --alias:three=./vendor/three.module.js --outfile=app.js`
