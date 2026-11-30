# Route 12: Chapter 1 opening bus
**Staged only.** Base: 2.05 staging `b1d4edd451fb1be7cdeb7aafe813fe75565c63c4`. No game release, no version change. This is the `dream_opening` film; no Free Walk traffic or later scenes are dressed by it.

## What changed
- At the nose, a dog driver in a transit uniform reaches the steering wheel from the authored seat. Four different seated animal passengers (rabbit, bear, fox and otter) use recognizable existing town geometry and small head movements. The cast reuses a shared material, occupies existing seat cushions, and costs 1,960 triangles in the whole cabin. Older remote-camera seats and graphics tiers are preserved; passengers above the LOD distance do not render.
- A framed Midnight Fair poster with an original Ferris-wheel graphic and typeset EN/HE/RU copy replaces the handwritten-looking lettering on both sides. It mounts over the legacy raised lettering on solid body panels, not on the doors or glass; the route number remains. The procedural backup implements the same poster and cast.
- A short anticipatory duck lowers the lion below the header and leaves his mane, root scale and normal street proportions untouched. A separate film-only copy of the curb-side grab rail stops at its last supporting pole so it does not rattle through the mane earlier. The original GLB, far-side rail, door motion, suspension timing, wider story and ride traffic remain unchanged.

## Measurements and how to reproduce
```sh
node --test tests/opening-bus.test.cjs tests/city-assets.test.cjs tests/dream-scenes.test.cjs tests/story-walk-gait.test.cjs tests/arena-crowd.test.cjs tests/offline-version-match.test.cjs
GOTR_CHROMIUM_EXECUTABLE=/path/to/chromium node qa/opening-bus/phone-review.cjs /tmp/opening-bus-proof authored en
GOTR_CHROMIUM_EXECUTABLE=/path/to/chromium node qa/opening-bus/phone-review.cjs /tmp/opening-bus-proof fallback he
```
- Direct production-geometry check includes the two old raised inscriptions obscured by the physical plaque borders; all five actual cushion contacts; paw fit on the two sides of the steering circle; far culling; and that the shared GLB does not get dressed by default. The actual maneuver stays between both jambs. The real 2.500 m metal edge overlapped the stock top of the mane (2.574 m); 138 sampled frames at 60 Hz kept the revised peak at 2.425 m, leaving 7.5 cm. The earlier original overhead rail intersected 25 sampled poses; the new end gives 39 cm of sampled separation. The generated bus leaves 3.3 cm below its 2.31 m header. The foot slide and downward step spike remain within the old motion tolerance.
- The native 393×852 camera projection and ray probes also verified a clear driver face behind the actual glazing across the 4.55–5.35 s arrival beat, with multiple passengers through the passenger windows. Raw result: [measured geometry](../../qa/opening-bus/evidence/verified-geometry.json). The Node sweep uses the real LionCoach fur rig, the exact film timeline, and the parsed production coach rather than model proxies. Native browser images are pending until shared WebGL resources are available. No physical iPhone or publication validation is claimed here.
