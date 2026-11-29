# Option 3 menu: name in the art, no scroll on short phones

This is the historical design and review sequence. The final original-photo revision was approved and released in v2.02 via [PR #54](https://github.com/ytcat/fit/pull/54). Pages was verified 2026-11-29 16:22 UTC. Earlier draft variants below did not ship.

- Keep the approved original lion art and its width-based scale. Place the bold player name/pencil within the image between the legs, with layered shadows. Keep the editor navigable and independent from the decorative image in the accessibility tree.
- Keep all six actions separate. Reclaim the former name row, then size the action rows from the viewport space left below the full illustration. Normal/tall layouts retain 44 px rows; short tested layouts use 30–44 px without cropping the art. Shorter, atypical viewports may still scroll rather than hide controls.
- The Adventure border and the four menu strips share one slant. Settings keeps the gear and a level separator.
- Run `node qa/first-menu/phone.cjs OUTPUT_DIRECTORY` with Playwright and Chromium. Four touch viewport layouts passed geometry assertions with no scroll: 393×852, 393×650, 375×667 and 320×568. Career interface, profile persistence and offline version tests passed. Physical iPhone Safari has not been tested.

Next: review the 393×650 runtime screenshot; wait for explicit publishing approval. No save model, artwork, or live deployment changes.

## Floor lettering revision

The owner asked for a larger name that belongs to the scene, not text floating over the lion. The name is now 21–27 px (about 25 px at 393 px width). It uses the gym light's warm tones, subtle texture and floor-plane perspective. No pill, dimensional outline or added image asset. The separate pencil keeps its 44 px touch target. The editor still displays the full name when a long display label is truncated.

## Selected variation: straight name above Adventure

Owner selected variation 3 and then removed the pencil entirely. The home screen shows the centered name in a 27 px strip above Adventure. Only Settings contains the localized name field and save control, using the existing profile transaction.

The ceiling layer now continues behind the title. A warm-chroma key lifts the original gold/red lettering and gloves off their cool matte, while the original lower scene fades smoothly into the ceiling layer. The approved raster art file, width-based scaling and lower lion placement are unchanged. No deploy approval.

### Original-photo ceiling

The owner rejected the synthetic ceiling beams as disconnected from the room. Use only the original reference's upper gym pixels for the ceiling extension instead. The lighting and pendant cable carry through to the title; no new room artwork replaces the lion or the visible gym below the fade.
