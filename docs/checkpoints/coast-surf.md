# Coast surf · Free Walk visual checkpoint

Base: public DEV 2.13.1, `deed9fafd4696ad4473816b6882a7f9e50e61cfa`. Branch: `wip/coast-surf`. Local checkpoint, not deployed; independent of the Fair Duck slice.

## Result

Blue nearshore rollers and bright foam move toward the real sandy shoreline. The wash uses the same phase on the sea and the real low sand, so the last part of the wave passes over the sand and fades rather than ending as a fixed white border. The sand remains visible through the blue wash. The changed material is an optical simulation, not physically transparent/deep water or collision geometry.

Only the Free Walk build encodes signed distance to the authored mesh wet line in the existing sea distance texture’s spare blue/alpha channels. Existing shore-distance channels are preserved. No extra mesh, draw call, triangle, persistent texture, sound, story, props, navigation or collision changes. The low sand shader samples the shared field only near sea level. The overhead build continues using its original field layout, shader and art.

## Checks

- `node --test tests/{offline-version-match,free-walk-height-raster,walk-town-look,walk-night-lights}.test.cjs`: 5/5 pass.
- `git show deed9faf:adventure/gloryland-map.js >/tmp/coast-baseline.js`, then `COAST_BASELINE=/tmp/coast-baseline.js node qa/free-walk-city/coast-surf.cjs <artifact-directory>`. Set `GOTR_CHROMIUM_EXECUTABLE` to a compatible local Chromium executable if the default is unavailable.
- Low-tier production FreeWalkTown rendered in 393×852 software WebGL, English, both daylight and night. Four matching phases each at beach and close wash. Working-quay image and original overhead image are each pixel-identical to baseline in both lighting grades. Dry sand, working quay and reference rock are outside the surf field. Each shot kept exactly its baseline render draw/triangle counts. The 2,263 sampled coastal heights/walkability pairs were exactly unchanged.
- Standalone wet-sand diagnostic hides only the sea: baseline renders one identical sand image through all four phases; the candidate renders four different images in both grades. This confirms actual wet sand changes, not only foam lines moving in open water.
- Matched PNGs, counts and contact sheets in shared review folder `gotr-coast-proof`. This is a rendered walking-city fixture, not an FPS benchmark, native iPhone or post-release smoke. No approval implied by QA.

## Next

Integrate on the then-current agreed release base. Refresh the exact `gloryland-map.js` cache token consistently in Free Walk, StorySets, Adventure UI, prefetch and offline manifest as part of release integration. Do not change the current public version from this checkpoint. Run native Safari touch/performance and the exact-candidate CI alongside the normal release gate. No storm mechanics, character changes or shoreline sound are part of this slice.
