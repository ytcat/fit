# Delivery avatar over the cartons
Review changes only; do not deploy while the owner holds publication. Based on the 2.03 PR #56 candidate.

- The owner clarified lower right, not upper right. The stockroom lion is at the lower right, seen from behind. The camera is lowered from approximately 52° to 42° above the straight floor, revealing the carton fronts. Uses the existing street-clothed game rig baked to an animated alpha sheet, with both shoes planted throughout the idle loop. No second skinned rig or live animation renderer.
- The rack and gear preview are back in their original area. The left-weighted lower three carton groups leave a clear aisle for the figure. The figure's floor shadow and both feet share a responsive world-space anchor. Carton construction, 24-card count, pairs, wages and saves are unchanged.
- Reproduce sprite: `node qa/gym-delivery/render-handler.cjs`; then `python scripts/build_offline_manifest.py`.
- Verify `node qa/gym-delivery/rear-layout.cjs <outdir>` for three touch viewport compositions and the actual item inspection. `node --test tests/gym-delivery*.test.cjs tests/offline-version-match.test.cjs` covers the unchanged rules, legacy save, payment and cache.
