# Fair placement and wheel collision

Baseline: live 2.03, PR #56, `43c4180`. Follow-up to owner screenshots after publication. Preserve the nine decorative kiosks, no change to game rules.

- The two rest bays now have flush stone pullouts aligned to the pedestrian lane. The kiosks share their lane-relative transform between art, signs and collision. The eastern spur runs south of the wheel platform.
- The kiosk counter finish sat on the exact same plane as the lower worktop. Their top faces now have a single visible surface. The carousel's one-sided segments get a thin inward canvas lining while the rest of the scene retains its regular render faces and collision.
- The wheel's separate collision slab and four support feet match fixed concrete geometry in the authored GLB, including during a late mount. The camera now references the collision slab bounds for a wider, eased lift and looks ahead along the camera ray near those bounds. It leaves normal ray collision checks active. The fallback draws the new concrete slab as well.
- Focused checks: `node --check adventure/gloryland-map.js`, `node tests/midnight-pier.test.cjs`, plus actual-scene browser checks `node qa/free-walk-city/fair-rebuild.cjs [evidence-dir] day` and `node qa/approved-city/fair-camera-clearance.cjs`. Do not publish before geometry, visual and exact candidate validation.

Chromium at 393×852 confirmed all nine booth service approaches, 63/63 walk samples along the wheel detour, 25/25 interior samples blocked with all four exterior control points open, and 20/20 low-camera rays hitting the carousel lining. Five updated camera routes sampled 780 frames with no obstructed eye or unchecked ray; the maximum observed one-frame contraction was 0.44 m and the boom stayed beyond 9.89 m. Rendered views checked the seated bay, booth counters and below-canopy view. This is not a physical iPhone test.
