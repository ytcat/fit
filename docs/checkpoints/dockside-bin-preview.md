# Dockside bin preview

A single street furnishing trial beside the Dockside Hangar door on the quay, not a citywide pass. Reuses the installed Blender Bin and the existing generated fallback. No new art downloads, save changes, or release bump.

Run `node qa/free-walk-city/dockside-bin.cjs <evidence-dir> day` and repeat with `evening-fallback`. The intended gates are physical bin geometry, three unobstructed lanes through the doorway, a clear quay pass, and a walkable return marker on a touch viewport. Not published.

Focused checks on 393×852 Chromium touch: daylight/authored and evening/forced missing street-prop GLB both passed. Bin ray hits were 0.948 m and 0.890 m respectively, with occupied footprints and 57/57 doorway samples, 13/13 quay-lane samples and the arrival marker walkable in both runs. The day capture was visually checked: the slatted bin sits on the existing paving without a bright square underneath. Offline version/manifest test passed. No physical iPhone test or full release regression was run for this isolated preview.

Tracked under the [city roadmap, issue #49](https://github.com/ytcat/fit/issues/49). Integration is optional and awaits the owner's playtest feedback and release approval. If combined with the staged Fair branch, retain both StorySets changes, assign one fresh StorySets cache key, and regenerate the manifest.
