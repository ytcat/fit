# Soft street joystick turns
Base: DEV 2.18.0 `113bd4ab`. Isolated `wip/soft-walk-turn`; not released.

The camera follows travel. Previously a small rolling thumb angle crossing
about 26 degrees captured that already moved camera as its new orientation,
and the movement velocity immediately snapped onto the combined angle.
Passing through neutral within the same touch also triggered the re-aim.

Street movement now retains the same screen axes for small changes within a
press, including a neutral crossing; lifting starts a new screen-relative
gesture. A roughly full 60-degree-or-more stroke can still deliberately re-aim
using the current view. Travel changes direction through a bounded turn that
depends on thumb deflection. Its speed curve, full-speed Walk/Run thresholds,
keyboard handling, manual two-thumb look and Maze are unchanged.

Validation: `node --test tests/{free-walk-touch,free-walk-iphone-portrait,walk-stick-precision,free-walk-camera}.test.cjs`.
For the same in-app touch sequence before/after in mobile-size Chromium,
run `node qa/free-walk-city/stick-precision.cjs turn-baseline /tmp/base.json`
and `node qa/free-walk-city/stick-precision.cjs turn-candidate /tmp/candidate.json`.
It uses a disposable save, Home → Adventure → Continue, a clear real city
street, genuine CDP pointer input and controlled production ticks; this
does not replace physical iPhone testing.
