# Keep the complete destination route inside the map

DEV 2.20.1 base is `63160423d1f6b32d887b79408c0a4ed6c3920c53`. Work branch: `wip/map-wayfinding-night`.

The long route from the Fair/Neon area to the Docks exists. On a 393×750 portrait map, its 125 ground points project to horizontal NDC −1.189…+1.186 when the existing preview caps the camera distance at 330; the visible frustum ends at ±1. Real 393×852 Chromium Map → Next mission returned 99 drawn dots and clipped at −1.250…+1.247 NDC. Route calculation and walking are not the failure. Reference origin: walking x=276, z=52; actual Docks destination x=−40.75, z=148.25.

The live map now fits each dotted ground position using the actual perspective and available viewport. An explicitly preselected destination still fits after camera creation; reopening an active route keeps the broad overview so other pins remain easy to browse. Preserves the original 3D map, pin graphics, normal zoom gestures, Go versus Go Direct, HUD, mission milestones, and all saved data. The chapter overview uses its existing framing.

Verification: `qa/free-walk-city/neon-docks-route-native.cjs` verifies via native touch that Next mission fits the full route inside the rendered map, then Go retains position and activates the same Docks objective. Its disposable save positions the player before the test; actual device Safari and full walk to the Docks are not certified by this check. Raw evidence is outside the repo in `overnight-map-proof`.

Integrated QA caught a follow-up: reopening the map with an already committed Bruno route triggered auto-framing, zooming the map so Otto’s pin was no longer tappable. Reopen now preserves the broad overview while continuing to draw the existing route. The existing native one-map test verifies touching Otto, backing out without changing Bruno’s route, and deliberately choosing Otto.
