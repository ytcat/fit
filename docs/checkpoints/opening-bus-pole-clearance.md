# DEV 2.22.21: no overlap in the opening coach aisle

Owner confirmed the speed in 2.22.20, but Aryeh appeared to walk through the bus poles. Keep the exact rider path, physical pace, gait, door, curb and city handoff. The two original rails and their uprights now form a connected mount along the inner seat edges, giving the rider room. Apply only to the cloned authored opening coach, never the shared traffic-bus model. Move the opening camera inside the widened aisle and keep the rising rider fully in frame.

`tests/opening-bus.test.cjs` reads the actual GLB, verifies the stock pole layout remains unchanged, samples relocated cylindrical pole bases, verifies handrails, head and step clearance, driver and passenger framing. `qa/opening-bus/walk-review.cjs` records the actual scene in mobile-sized Chromium, and checks the moving rig vertices and camera against each upright at the recorded frames. It has a negative control using the two published 2.22.20 staging scripts.

Release gate: exact hosted head, no pace regression; compare live assets, normal New Adventure all the way into the playable street, and send only verified clip/result. No physical iPhone claim.
