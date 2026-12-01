# Street follow camera near walls and props

Base: 2.16.4, `e922acf`. This is a street camera change, not a Maze
camera change. It does not modify town geometry, walk collision or movement
input, nor does it change the explicit zoom range.

A safe start and end orientation don't ensure a safe orbit between them.
While walking, preflight the actual yaw sweep and reachable travel before
a wall pulls the camera all the way into the character. Prefer a readable
oblique pitch; a wall or canopy can also make a *lower* pitch safer than
vertical, so only use a rail with a verified open sightline. Never predict
the camera from inside a wall the character cannot enter. The hard safety
limit still wins when a clear rail cannot be found.

## Verification

Playwright/Chromium, 393×852 touch viewport, Home → Adventure → Continue.
Each seeded real-town route uses genuine CDP touch on the left joystick and
the real 60 Hz solver/rig for 64 ticks; the right stick is untouched. The QA
hooks disable continuous 3D draws for deterministic ticks and can render
matched individual frames afterward. This is not physical Safari testing
and does not sample every route.

| Obstacle approaches | Base minimum boom (m) | Candidate minimum boom (m) | Largest one-tick contraction (m), base → candidate |
| --- | --- | --- | --- |
| Market wall, 3 directions | 1.78–3.82 | 10.31–11.50 | 3.23 → 0.28 |
| Fair gate posts, 3 approaches | 4.24–4.33 | 11.50 | 5.39 → 0 |
| Fair booth corner, stationary contact control | 11.50 | 11.50 | 0 → 0 |
| Bruno entrance/side wall, 3 directions | 0.08–2.56 | 11.50 | 11.42 → 0 |

The worst Bruno direction went from 12 frames with the lion's chest outside
the viewport to zero. Across all ten routes, zero candidate eye-in-solid,
hard sightline violation, or simultaneous head/chest occlusion samples;
native travel distances matched within 2 mm. Some acute routes still tilt the
camera overhead briefly (the extreme Bruno angle) to retain safety, and two
Market routes retain a modest contraction. There is no promise of universal
no-obstruction. The booth control is contact without travel, not a new aisle
traversal claim.

```sh
node --test tests/{free-walk-camera,free-walk,free-walk-nav}.test.cjs
node qa/free-walk-city/street-camera-readability.cjs baseline /tmp/street-camera-base
GOTR_CAMERA_REFERENCE=/tmp/street-camera-base/report.json \
  node qa/free-walk-city/street-camera-readability.cjs candidate /tmp/street-camera-next
```

Set `GOTR_CHROMIUM_EXECUTABLE` for a local Chrome binary if needed.
`GOTR_CAMERA_DRAW=1` emits matched real renderer frames; supply the baseline
report on the candidate run to match its moment of maximum contraction.
