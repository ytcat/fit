# Boxing controls and arena — 2.22.36-lab-3, 2026-12-10

Private local candidate, not an updated Site, public release, or GitHub push. Main and Pages remain 2.22.35 (main 55642bf). The previously delivered owner-only review remains 2.22.36-preview-2. The new Aryeh sculpture is not included. Pending: owner review/approval before release, full release gate, and physical iPhone/Safari.

## Distinct player-visible entries relative to live 2.22.35

| Area | Behavior | Checked |
| --- | --- | --- |
| Major: fight input | Lateral ring movement, controlled rival pursuit, high/low defense | Native touch from the menu, both directions and guards; 1,920 bounded swept paths, both fighters keep the 1.30 m protected gap |
| Graphics: controller | Four distinct, spaced colored punch buttons with no arrow glyphs | Existing owner-only preview review, retained in lab-3 |
| Graphics: arena | Canvas perimeter, opposing corner marks, and stitched apron accents | Actual matching WebGL frames with art off/on: +1 draw/+48 triangles, 3,489 visibly changed pixels; twice disposed geometry/material |
| Usability: boxing practice | Separate Jab/Cross in mitt practice, four selectable punches in fight | Native test exercises each action with no accidental second order |
| Bug: held movement | Releasing one direction no longer stops the direction still held | Baseline accepted both directions but dropped the remaining direction to 0; fixed in both release orders and mixed touch/keyboard |
| Bug: touch activation | A real pointer action cannot send another order via a generated zero-detail click | Real CDP trace reproduced follow-up click with pointerType touch, detail 0 and firesTouchEvents true; fixed trace kept only one command and preserved keyboard Enter |
| Bug: city graphics recovery | The same arrival handoff can recover once at lower graphics without restarting the saved route | Actual browser New Game → film Skip → one lost/restored WebGL context → same profile/coins, one covered route, bus arrival and native walk |

## Evidence

- Runtime snapshot a3751f77ffc2cf61a6e7f5ae05e75d5c1fe2e590, tree b2acb3d28f2c8f0328f8bc90eb0afae09f162059. Later changes are QA/docs only.
- Browser checks use Playwright 1.56.1 Chromium headless shell 1194, 393 × 852 phone-size touch viewport. Physical iPhone Safari not tested.
- Normal Home → Fight → Quick, normal first-bell transition after real cinematic Skip tap. Kept the clock, opponent and input intact; disabled raster drawing only for this logic run on the CPU host. Real 20-second timed decision, four accepted punch inputs and four thrown punches, both guard inputs; opened Details and closed it. Actual artwork was rendered separately on the same runtime.
- Browser tests: `qa/approved-city/fight-direction-release.cjs`, `qa/approved-city/ring-livery-visual.cjs`, `qa/approved-city/fight-controls-natural.cjs` (`GOTR_REAL_TAP_SKIP=1 GOTR_QA_LOGIC_ONLY=1` for the CPU logic check), `qa/free-walk-city/arrival-main-menu.cjs --city-warm-graphics-recovery`. Use `GOTR_CHROMIUM_EXECUTABLE` with the actual Playwright binary. Use `GOTR_QA_FIXTURE=1` for the isolated long bout in the direction regression, or omit it for the normal menu.
- Current cache version v22236-20261210RINGINPUT3, 299 verified paths; no renderer or art pipeline dependency added.
- Do not interpret one reproduced city recovery as a general fix for Safari white screens. The raster playback performance and user sign-off remain open.

Native touch/layout proof on this runtime: `qa/approved-city/fight-ring-control-native.cjs` with `GOTR_QA_LAYOUT_ONLY=1` passed all five viewport sizes × EN/HE/RU (minimum 64 × 58 button and 10 px spacing), plus genuine separate Jab/Cross taps on the active mitt pad. The natural Quick run above separately covered movement and defense.
