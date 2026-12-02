# Player oracle (initial baseline, 2026-12-02)
Source: main version.js read as 2.20.0; runtime not verified. Reconcile with current branch before every run.
- Home: six separate actions, no language shortcut or name editor; Adventure opens inline New Game / Continue, not a detached card. Settings holds name and EN/HE/RU; all layouts LTR.
- Adventure: normal city walking after bus; map is optional, no teleport. Map shows position and dotted route on destination selection; Go returns to walking; Next Mission uses saved story step, not region. Verify ring and guidance termination on arrival.
- Story order from adventure/story-flow.js: dream_arrival, dream_gym_talk, first_brick, clean_gym (12 pairs), night_shadow, night_bag, dream_apology, market_robber, buy_heavy_bag, bag_drill, fight_prep, docks_fight; inspect remainder dynamically.
- High-risk edges: Bruno film to Brick without Training flash; after Brick remain in gym if next task there; Hazel arrival to robbery then Fang; reward to market with Otto next; purchase to city with physical sack; new bag film to live drill; drill to preparation without Home/city. These are expected behaviors from backlog, not verified passes.
- Old fighter chooser must not reappear over active fights. Objective, tutorial, timer and controls must not overlap. Film/map exits preserve adventure and objective. Confirm earning/spending once and resume without loss.
- Recent report: white frames, repeated gloves loading, blocked city walking after Otto. Reproduce as new investigation, not confirmed cause.
- Existing coverage: qa/first-menu/phone.cjs (touch layout, settings, language); tests/story-clean-gym.test.cjs (mechanics and browser route); qa/free-walk-city/serve.cjs (local server). Discover additional tests with git ls-files.
- Learning log: add stable discoveries with exact SHA, evidence, action sequence, observed vs expected and confidence; do not encode a bug as correct behavior. Keep per-run observations in private artifacts.
