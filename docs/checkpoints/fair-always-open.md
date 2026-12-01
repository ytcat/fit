# Fairground temporary all-hours operation
User changed the Fairground from night-only to all in-game hours. Existing attendance and access work across morning, day, evening and night. No changes to balance, points, prize rules, completion, same-street return, occupied leases, or story scenes/routes. The Market has separate hours and is untouched.

Existing paid games: hedge maze, Duck Targets, Three Basket Toss, Midnight Bell boxing, High Striker. Ferris wheel, carousel, drop tower, bumper pavilion, Ring Toss, haunted mansion and big tops have no paid interactive game; the visual venues remain but this schedule does not implement new games.
Ferris wheel gondolas and carousel pods already animate whenever the map updates. The bumper cars’ existing nearby simulation now operates at all hours; it remains spectator scenery, not player driving. Drop tower, haunted mansion, Ring Toss and the big tops are ornamental.

Private staging based on released 2.18.0 `113bd4ab`; no publish or new version in this patch. Update the three map-loader URLs, the arcade entry and attendants entry script cache keys, and regenerate the offline manifest at integration.

Verify:
- `node qa/free-walk-city/fair-hours-native.cjs` uses actual production town and all five real ticket UIs with browser-backed disposable CareerStore and 393×852 touchscreen without dependency on slow Home warmup.
- `node --test tests/fair-bumper-pavilion.test.cjs` covers bounded motion and distance culling, visualization during each grade, and unchanged original aerial model.
- `node qa/free-walk-city/fair-arcade-hours.cjs` covers active daytime interaction, staffing failure, story route, and availability.
- `node qa/free-walk-city/fair-booth-presence.cjs`, `fair-arcade-ground.cjs` and `fair-attendants.cjs` check native town positions, walkable approaches and mounted service across all four grades.
- `GOTR_FAIR_HOUR=morning node qa/free-walk-city/fair-open-air-touch.cjs` exercises browser touch entry for four booth games; repeat for day, evening, night.
- `node qa/free-walk-city/fair-staffed-entry.cjs` exercises actual maze tickets in daytime and night; normal market checks remain unchanged.
