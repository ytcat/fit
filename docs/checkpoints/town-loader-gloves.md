# Town loader: hanging gloves

Owner (2026-12-01): redesign the "Building the town… 30%" screen with two hanging boxing gloves rotating a full 360°, sideways around the cord, not tumbling.

Scope: only Adventure Free Walk's loader, not app boot, fight transitions, or the Training screen. The existing actual town build progress drives an accessible native progress bar and number (EN/HE/RU). The gloves are small inline vector planes animated by a CSS Y-axis transform under a fixed vertical cord, without extra asset requests, canvas, WebGL, or timers. Reduced motion leaves the gloves stationary; errors and recovered contexts have no animated art. Local Chrome 393×852 touch test takes the Home → Adventure → Continue route and lets the real town complete. Physical Safari/iPhone not tested. Not published.

Checks: `node --check adventure/free-walk/free-walk.js`; `node --test tests/free-walk.test.cjs tests/story-walk.test.cjs`; `node qa/free-walk-city/town-loader.cjs /tmp/town-loader-proof`, and the same with `--reduced`.
