# Chapter 2, "Junior League": how it is built

Story text and order: `adventure/story-flow.js` (chapter 2) and `adventure/story.js`. Films: `adventure/story/league-core.js` (data), `league-stage.js` (sets and props), `cast-league.js` (stand-in looks for Vix, Nico, King Hyena, the crew hyena, the raccoon and Dash; replace per character, ids stay).

| Part | Where |
| --- | --- |
| Save | `adventure-progress.js`: optional `adventure.league = { done: [league_form, league_kit, fang_form], raccoon: 'freed' or 'handed' }`. Old saves that are past an inserted step count it as done. |
| Kit and rewards | `game-domain.js`: `leagueKit`, `leagueKitPrice(g)`, story rewards |
| What follows a step | `adventure/oldtown.js`: `leagueAfter` (film, stamp card, choice, walk or result), `leagueChoice`, `leagueSummary` |
| League form | `adventure/league-form.js`: reads the save, never stores stamps itself |
| King Hyena | `adventure/league.js`: `KingPlan` (pure rules) and `kingTick` (runs them on the live match through the public `attack()`). `boxing-fight.js` is unchanged. |
| Laugh drill | `adventure/story/call-core.js`, drill `laugh`; drawn by `League.paintLaugh` |
| Nico's parcels | `adventure/league.js`: `Parcels` (pure rules) and `parcels()` (dialog) |
| City walks | `adventure/free-walk/free-walk-core.js`: `STORY_TARGETS`, `STORY_WALKS`, `STEP_TIME` |

One rule for the King: a big laugh is always followed by his blow, a small laugh never is, and two small ones never come in a row. `tests/league-story.test.cjs` holds it.

`rig.sizeTo(k)` in `cast-league.js` makes a smaller character: root scale alone tears the skin, because the bone matrices must stay rigid.
