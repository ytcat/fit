# Story fight HUD lanes

Private work on exact released baseline `4710b59f1e272d22223e013d9750a2cfd06126b7` (2.16.0). No merge, release, progression or input change.

The reported iPhone overlap was between two independent overlays beneath the round timer. The live Guard tutorial used an absolute Y offset while the Adventure objective repositioner did not consider its bounds. The original screenshot is not checked in.

Story bouts now use real grid rows beneath the existing health and round clock. The original clock stays in its normal row. The localized objective and its quit button get their own line, and the existing replay/Guard/countdown text shares a separate reserved lane left of Options, Auto and the controls selector. The transient lane is hidden while paused or in Options without making the objective or clock move. The unrelated training, boss and non-story layouts retain their existing positions. The existing control, clock, result, save and payout logic is unchanged.

## Verification
- Focused Node checks: 5/5 (Guard, Old Town, fight UI, fight-pad and hidden announcements).
- `qa/stage-hud/brick-fight-lanes.cjs`: 9/9 exact CSS cases (EN/HE/RU × 393×852, 375×667, 320×568). Checks separate rectangles and stable track positions for the Guide and countdown, including transient guide visibility in Pause and Options.
- `qa/stage-hud/brick-fight-mobile.cjs` is the actual game harness. Run with `GOTR_CHROMIUM_EXECUTABLE=/path/to/chromium node qa/stage-hud/brick-fight-mobile.cjs /out after`. Uses a disposable save immediately before the fight and taps the actual First Brick objective. The optional intro camera is skipped and the real fight presentation clock is moved only by QA to capture known states. This is phone emulation, not physical iPhone Safari.
- Private evidence and exact results live in `brick-fight-hud-review/`.
- **Actual game result:** 9/9 language/size combinations stayed disjoint, with unchanged objective/clock/tool rectangles when the Guard text was replaced by countdown. Real touch reached Guard. Pause and Options both hid only the guide, retained the objective rectangle and live clock, and resumed successfully. Tapping the objective's × closed its UI and remounted the fight presentation and tools at their ordinary roots. No page errors.
- Review images: EN and HE at 393×852; RU tutorial and countdown at 375×667. The original owner screenshot is the baseline evidence; an exact baseline app screenshot was not captured by this candidate-only pass.
