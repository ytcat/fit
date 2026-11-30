# Fairground camera clearance
Local review only. This slice is separate from city joystick steering and from the already-corrected entrance marquee geometry.

- On the 2.03 geometry, two walkable aisle repros near `(278, -32)` and `(280, -30)` hit the baked Wheel collision surrogate's low boarding platform: y=2.70 m surfaces appear beside the camera target ray in the platform height raster. The old 11.50 m boom could retract to 0.08 m while the player remained on valid floor.
- Derive a camera-only elevation collar from the existing Ferris Wheel support's world bounds. The target gains up to 0.66 m, eased by the existing follow lerp. Taper the camera hull only near the player and only in the collar; keep the checked center ray and full camera-eye clearance. The hard safety clamp, manual orbit, player navigation and all visible stage assets are unchanged. No added per-frame rays.
- Verify `node --test tests/free-walk*.test.cjs tests/offline-version-match.test.cjs`.
- Real WebGL geometry replay: `node qa/approved-city/fair-camera-clearance.cjs` (four aisle passes plus the unchanged entrance; optional `GOTR_CHROMIUM_EXECUTABLE`). Separately, `node qa/approved-city/fair-touch.cjs <file.json>` is the 393×852 CDP dual-finger input check. Neither is a physical iPhone Safari test.
