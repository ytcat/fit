# Player oracle

Baseline is DEV 2.20.0. Reconcile this checklist with `adventure/story-flow.js`, `adventure-progress.js`, and the latest approved release notes before testing.

| Player route | Evidence to collect |
| --- | --- |
| Fresh Home and Adventure | Six separate Home actions. Settings contains name, sound and EN/HE/RU. Hebrew keeps the same control positions. Adventure opens inline New Game and Continue. |
| Arrival to Bruno | Bus title in the film, then playable walking at the bus stop with a duffel. Bruno is the current objective. The map shows the live position and a dotted route for the selected destination. Ordinary Go arms walking guidance without moving the fighter. Go Direct is a separate affordance for eligible story missions. |
| Bruno, first Brick fight and delivery | A normal arrival opens Bruno's dialogue. The first Brick bout has a scripted loss. Afterward, the same gym offers the 12-pair delivery. Confirm one wage receipt and visible progress. |
| Night training and the broken bag | Complete night shadowboxing and the old bag. Verify Bruno's apology plays and the next objective takes the fighter to Hazel's market. |
| Hazel, Fang and Otto | Robbery leads to the street fight. After a win, the Hazel reward and Otto quote precede the purchase. Check the 90-coin charge in the normal economy and the zero-cost grant in DEV. Verify that returning to the city shows the carried heavy bag with Bruno as the next objective. |
| New bag and Mack's mitts | Bring the bag to Bruno, watch Mack's dialogue, complete the two-sided drill and then the mitts. The Docks offer comes after mitts. Watch for loaders that repeat, a white frame, Home or Training flashes and a disappearing objective. |
| Docks and advanced training | Reach the Docks, win against Rourke and hear the unidentified voice. Walk back to Bruno for advanced training. A loss must offer a way to retry and leave the win unearned. |
| Fair and return | Walk to Kai's exhibition, test decline or accept, and exit after accepting to advance. The nine exhibit items and fair games are optional. Walk back to Bruno's for night-to-dawn. |
| Rematch and finale | Finish morning mitts and win the Brick rematch. Check the finale, saved win and Chapter Two unlock. A loss cannot open the finale. |
| Recovery and alternate paths | Reload at a transition and resume the same save, position, stage and objective. Revisit a completed receipt and verify it is not granted twice. Check film skip, fight pause and controls, then confirm ordinary walking still works. |

Use `qa/first-menu/phone.cjs` and `tests/story-clean-gym.test.cjs` for existing focused coverage. The game has a QA-only DEV mission path and seeded fixtures. Record those separately from fresh-profile gameplay. Backlog reports are hypotheses until reproduced.

For a stable new discovery, record the commit, runtime, action sequence, evidence, observed versus expected behavior and confidence. Keep raw captures with the test run.
