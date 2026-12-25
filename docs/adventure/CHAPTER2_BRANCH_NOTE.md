# Chapter 2 branch: note for whoever works on Chapter 1 at the same time

Written Dec 25, 2026. Branch `review/chapter2-on-2264`. For reading and comparing only: **do not merge it and do not release it.** The owner decides when Chapter 2 goes public.

**Base:** main 2.22.64 (`ba05ee0`), with every Chapter 1 fix made there kept. It replaces the older branch `review/chapter2-junior-league` (on 2.22.55). How each colliding place was resolved: `docs/adventure/JOIN_DECISIONS.md`. Chapter 1 work goes on from main as usual; this branch follows.

## What this branch holds
| Part | Files |
| --- | --- |
| Chapter 2 story, films, mini-games, King Hyena | `adventure/league*.{js,css}`, `adventure/story/league-*.js`, `cast-league.js`, `story-flow.js`, `story.js`, chapter 2 parts of `oldtown.js`, `story-scenes.js`, `dream-scenes.js`, `trials-core.js` |
| Clue journal | `adventure/clue-journal.{js,css}`, `casebook.{js,css}`, `assets/adventure/journal/clues/`, `assets/fonts/` (OFL) |
| Better places: market by day and at dusk, Sports Hall as a fight-night arena | `adventure/story/league-places.js`. Light beams: `BEAMS` at the top of the file ('auto', 'on', 'off'); on one device `LeaguePlaces.beams('off')`; 'auto' puts them out below 28 pictures a second |
| Two 3D mini-games: the port chase (step `whistle_chase`, in place of the grid game `cut_him_off`, which opens only where 3D fails) and the last round against King Hyena in slow motion (after the two rounds of the bout, before `ch2_win`) | `adventure/minigames/host.js` gives them their place (StoryScenes hands the ids `port_chase` and `last_round` to it); the games: `chase.js`, `port.js`, `lionbody.js`, `dodge.js`, `puppet.js`, `cast-body.js`, two sound files; assets in `assets/minigames/` and `assets/models/cast/`. Code and models are fetched when needed and freed at the end. Credits: `assets/minigames/CREDITS.md` and Options, Credits. `assets/vendor/GLTFLoader.js` got one option (`keepParser`) |
| Wording pass in English, Hebrew and Russian (48 lines) | `casebook.js`, `clue-journal.js`, `free-walk-core.js`, `league.js`, `oldtown.js`, `story-flow.js`, `story.js`, `league-core.js` |
| No gap between a film and the game | `adventure/story-curtain.js`, used by chapter 2 only |
| Speed and memory | `slices.js`, `lean-draw.js`, `surface-pack.js`, `geometry-speed.js`, `game-life.js`, `render-look.js`, `StoryCast.trim()` in `story-cast.js`, `assets/characters/paws/`, packed skins in `assets/models/*.gz` |

Not touched: `boxing-fight.js` (fight rules and motion), `version.js`, the Chapter 1 story text, Chapter 1 save fields. New save fields are optional: `adventure.league`.

## Files changed on both sides since the base
`adventure/adventure-ui.js`, `adventure/free-walk/city-mystery.js`, `adventure/free-walk/fair-maze.js`, `adventure/free-walk/free-walk.js`, `adventure/gloryland-map.js`, `adventure/oldtown.js`, `adventure/story/dream-scenes.js`, `adventure/story/story-scenes.js`, `adventure/story/story-sets.js`, `career-interface.js`, `fight-arena.js`, `fight-corner.js`, `fighter-pad.js`, `game-shell.js`, `gym-details.js`, `main-menu.js`, `training-arena.js`, `index.html`, `offline-manifest.json`, `scripts/build_offline_manifest.py`, `tests/story-walk.test.cjs`.

Where both sides collided (all resolved on this branch):
- **Same function changed on both sides:** the Otto counter (`shop` in `oldtown.js`), the start of a mini-game (`start` in `oldtown.js`), `restart` and the result screen in `story-scenes.js` (main: `savingResult`; here: practice round, leave question), the first clue in `city-mystery.js` (main: `arrivalStoryClue`; here: `storedFound`), the store in `career-interface.js`, towels in `fight-corner.js`, ring labels in `gym-details.js` (both sides fixed the same leak in two ways; keep main's).
- **Since 2.22.64 also:** `adventure/gloryland-map.js` and `adventure/story/dream-scenes.js`.
- **Version marks only:** `index.html`, `offline-manifest.json`. Take both lists, then run `scripts/build_offline_manifest.py`.

No clash found in step ids, save fields or the version number.

## Please do not solve these twice
Measured on the public 2.22.59 in a simulated phone: the city uses about 1.5 GB (longest freeze 8.2 s), a free bout 767 MB, and 554 MB is still held after going back to the menu. This is a likely cause of the game closing by itself on an iPhone. The speed files above fix it on this branch (city about 0.5 GB). Please leave memory and loading work to this branch, or say so before starting.

A second cause of "stuck", also in the public game: at the rest between two rounds, `wideShot()` in `fight-corner.js` asks every triangle of every figure in the scene 38 times (26 figures, 765,000 triangles). That was 11 seconds of computing in the simulated phone on the untouched 2.22.55, and the function is unchanged on main. This branch asks only seats and fittings (0.2 seconds). The change is about ten lines and can be taken over by itself.

Seen on both sides, not changed in Chapter 1: between a film and the next screen the main stage (menu bar and lion) can show for a moment. `story-curtain.js` closes that gap in Chapter 2; Chapter 1 can use it by dropping the chapter check in `up()`.
