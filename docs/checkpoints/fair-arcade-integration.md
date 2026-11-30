# Midnight Fair: staged skill booth integration

**Status:** in development, not published. Separate from the DEV 2.09 graphics PR.
The two open-at-night games should only advertise an entrance when their actual
staffed booths are operating:

- **Three Basket Toss**: three differently angled baskets, five attempts, one
  point per distinct basket, all three for a 15-coin prize.
- **The Midnight Bell**: three timed swings, best score, 1,050 minimum, a
  scaled prize from 5 to 15 coins. The value shown as a prize comes back from
  the persistent ledger, never from the unsaved overlay.

Both use a mint ground ring, separate from the amber Hedge Maze and cyan mission
rings. Inspecting the prompt/departing costs nothing. The explicit
confirmation opens a ready game and then charges 5 **earned in-game** coins
once. The career wallet remains the only source of truth; no real money or
external checkout. Existing ordinary and story map inputs/collision are unchanged.
The street renderer pauses behind the arcade overlay and the player returns at
their original spot. A rendering failure during booth startup costs nothing.
A deliberate early exit leaves the fee, with no prize. The profile-scoped
cross-tab lock is shared with the already published Maze, and retry after a
save failure cannot double-credit. The current materials are all local authored
art and code and supported copy is EN, HE and RU.

## QA checkpoints

- Geometry with real terrain/collision: exactly two valid, nonoverlapping
  entrances, each approachable from the real public aisle; correctly staffed
  by night, closed by morning.
- Standalone touch game and design proofs: see the corresponding two checkpoint
  files and their QA fixtures.
- Integrated test uses actual modal, native 393×852 touch, browser tabs and
  persistent disposable save. It checks dismissing and occupied notice without
  charging, legitimate scored boxing, basket entry/forfeit, and a repeat basket
  paid linked lifecycle. Full local low-detail WebGL smoke passed with a
  native three-basket win and one 15-coin receipt; inspected the real paving
  and unclipped mint marker, and both paid game screens. Exact CI remains a
  pre-release gate. The separate cabinet fixture injects a 100 ms handler
  delay and checks scoring matches the displayed marker. The native street
  fixture also injects failure after WebGL allocation on the first basket
  draw: no charge, unchanged attempt, released lock, same location, and a
  successful retry.
- Before promoting the branch: based on the verified 2.09 squash, bump all owners'
  runtime/worker version keys together, run fully composed app checks plus
  storefront/maze/camera/original map gates and inspect portrait/landscape
  results. No publication of unrelated unfinished games.
