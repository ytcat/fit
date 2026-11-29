# Bruno’s stockroom: 24 cartons, 12 pairs

**Base:** released game 2.00, `ed957cd0`. **Implementation:** `916554b`, then `40f15b4` on `wip/v201-delivery-art`. Private test candidate; not published or visually approved. No user screenshots or private player data are included. The old warm-floor milestone was in repo history; there was no verified exact privately approved mockup to treat as a pixel reference.

## What is different

- The 4/3/5/4/5/3 rows read as clustered shipments, with unequal footprints, packing type, orientations, cardboard tones, labeling, wear, real wall depth and a bent flap corner. Geometry centers and hit cells stay separate; the latter never overlap.
- Only 12 pairs are in a shift, two designs chosen independently from each of the six categories. All 24 permanent Shop IDs remain valid and purchasable. Box appearance does not reveal the hidden item.
- Opening shows the actual standalone fitted gear in its carton AND a large live 3D inspection above the hand. A second pick shows the two items side by side. Matches transfer to real plank heights on a braced, freestanding three-tier rack.
- Actual locker glove sculpt/finish, shorts/fitted piping/finish, boot construction and finish, and the Shop belt/headguard/hand-wrap builders are reused. Dense meshes have a private lower-detail display copy; training, fight and Shop rigs are never reparented or recolored. Character, material and posture work for Bruno elsewhere is not touched.
- The Adventure street-player's LionCoach, street clothes and authored civil pose system were rendered into a transparent 24-frame checking/reaching loop, 121,078 bytes. It is a baked performance, not a second live skinned rig; ready frame draws no continuous game-scene loop. Respect reduced motion. Rebuild via `qa/gym-delivery/render-handler.cjs`. The main scene and product inspector share one 3D context.
- No change to earned inventory, equipped ID, profile schema, wage (15) or post-delivery mission. Asset query inputs and generated offline manifest updated without claiming a new release number.

## Verification

`node qa/gym-delivery/phone.cjs <screenshot-directory>` (Playwright, local Chromium, touch). Real main-menu Adventure button → actual current-quest button → Bruno's start button, using a saved story after the Brick encounter, not a synthetic direct-open scene. Checked 393×852 and 375×667: all 24 targets fit, ≥42 px and hit the correct node, the six categories render from fitted Shop constructors; a mismatch and all 12 matches, exactly one +15 wage, Continue to night_shadow. Both normal animation poses and reduced-motion presentation checked. Phone evidence: [start](../../qa/gym-delivery/evidence/delivery-start-393.webp), [compact](../../qa/gym-delivery/evidence/delivery-start-375.webp), [actual glove](../../qa/gym-delivery/evidence/delivery-shop-glove-393.webp), [stocked rack](../../qa/gym-delivery/evidence/delivery-finish-393.webp), [two player poses](../../qa/gym-delivery/evidence/lion-two-poses.webp).

- `tests/gym-delivery-core.test.cjs`, `tests/gym-delivery-pay.test.cjs`, `tests/gym-delivery-legacy-save.test.cjs`, `tests/delivery-shop.test.cjs`, `tests/delivery-accessory-fit.test.cjs`, `tests/accessories.test.cjs`, `tests/story-flow.test.cjs`, `tests/offline-version-match.test.cjs`: pass.
- The 2.00 save fixture was exported by the unchanged ed957cd0 code, not synthesized against current rules. It owns/equips the oxblood delivery gloves, absent from the new test shift. Candidate direct load AND import keep the equipped item, prior completed 24-pair job, its wage and the next mission. Attempting to claim that first wage again fails. Fixture builder and test are in Git.
- Touched scene geometry only: targeted shelf/inspection/civil-animation proof, not an end-to-end claim about the separate bus or Brick freezes. No claim of physical Safari/Metal performance; preview and performance counters are from Chromium software WebGL.
