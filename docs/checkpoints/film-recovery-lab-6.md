# 2.22.36-lab-6: recover story films without losing progress

Status: local verification candidate only. Not a game release, public update, or private Site update. The owner-only 2.22.36-preview-5 remains intact, including the owner’s latest approved-to-preview cut corners, smaller circles, aligned Jab/High, and bottom Burst. Production/GitHub Pages remains 2.22.35. No sculpt revisions counted.

Exact inputs:
- Public main and 2.22.35 checked live at 55642bf7d9aa331ba9a88a939b482c01bafa28e9.
- Reconstructed exact private preview-5 runtime tree 6e5cce7d6a954d4a6d707994e6f778bc27980a41; local replay commit f16dacb.
- Runtime candidate commit e5bd477d5466cde2cb6a61ac56f66d33580e0b33, tree 16d6d92b7da6981c3cbf6c36659239121cb34408, cache v22236-20261210FILMREC6. 299 declared assets; path/version verification passed.
- Owner feedback sources: story-transition issue GOTR-0161, plus the separate current control design review GOTR-0171.

## Player-facing ledger

| Distinct change | Evidence, and what remains |
|---|---|
| Major: manual lateral ring travel, high/low defense and individual punches, including new Jab/Cross training | Latest equivalent runtime in this branch reached a real Quick Fight through the native menu, normal clock, real opponent, both movement and guard directions, all 4 native taps recorded as exactly 4 thrown, a natural result. Player input not simulated by directly setting match state. Software renderer suppressed in this particular gameplay harness. |
| Visual 1: coordinated tactile cross/diamond with source-reference colors, no arrows on punches | Carried forward from exact private preview-5; 18 actual layout cases retested in EN/HE/RU on lab-6, from 320px portrait to 844px landscape. No art from the standalone sculpt in this package. |
| Visual 2: ring livery, corner guides and stitched apron accents | Carried forward unchanged from exact preview-5/lab-3; matched real WebGL before/after, disposes on teardown, +1 draw and 48 triangles. |
| Usability: accessible native Burst in the gap between Low/Uppercut, with charge state | Carried forward from exact preview-5 and accepted a real ready-state touch request on lab-6; no Burst mechanics changed in this slice. |
| Bug: held direction resumes on releasing the other one; one native touch tap is not interpreted twice | Carried forward unchanged from exact preview-5/lab-3. Native taps result is consistent with the earlier exact playback, focused Enter tested separately on lab-3. |
| Bug: a permanently lost rendering context in a non-opening Dream film had no visible in-game reload action | Otto: original Chromium/native loss reproduced. Candidate adds a real Reload game action which is unavailable while a purchase is unsettled. Its native tap reloads, verifying one bag ledger entry, same balance/profile, same uncompleted bag drill and continued walk to Bruno. A temporary graphics interruption restores the current scene and removes the reload action. The existing opening-only Skip and reload behavior is separate. |
| Bug: an actual hung startup script in the opening left the film at loading with no recovery | Old runtime still stalled at 11 seconds. Candidate exposes Retry after a 10 s essential-kit deadline. The before/after browser fault holds the first HTTP request across Retry, and a distinct request recovers the opening without ticking progress; the namespace-missing case also recovers. No retry loop, timed-out listeners cleared. Existing packed map version is still usable in the offline worker. |
| Visual 3: recovery only, a dark static glove emblem identifies the game during a missing picture | Exact player-visible screenshot inspected at mobile size. Uses the existing lightweight SVG already included in the offline pack; no added WebGL work. |

## QA and limitations
- Pinned Chromium and 19 scoped test files passed, including Fang win/loss real ringless film transition, and actual touch Quick Fight (mobile emulation).
- Exact final runtime tested opening asset failures in EN/HE portrait and RU 568×320 landscape; all three real Retry taps opened the same intro without save or wallet changes, including while the first response remained stalled. EN and RU matching screenshots inspected; existing mode-specific opening-only Skip and reload also recovered to the same bus stop (3.38 mm from expected spawn). Exact Otto purchase-protection retest passed. Offline retry and pack version passed.
- One previous run of the ringless browser test did not launch because it used the stale default Chromium location; rerun with pinned headless shell passed both outcomes and that infrastructure issue is closed.
- The initial old failed film run intentionally held the map script forever. When implementing retry, a same-URL attempt could still join the held load; a query-specific retry breaks coalescing and preserves exact offline version fallback. A seeded Otto test fixture without a cold kit was rejected for exercising the city before the film; cold opening is the proper reproduction.
- Linux WebKit could not start because this environment lacks GTK/Graphene/WOFF2 libraries. No physical iPhone Safari verification and no claim that unclassified white-screen reports are resolved.
- Do not use this work as approval to change the private review site or publish the fight controls.
