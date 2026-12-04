# Rourke's Docks introduction
The Docks introduction uses the approved Blender sculpt as an on-demand GLB (2.79 MB, meshopt compressed). The cheek, upper head and mandible deform as one connected skin. Teeth, tongue and eyes remain on their original animated pivots. The stock authored rig is retained if the asset fails to load or the device cannot parse it. The ring opponent and the post-fight coin scene use their existing rig; this change does not replace or alter those animations.

Before publishing, run the Docks motion/fallback browser check with `node qa/rourke-docks-release.cjs` (Playwright Chromium installed), and the Docks, Rourke cast, offline-version and story-flow tests. Browser proof is not a certification of physical iPhone Safari.
