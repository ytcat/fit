# Bus opening interruption recovery
- Report: physical iPhone could not get past the bus film on DEV 2.22.14. Physical crash trigger still unverified.
- Baseline: live commit 1999c00bdf25a9ed401a81e74f73e04b70eaaa3e set its intro marker before completion; Continue could avoid the unfinished film following a refresh.
- Candidate: derive pending opening from actual saved story state; use a pending launch guard while the actor loads and do not promote a merely started film to a permanent marker.
- Test: qa/free-walk-city/arrival-main-menu.cjs --interrupt-opening; reload during the active bus film, Continue with the exact same profile, require actual playback and the later playable city with the Bruno goal. Retain normal, transient, and prior completed-film reload paths.
- No graphics change. Version bump is a DEV candidate, not a statement of publication; require exact CI and a public smoke.
