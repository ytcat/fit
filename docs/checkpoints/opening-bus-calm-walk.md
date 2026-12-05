# Opening coach: calm walk after standing

- The authored coach had a ~10.6 m/s corridor spike at DEV 2.22.18. Walking coordinates and rendering used compressed shot time, and the pose advanced too fast as a consequence.
- Keep the existing seat, coat, bag, deck waypoints and door/curb choreography. Allocate playback time by the actual length of the seat-to-door path. Use the existing walking pose with the true deck-relative speed and gait distance. Only the opening interior stretch changes; the title, seated view, actual exit and city handoff follow the normal timeline. No larger asset or renderer requirement.
- Candidate advance: 7.24 m over 6.23 sampled seconds on the authored bus; 2.09 m over 2.01 on the fallback. Both peak at 1.22 m/s. Existing geometry, stationary coach and sliding-foot checks passed.
- Browser evidence: native 393×852 Hebrew recording follows the real authored coach from the seat through the door onto the curb. Normal Home → Adventure → New completed the entire cinematic into the first playable street with Bruno selected.
- Recheck `node tests/opening-bus-pace.test.cjs`, `node tests/dream-scenes.test.cjs`, `node tests/opening-bus.test.cjs`, `node qa/opening-bus/walk-review.cjs`, and the full clean Adventure route from Home through the actual public game. Physical iPhone Safari remains unverified.
