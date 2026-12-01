# Chapter 1: Docks, advanced coaching and Fight Night

- Docks win: Rourke hands over the original purse; an unseen voice tells him, “You were supposed to end it fast.” No Lion narration, no identity reveal. The loss version does not play the interruption or award the purse.
- New `dream_advanced_training`: in Bruno’s Gym, the Lion demonstrates the point where he almost lost balance; three approved lines precede the existing counter drill.
- Rematch: the neighbourhood (including authored Hazel, Otto and Mack) is shown in the warm evening gym; Bruno sets up the Lion from his corner. Brick asks “You ready?” and the Lion answers “Born ready.” The normal player-controlled rematch and its bell follow.
- Victory only: Brick removes a glove and the fighters shake hands, Mack hands over the wraps and names Vix’s Market appointment, the Lion and Bruno talk under the actual Kai Roo poster, and cleanup finishes the chapter. The cutscene owns temporary gear and props, and restores visibility on exit.
- Implemented in `adventure/story/docks-core.js`, `adventure/story/docks-sets.js`, the shared cinematic renderer and localized portrait fallback. All three supported languages are included. The parent integrator owns mission sequencing, deployment and the shared cache version.
- Focused QA: `node --test tests/docks-films.test.cjs` and `node --check` on both film modules and renderer; asserts valid trajectories, subtitle variants, unseen speaker and no victory scene on the Docks loss branch. Browser check command: `NODE_PATH=/opt/codex/cua_node/lib/node_modules GOTR_CHROMIUM_EXECUTABLE=<chromium> node qa/films-11-12/review.cjs <output-dir>`; set `GOTR_SAMPLE_FAST=1` to skip repeated warm-up when using a software GPU.

## Contact and runtime evidence
- `node --test tests/{chapter-finale-poses,docks-films}.test.cjs`: **2 passed, 0 failed**. The actual rig solve measured 8.8 cm between the shaking wrists at contact; hand-wrap handoff was within its capture radius, both chairs lifted by the chair-back grip, and borrowed rigs restored their original glove visibility. The test caught and eliminated an older Three.js API incompatibility in cleanup.
- Mobile-sized Chromium booted the game and successfully requested the films. It timed out waiting for software-WebGL film readiness; no frame captures or physical-device visual pass claimed for this slice.
