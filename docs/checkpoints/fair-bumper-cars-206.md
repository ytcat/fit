# Fair bumper car details (walking view only)

Staged from public DEV 2.06, `dcef4a72e652ff359869d5351ec4946ce19db997`; do not merge or publish directly. [Owner-approved graphics and Fair detail scope](https://github.com/ytcat/fit/issues/49#issuecomment-7271653683). The tent seams/supports, grounded festoons and nine themed booths were already shipped; the bumper-car pavilion still rendered seven colored cuboids.

Replace only the seven street-level car shells with rounded rubber bumpers, painted hoods, seats, steering wheels and retro contact poles. Keep the original randomly placed, oriented and colored cuboid positions in the existing overhead map and the identical ground collider boxes in walking mode. Models are static decorative scenery; no ride, fee, NPC, camera, route or map controls changed. No assets added. Update the map loader/offline version keys in the integrated release, not this isolated patch.

Run the exact baseline and revised 393×852 walk-scene render and collision comparison:
```sh
node qa/free-walk-city/fair-bumper-cars.cjs /tmp/fair-bumpers day
node qa/free-walk-city/fair-bumper-cars.cjs /tmp/fair-bumpers night
```
The optional fourth argument pins a different local baseline SHA. Do not commit images of private material. The comparator checks SHA-256 of all height/walk cells and original overhead solid vertex positions, records an actual WebGL matched camera render, and asserts identical Fair approach metadata. Captures are Chromium, not a physical iPhone.

Verified on stage: a matched 393×852 WebGL walk-height render using the real shipped map renderer shows the rounded vehicles in daylight and under the existing purple night wash. The scene render budgets were 443,538 → 445,862 daytime and 441,292 → 443,616 night triangles. Independent Three.js scene fixtures in both modes confirmed all 84 original collider triangles are byte-identical, adjacent walking geometry and approach metadata are unchanged, and overhead solid positions, normals and colors are byte-identical. Focused Node heightfield, touch, camera and night-light tests passed. The full app comparator is a separate run from the lightweight render; no physical iPhone was used.
