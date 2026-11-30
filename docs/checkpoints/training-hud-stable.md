# Adventure training HUD lanes

Private checkpoint based on `cef18e53a23eacf8147b1db13b60540a87d16ef5`. Scope: HUD during Adventure drills. No change to key bindings, hit/power/call rules, timers, star thresholds, saves, fight results, or publication.

The objective previously tried to avoid the projected character, power meter and tools every 300 ms. A separate scheduled toolbar pass tried to avoid the objective. A moved or reflowing goal could make the controls chase each other, particularly in a short phone viewport. The source recording is not tracked.

The two groups are now in the same stage coordinate system while an Adventure training run is active. The gauge and Auto/timer/settings/options share the top row without overlapping; the objective, explicitly isolated count/stars and accessible quit button have their own fixed row below. Counter updates and localized wrap cannot shift the tools. Combo chips/time bar and success/miss keep the same reserved rectangle, including a reserved extra helper line for the parallel Power copy. Training reward notices may wait for a distinct below-objective lane; they never displace the objective, controls or count. On leaving the drill the toolbar returns to the existing root/layout, including for ordinary fights and training.

## Checks

- Focused Node checks: 5/5, covering Adventure Old Town, called drills, story flow, fight HUD setup/results, and hidden fight announcements. Generic fight/start configuration is untouched. Adventure-specific non-training goal placement still uses the older projection-aware routine; no changes in this scoped training patch.
- `qa/stage-hud/training-mobile.cjs` starts the real Night Bag mission from a valid prior-story save and taps its actual start button. It samples the full running HUD before/after, switching EN/HE/RU, 393×852 and reduced viewport height to approximate Safari's address/tab bars, plus 375×667. It compares the stable lanes while count crosses 9 → 10, clock reaches one digit, the call becomes a miss flash, and reward feedback appears. Actual running game: all 9 locale/viewport combinations passed; the goal stayed at stage-relative 57 px, with tools at 8 px, and the timer’s 2→1 digit change did not move either. Leaves the normal toolbar intact when exiting the drill. The review includes the before capture (older goal 58 px/tools 92 px in this fixture), after screenshots, and JSON. This is mobile Chromium emulation, not a physical iPhone or native Safari engine; check on-device during integrated testing.
- Final helper-grid adjustment: `qa/stage-hud/training-lanes.cjs` uses the exact final CSS with Brick’s real longest helper strings as a fixture. Count, tools, objective, calls and helper maintain identical rendered rectangles between call and miss across 320×570, 375×667 and 393×852 in EN/HE/RU. No WebGL. Full app native captures predate this limited third-row adjustment.

Private visual artifacts in `training-hud-review/`.
