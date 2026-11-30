# Street HUD and Run follow-up (GOTR-0136)

Base: published 2.03, `43c4180`. Isolated branch `wip/street-hud-run`; no Fair geometry, version, cache, or deployment changes.

- The objective is a single compact line with the direction arrow and distance. Long names may ellipsize while their full localized text remains in the DOM. Move Map/zoom above Run and the localized short-form destination shortcut, retaining the full accessible shortcut name and minimum 44 px touch targets.
- A full stick no longer silently enters the same sprint as Run after 0.60s. Explicit Run remains a toggle (~3.40 to ~5.37 world units/sec on free ground); Shift is unchanged. The selected state gains a check and high contrast without shifting adjacent controls. A second thumb can trigger Run while movement pointer capture stays intact; blur resets the toggle.
- Focused unit run: `node --test tests/free-walk*.test.cjs tests/story-walk.test.cjs tests/offline-version-match.test.cjs` (11 files pass).
- Browser regression: `node qa/free-walk-city/hud.cjs` (Playwright/Chromium required; `CHROME` sets executable). Covers EN/HE/RU on 375/393 px, full stick and concurrent second-finger Run twice, and stale/valid destination tickets. `HUD_LOGIC_ONLY=1` is an explicit fallback for software-renderer timeouts, not a GPU visual test.
