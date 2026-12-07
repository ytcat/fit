# Late Chapter One venue handoffs
Baseline: live DEV 2.22.25, 9427f2195797a71431e7a5810880f933716fa77d.

Arrivals already saved by the city walk can no longer miss the Docks and advanced-gym preludes on Continue or refresh. The handoff retains a venue-specific same-player checkpoint. A cinematic that returns an error does not mark a new late prelude seen and falls back to the existing localized start prompt. Post-bout callbacks are fenced to the still-active bout and profile; the visual handback ordering remains unchanged.

Scope deliberately excludes story/reward changes and party art. The public baseline already includes Docks and boat art. Verify locally using node qa/approved-city/late-venue-resume.cjs (and --advanced) and the matching exact-head GitHub checklist. The focused browser test seeds earlier story stages but uses the real UI on this transition, not a complete chapter playthrough. Do not publish on pending or failed CI.

Integrated QA caught a saved-position collision: continuing a non-story Fair visit with an old Docks arrival used to open the new Docks resume prematurely. The corrected rule records the native arrival position and preserves a different saved city position; an authenticated same-tab cinematic checkpoint still resumes directly. Legacy coordinate-less arrival records do not override a valid city position. Run the additional --roam case to confirm.
