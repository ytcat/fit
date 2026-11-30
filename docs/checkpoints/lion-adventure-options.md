# Lion Home Adventure and modern Options

Base 91deb0b (atomic wallet / scoped maze work already present). The lion artwork node stays mounted; Adventure replaces mode rows with only Continue and New Game and a back arrow on the artwork. No player-name entry/card there. Existing Settings retains name editing and offers a save selector only if multiple saves exist; same-name slots are numbered in that selector only.

Continue explicitly restores the current profile's valid last city location before a due story walk's default spawn. Ordinary post-film transitions are unchanged. New Game atomically forks a fresh scoped save ID with the same player name/species through CareerStore.withWrite; previous and unrelated profiles remain untouched and selectable. Existing opening map/arrival path handles the fresh profile. No stale #chapter1-story continuation on New Game, and storage failure leaves previous save active.

The stage's top-right button, the old practice-options trigger and the city walk top-right open the same two-action Options panel. Resume restores pre-menu playback; walk Resume leaves scene playback intact. Main Menu exits via normal cleanup, preserves city position and navigates to actual lion Home. The old practice dialog with Lion/Rabbit remains unlaunchable; standard explicit profile creation/fighter selection is separate. A pending paid maze operation still controls whether the walk can close.

QA: Node career interfaces and transaction + valid/invalid saved-coordinate seam tests; CPU-only 375×667 / 393×852 / 667×375 touch browsers in EN/HE/RU, using actual menu script/CSS with a fake game shell (not a full 3D session). No publish. Integrator should bump cache tags for all changed JS/CSS and regenerate manifest in release.
