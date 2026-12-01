# Shore life · public beach angler

Base public DEV 2.14.0 `ccf47aad8d06c7fc6ba626bdb9f6ed0aa867b46c`. Standalone `wip/shore-life`, not a release. No edits to Gloryland map, Coast surf, Fair, network calls, existing audio, story, wallets, or route logic.

One original low-LOD penguin, dressed in an oilskin vest and knit cap, fishes at the established sandy waterfront near world `(212.10, 0.299, 127.74)`. An approximately 14-second loop has a backswing, cast, water wait and bobber bite, a turning reel, lifted silver catch, and stowing the fish in the open grounded bucket. The tip and eyelet move together with a lightweight dynamic line; the rig stays within roughly 3–6 m of its scene action. Near-only rig updates cap near 28 Hz and are hidden beyond 30 m on low tier. No external model downloads, lights, texture or shadow maps. The same low beach gets a small body collider; nearby player lanes were preserved.

## Review and verification

- `node qa/free-walk-city/shore-angler.cjs`: day and night, real walking heightfield before/after, five exact inland paths with at least two uninterrupted, rod/line/bobber joins at over 500 evenly sampled poses per grade, water surface float, catch sequence, update culling and park/resume/dispose. A small location-only footprint changes; elevation and navigation outside it do not.
- `node qa/free-walk-city/shore-angler-browser.cjs <review-dir>`: production Town update, real low-tier software WebGL at 393×852 in day/night, twelve phone-sized frames per grade, including matched wait before/after, rear angle and catch closeups. `GOTR_CHROMIUM_EXECUTABLE` can point to local Chromium. Matched source frames and counts in shared `gotr-shore-angler-proof`. Native iPhone FPS and full gameplay shell are not measured.
- `node --test tests/{offline-version-match,free-walk-height-raster,walk-town-look}.test.cjs`: 4/4 pass.

Review the contact sheets, then merge only as a future approved slice after testing the combined exact candidate. No approved changes to release number, coast shader, overhead map or deployment.
