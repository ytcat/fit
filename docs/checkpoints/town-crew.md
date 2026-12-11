# Town people: realistic background figures (GOTR-0171)

**Status:** READY (2026-12-11). All 20 people's pictures are in `assets/town-crew/` (20 person atlases + `crowd-a.webp` /
`crowd-b.webp`), each reviewed from front, side, back and in motion; both switches are on (`COMPLETE = true` in `town-crew.js`,
`TOWN_READY = true` in `dock-crew.js`); offline manifest regenerated (322 assets, 22 town-crew entries).

**Commits (in order):** `415ba30e`, `937a718d`, `6abab9bd`, `30dc13bc`, `e09e892a`, `09a11de7`, `910761f4`, `ee64192b`, `bef791ea`, `f7822882`, `51e246b1`, `7b9f55c5`, plus the docs commit that carries this text.
They sit on top of the GOTR-0170 Docks crew commits (row 5 of the handoff); cherry-pick those first.

**Arena mesh budget:** each arena sector pins one crowd half (`arena-sets.js` `crewCards`, `sp.half` in `TownCrowd.plan`), so a sector
draws one card buffer; Street went 54 -> 36 meshes (budget 48). Every sector still shows 8 different people, 16 across the venue.

## Owner requests
- 2026-12-09: "continue with rest of not main figures in all the game in the same style ... business people, moms kids, criminals,
  neighborhood teenagers, skaters, shop owners, market sellers, street cleaners, builders, cops, and more".
- "You can make them different sizes, smaller, taller, fat, skinny, muscular, old and gray". "Don't make them strange ... invest in
  realism and quality". "Add them to the arena crowds and fair too". "Finish all, investigate the game if some additional are missing".

## The cast (20 people, `town-crew.js` CAST)
suit (business dog), officecat, mom, kid, girl, teen, skater, cleaner, builder, cop, hyena (street criminal), shopkeep, seller,
granny (old, grey), dad (fat), lanky (tall, skinny), boxer (muscular), grandpa (old wolf), badger (short, stout), ewe (plump).
Heights 1.0 m (children) to 1.94 m; per-instance spread with `TownCrew.vary` (height +-6 %, children +-10 %, width +-8 %).

## How they are drawn
- `town-crew.js` (TownCrew): one camera-facing card per person, 5 stored directions (3 more mirrored, dithered between), pose 0 idle
  and poses 1-8 an 8-frame walk; atlas per person `assets/town-crew/<who>.webp`, 8 x 6 cells of 128 x 256.
  API: `person(who, {height, wide})`, `crowd(list)` (one batched mesh per kind), `walkPose`, `idle`, `vary`, `info`, `complete`.
- `dock-crew.js` (TownCrowd): the 16 grown-ups in the Docks crew's six crowd poses (idle, raise, clapA, clapB, pumpMid, cheer),
  two atlases `assets/town-crew/crowd-a.webp` (suit, officecat, mom, teen, skater, cleaner, builder, hyena) and `crowd-b.webp`
  (shopkeep, seller, dad, lanky, boxer, grandpa, badger, ewe). `makeCrew()` is shared with the Docks crew (unchanged behaviour).
  `TownCrowd.card(sp, mats)` makes one standalone card.

## Where they appear (all gated)
| Place | File | Fallback when off |
|---|---|---|
| Free-walk town walkers | `adventure/free-walk/free-walk-town.js` | StreetLife modelled walkers |
| Story street walkers (no dog) | `adventure/story/street-life.js` | modelled walkers |
| Story market crowd | `adventure/story/story-sets.js` | silhouettes |
| Dream market keepers and shoppers | `adventure/story/market-sets.js` | modelled |
| Arena standing crowds: street, underground, boxing club, gym rematch | `arena-sets.js` (`town:true` styles) | modelled spectators |
| Ringside fans (72) | `fight-referee.js` FightAudience | grey blob fans |
| Fair families | `adventure/free-walk/fair-families.js` | modelled families |
| Fair stall and ride staff, market stall keepers | `adventure/free-walk/venue-attendants.js` | DogWalker rigs |
| Copper Tap pub barman and regulars | `adventure/free-walk/city-storefronts.js` | StreetLife walkers |

Deliberately unchanged (cards are standing or walking only): seated championship/regional crowds, bus driver and passenger (seated),
dog walkers (leash), the penguin shore angler (authored, fishing loop), the distant Gloryland stadium specks, main characters.

## Tests
`tests/town-crew.test.cjs` (cast, shader, crowd, wiring, manifest), `tests/town-crowd.test.cjs` (forces both switches on: arena
venues street 163 / underground 167 / boxing club 38 cards, Docks and championship untouched, 72 ringside fans of all 16 people
facing the ring, market and fair staff, fair families, pub), `tests/dock-crew.test.cjs` (Docks unchanged). Also run: arena-crowd,
arena-sets, arena, fight-arena, player-arena, fair-families, game-venues, market-stall-late-walk, market-pedestrian-traffic,
free-walk, city-storefronts.

## Pipeline (local only, no API; no pictures or models in the repo)
`tools/town-crew/` + `tools/dock-crew/`: Blender guide figure per build (`guide2.html`), SD 1.5 img2img front/side/back
(`stageA.sh`, `redo.sh`), Hunyuan3D-2mv shape (`gen_shape.py`, resumable per step), project/finish (`stageB.sh`, `rules_town.py`),
rig and Cycles renders (`atlas2.py`, `SKIP_DONE=1` resumes), pack (`pack_town.py`, `pack_crowd.sh`). `queueB.sh` runs the lot.

## QA evidence
- `qa/town-crew/walk.cjs` (real free walk, phone viewport): PASS, town people walk on the pavements; `qa/town-crew/street-walk.webp`.
- `qa/dock-crew/view.html?venue=street|underground` + `shot.cjs`: arena standing crowds; `qa/town-crew/arena-crowds.webp`.
- Tests after the switch: town-crew, town-crowd, dock-crew, arena-crowd, arena-sets, arena, fight-arena, player-arena,
  fight-result-raise, referee-raise-motion, fight-lifecycle, fight, quick-fight, fair-families, game-venues, free-walk,
  city-storefronts, market-stall-late-walk, market-pedestrian-traffic: all PASS.

## Integrator
Ready to merge with row 5 (GOTR-0170). Bump the version and cache-bust as usual; no other release action.
