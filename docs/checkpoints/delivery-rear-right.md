# Delivery avatar over the cartons
Review changes only; do not deploy while the owner holds publication. Based on the 2.03 PR #56 candidate.

- The stockroom lion stands at the upper right, viewed from behind at the board's downward angle. Uses the existing street-clothed game rig baked to an animated alpha sheet, with both shoes planted throughout the idle loop. No second skinned rig or live animation renderer.
- The rack and gear preview shift left together; all carton meshes, hit zones, pair rules, wages, open/close and save behavior are unchanged. The figure's floor shadow and both feet share a world-space anchor.
- Reproduce sprite: `node qa/gym-delivery/render-handler.cjs`; then `python scripts/build_offline_manifest.py`.
- Verify `node qa/gym-delivery/rear-layout.cjs <outdir>` for three touch viewport compositions and the actual item inspection. `node --test tests/gym-delivery*.test.cjs tests/offline-version-match.test.cjs` covers the unchanged rules, legacy save, payment and cache.
