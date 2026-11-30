# Mobile overview stability and compact map controls

Tracking: [#66](https://github.com/ytcat/fit/issues/66). Baseline DEV 2.10 `8f41e66301ebb302bce0faffe140a1e748c0ec78`. The owner saw Safari's page-level repeated-error screen after dragging an overview with Otto and other markers. The screen alone does not establish the trigger or distinguish JavaScript failure, context loss, OS memory eviction, or a different browser issue.

## Renderer mitigation, not a claimed physical Safari reproduction

The live map builds an additional WebGL overview while the street renderer stays resident. A coarse pointer enables bounded map framebuffer allocation even on platforms without Chromium's `deviceMemory` hint; this does not change selected map geometry quality. The budget uses no MSAA, at most 1.25 DPR / 640,000 output pixels, 512² shadows, coalesced touch draws and at most ten shadow refreshes per second. Pin projection is redone for camera or routing changes rather than for animated water/route dots alone. Disposing a route drops its instance attributes; changing map time or closing disposes its shadow target. Loss stops the obsolete draw loop and leaves Back and the preview available; a restored context redraws the same map and selected route.

Real 393×852 Chromium touch/WebGL, DPR 3, with `navigator.deviceMemory` absent, selected the same 42 mesh manifests at high geometry quality. Baseline used 873,834 pixels and 2048² shadows; the fixed run used 445,095 pixels (49.1% fewer), 512² shadows (93.75% fewer shadow texels), and no MSAA. In one native 34-update drag and 15-update pinch, the camera moved and the player marker followed without changing the selected Otto route. It rendered 120 frames with 49 shadow refreshes, switched to the Bruno preview, forced and restored the actual map WebGL context, used Go and reopened for Back without moving the lion or replacing committed Bruno guidance. It released four replaced route mesh instances and retired two map renderers. The final compact-controls build repeated that full pass, at 446,037 pixels (48.96% fewer), 116 rendered frames and 49 shadow refreshes. Baseline whole-map budget was measured from actual WebGL; the initial longer baseline software-render touch run stalled on a DOM read and does not establish comparative frame rate or a Safari crash. No physical Safari retest.

## Visible controls

Street HUD → Map: destination-specific 28 px glyphs on transparent 44 px controls; name/distance appear in the selected route caption, never as persistent destination tags over the city. A repeat pin tap clears the preview; switching selects the other preview. Dragging off a pin pans instead of changing selection. Pin targets have localized ARIA labels/pressed state and keyboard activation. The topographic map, named destinations, native pan and pinch, dotted route, and selected position are retained.

Live map before: Day, Night, Whole City, Story, Back, Next Mission, plus Go after selection. After: accessible +/−, Back, Next Mission (preview only), and one Go after a valid selection. No additional Go on pins. Next Mission and pin activation prepare the route only; only Go commits guidance. The shared touch receipt prevents the same touch’s compatibility click from activating the newly revealed Go when the footer expands. Keyboard and a new genuine touch still activate Go.

The older chapter/quest-card screen is accessed from explicit story return paths in AdventureOldTown, #chapter1-story, or the game-shell fallback if street opening fails. Chapter pin selection does not start walking or launch a mission; its explicit activity controls remain there. Its optional Whole City named preview can open the same live overlay with a stationary walker and still needs Go.

## Repeatable checks

```sh
export NODE_PATH=/path/to/playwright/node_modules
export GOTR_CHROMIUM_EXECUTABLE=/path/to/chrome-headless-shell
GOTR_NO_STREET_WARMUP=1 node qa/free-walk-city/map-touch-stability.cjs /tmp/map-before --before --budget-only
GOTR_NO_STREET_WARMUP=1 node qa/free-walk-city/map-touch-stability.cjs /tmp/map-after
node qa/free-walk-city/map-locales.cjs
GOTR_NAV_LOGIC_ONLY=1 node qa/free-walk-city/map-guidance.cjs
node qa/free-walk-city/map-live-3d.cjs en
node --test tests/{adventure-story,adventure-card-peek,free-walk,free-walk-nav,walk-town-look}.test.cjs
```

The optional street warmup bypass and `GOTR_STREET_LOW=1` (used only for the final compact-controls capture on the CPU test host) do not change the actual high-tier overview. The same scene/renderer are resident while the 3D overview is rendered for real. Locale and route-contract fixtures supplement rather than replace that WebGL pass.
