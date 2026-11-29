# City touch steering follows the visible camera
Review branch only; do not deploy without the owner’s approval.

- The movement pad now maps to the actual rendered camera heading on every step. Automatic obstacle-driven yaw changes are suspended during a held gesture, but the collision-safe boom and the independent right-hand look control keep working. The camera may resume automatic yaw selection after neutral/release.
- If a pure side input meets a barrier, allow a reachable shallow tangent only (at most 0.75 rad off the commanded direction), never an unrestricted axis slide that reads as forward/backward. Keep strict forward/back behavior, intentional diagonal edge travel, and desktop movement.
- Regression covers a screen-left cardinal straight into a solid, ordinary travel and curb height, wall/car/trunk interaction, explicit two-finger camera changes, separate pointer release and cancellation. Run `node --test tests/free-walk*.test.cjs tests/offline-version-match.test.cjs`.
- Run `node qa/approved-city/fair-touch.cjs <file.json>` under mobile Chromium for actual CDP pointer input, matching direction while turning, camera rates, and release/restart. Set `GOTR_CHROMIUM_EXECUTABLE` if Chromium is not at its usual path. This is not a physical Safari run.
