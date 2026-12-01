# City ground and tree audit

Owner, December 1: begin the next visual release with the city's trees, grass, sidewalks and interlocking paving, and treat connections between themed areas as actual accessible paths. Track the whole city; do not call the audit complete from one district.

First slice, separated from DEV 2.17.0: authored perpendicular thresholds between the paved loop and each of the four main paths in all three Park Strip plots. The pond park preserves two branches around its obstacle; trunks no longer intrude in the path envelope. Calm the blotchy grass tint. On-foot tree fallback art now has branch-led deciduous crowns, open boughs for conifers, and visibly split palm fronds; the overhead 3D map keeps its geometry and palette. No new assets or mandatory dependencies. Not a release commit.

Initial native low-graphics 393×852 QA checked all 12 ground-level thresholds (324 points), identical path/sidewalk elevation at each threshold and readable lawn separation. Rerun against latest foliage and capture actual street-level frames. Next audit is park to external crossing and adjacent Market Row, Old Town, seafront and other districts; also compare low/high rendering and preserve navigation where transitions stay unchanged. Test with: node qa/free-walk-city/park-sidewalk-transitions.cjs (Playwright).

Second slice: round out the pond approach so neither of its stone lanes goes under the basin, and add geometry for crisp staggered block joints at each park entrance instead of relying on the city atlas close up. Expanded the same real-city test to inspect every full internal path center line as well as the thresholds. Native low graphics park boot/LOD passed. Next: capture threshold close-ups on both tiers and independently verify external street connections.
