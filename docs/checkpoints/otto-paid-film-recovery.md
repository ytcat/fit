# Otto's fresh purchase and the required next walk
Base DEV 2.22.1 (1858099b4824a2bd4f527ed822eade24974300f9).
With a disposable profile, the first town build immediately after a genuine
touch purchase was made to fail. The actual cinematic completion callback
then recorded "arrived" at Bruno and launched his film without any walk.
The transaction did not duplicate. This is a simulated startup fault; not a
reproduction of physical iPhone Safari freezes or of all possible causes.
Existing paid Home Continue already has bounded recovery. Reuse it from the
newly purchased story walk instead of marking a false arrival, while retaining
the scene's normal spawn at Otto and any existing position for this same walk.
The fixture skips to the required cinematic beats and suppresses painting to
isolate the exception. It asserts two failed startup attempts, visible manual
Retry, no automatic Home/Map/new bag film, one receipt and unchanged wallet,
then successful return at Otto with the heavy bag and active Bruno objective.
Run `node qa/approved-city/otto-film-paid-recovery.cjs` and the stock
`paid-otto-continue.cjs` with and without `--persistent`. Keep these tests
separate from continuous render timing and exact public release checks.
Codex's broader exploration is in draft #90 and is not merged here.
