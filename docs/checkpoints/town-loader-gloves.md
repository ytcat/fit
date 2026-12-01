# Town loader: hanging gloves

Owner (2026-12-01): redesign the "Building the town… 30%" screen with two hanging boxing gloves rotating a full 360°, sideways around the cord, not tumbling.

Scope: only Adventure Free Walk's loader, not app boot, fight transitions, or the Training screen. The existing actual town build progress drives an accessible native progress bar and number (EN/HE/RU). The gloves are small inline vector planes animated by a CSS Y-axis transform under a fixed vertical cord, without extra asset requests, canvas, WebGL, or timers. Reduced motion leaves the gloves stationary; errors and recovered contexts have no animated art. Local Chrome 393×852 touch test takes the Home → Adventure → Continue route and lets the real town complete. Physical Safari/iPhone not tested. Not published.

Checks: `node --check adventure/free-walk/free-walk.js`; `node --test tests/free-walk.test.cjs tests/story-walk.test.cjs`; `node qa/free-walk-city/town-loader.cjs /tmp/town-loader-proof`, and the same with `--reduced`.

Native proof (2026-12-01): Home → Adventure → Continue hands off to the game’s real 393×852 touch loader. Paused on the real prepare callback at 30%, changed EN/HE/RU without resetting the meter, measured Y-axis-only transforms at four points in the 3.4 s cycle, captured front/side/back frames, released the build gate, reached the actual street, and checked context-lost/restored notices. All 11 focused Node tests passed. Local visual proof: `/tmp/town-loader-proof`; logs: `/tmp/town-loader-native-4.log`. Reduced-motion QA runs in a separate fresh context (`--reduced`) so the CSS animation is not being controlled by the phase-inspection script.
