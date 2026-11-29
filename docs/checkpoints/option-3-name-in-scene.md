# Option 3 menu: name in the art, no scroll on short phones

Review only. Do not merge or deploy without owner approval. Current live version remains 2.01.

- Keep the approved original lion art and its width-based scale. Place the bold player name/pencil within the image between the legs, with layered shadows. Keep the editor navigable and independent from the decorative image in the accessibility tree.
- Keep all six actions separate. Reclaim the former name row, then size the action rows from the viewport space left below the full illustration. Normal/tall layouts retain 44 px rows; short tested layouts use 30–44 px without cropping the art. Shorter, atypical viewports may still scroll rather than hide controls.
- The Adventure border and the four menu strips share one slant. Settings keeps the gear and a level separator.
- Run `node qa/first-menu/phone.cjs OUTPUT_DIRECTORY` with Playwright and Chromium. Four touch viewport layouts passed geometry assertions with no scroll: 393×852, 393×650, 375×667 and 320×568. Career interface, profile persistence and offline version tests passed. Physical iPhone Safari has not been tested.

Next: review the 393×650 runtime screenshot; wait for explicit publishing approval. No save model, artwork, or live deployment changes.
