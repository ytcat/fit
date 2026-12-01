# GOTR-0157 — Keep Adventure active on a map or film handoff

Fresh navigation, stale/consumed state, explicit Main Menu and other player profiles still show the real Home. Store one short-lived same-tab checkpoint only when entering the City map or a story film hands off. On a browser reload/discard restore low-detail walking at the same saved position (arrival only: bus stop after the recorded opening); do not autoplay a film, rebuild the overview, create a player, write a reward, or complete the next objective. If walking fails after the recovery, stay in the localized Adventure recovery prompt and offer explicit Retry/Main Menu. A restored street graphics context unpauses its existing scene without changing position.

Validation: focused checkpoint policy tests plus two hosted cases exercising the real New Game film-to-street and Walk → Map UI with an injected document reload. Real iPhone process eviction is not simulated by the hosted Chromium tests; do not claim the underlying Safari process restart itself was reproduced.

## Map waypoint completion (GOTR-0158)

Personal Go destinations now use a blue ground band sampled against the actual floor and tall enough to stay above the decorative Fair paving. The waypoint, ground marker, direction arrow and distance retire once the player reaches the location. Walking away does not restart it. Choosing a new route still works. This does not advance the Adventure, consume a ticket or change the original overhead map.
