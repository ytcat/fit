# Independent game QA skill and Chapter One audit

2026-12-02. PR #87 begins at `71f1472509981faa4773bce66078b99e481df9e6` on the 2.20.0 baseline. Its original four Node shards and two Chromium lanes passed. The original standalone probe could not start WebKit in this Cloud instance. Official browser downloads and direct public Pages access returned HTTP 403.

The revised probe supports the normal onboarding interaction, records browser/source/runtime identity and touch evidence, and can compare natural or skipped opening handoffs. The GitHub Actions runner checks WebKit and Chromium on the PR head, compares the live version to the PR base, and verifies a release on the real Pages URL after merge.

Next. Verify the new Actions jobs, run the independent Chapter One route using a fresh browser profile, fix reproduced issues, and rerun the exact integrated candidate. Local evidence lives in `/workspace/library-files/gotr-chapter-one-qa/`. Publication is pending.

## First game fixes

- GOTR-0166. A 393×852 Chromium session saw Home leave the arena running and failed to resolve two Settings taps within normal harness timeouts. Suspending the hidden scene while the static Home dialog is open restored touch navigation in EN, HE, and RU. Added an assertion to the existing Home browser regression.
- GOTR-0167. A browser fixture reproduced the Fair departure's uninitialized fallback after a simulated renderer failure. The corrected callback also covers the morning film. The fixture now verifies both failures and the transition to morning mitts.
- Pinned 2.19 rollback bridge, Chapter One story order, DEV tools, overnight holds and offline version checks passed. The hosted public-version job matched the baseline `c5391679a7f2e2fd9683bd28af0e222a1bab5e31`. DEV 2.20.1 remains a candidate until exact-head and live checks pass.

## Browser validation tiers

The compact Chromium probe passed the fresh opening skip and a native joystick drag. Headless Linux WebKit passed Home and Adventure but did not reach film playback in its initial probe. GitHub then cancelled the macOS job before execution because its runner configuration was unsupported. This leaves WebKit startup as a required check and adds a separately reported Linux display-backend 3D diagnostic. Physical iPhone validation remains open.

- GOTR-0168. The story-card audit caught obsolete stand-in notices for the old bag, Docks and Brick’s rematch. The fresh touch route finished the bag-break film naturally. Removed all three notices in every locale and asserted the story data alongside the existing film and venue checks.
- GOTR-0169. A native touch in the delivery scene created a sound even with the app audio engine muted. The delivery now reads the same mute state as Settings. The phone layout regression verifies muted and unmuted taps.

## Integrated gate correction

The first integrated four-fix candidate kept Home open in the seeded old-bag browser fixture. The production Home guard correctly stopped the covered training renderer, so the fixture timed out waiting for the bag-break film. The fixture now closes Home as ordinary Adventure entry does. The other scene checks, including all three Fair films, passed. Rerun the full gate on the updated head.
