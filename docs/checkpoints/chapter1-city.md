# Chapter 1 city: five dressed places (review branch)

Branch `review/chapter1-city`, from main 2.22.67. Not released; the version number is not changed. Bruno's street, the market, Otto's corner, the docks and the fair are dressed.

## What is where
- `adventure/free-walk/city-finish.js`: road setts, walls, brick, roofs, leaves, sky, light by time of day, lamps, and less drawing far away. `CityFinish.apply(town, {time})`; everything goes back on dispose. Off on the low tier.
- `adventure/free-walk/shop-windows.js`: rooms behind every painted shop front (8 kinds, one 1024 x 2048 sheet drawn in code; it takes the place of the 1536 x 1536 picture).
- `adventure/free-walk/street-dressing.js`: one table per street (`STREETS`, `PEOPLE`, `SHOPS`, `PARKED`): cafe, flower shop, trees, awnings, strings, parked cars, standing people.
- `adventure/free-walk/places/market.js`, `docks.js`, `fair.js`: one file per place, joined with `StreetDressing.add(name, {...})`. `StreetDressing.all(town, {time})` builds every place; only near ones are drawn. What stands knee-high is taken out of the walking grid (`solid`), never round a story place.
- `CityFinish.cutaway`: what stands between camera and player is thinned out.
- `adventure/free-walk/town-folk.js` with `folk-puppet.js`, `folk-body.js`: people with real bodies who walk, stop, talk, read, sit and greet.
- `free-walk-town.js`: walkers, parked cars (solid), near and far car, car paint. `free-walk.js`: the walk opens at eye level.

## Joins to respect
- `facade shop` geometry is still read by `bookshop-detail.js`; only its picture is swapped.
- `scene.userData.parkedCars`, `cityLamps`, `streets`, `cityFinish` belong to these files.
- Story films use their own sets and are not changed here.

## Checked
Pictures at phone size, the walk and city tests and the performance rig. Not checked on a real iPhone.

## The new lion's walk
- `adventure/free-walk/lion-gait.js`: a thin adapter. The lion's own driver `lion.stride` (package 1.6 or newer) decides start, walk, run, turn, stop and feet; the city gives the joystick's wish and says where he really got to. The adapter adds: walls and cars (he slows down before them, goes along them or stands), the height of the stone under each foot, doors, and giving him to a talk clip and back. No second smoothing. Speeds are in `LionGait.SPEED` (walk 1.35 m/s, run 4.0 m/s; the old lion 3.40 and 7.10).
- `FreeWalk.wearLion(body)` puts him in the old lion's place until the walk closes; without that call nothing changes, the old lion keeps his numbers.
- Slower ways with him: a hedge maze route of 92 m takes about 68 s walking (limit 90 s); the docks are about 1:35 min from the gym at a run. To be decided before he goes in.
- The carried bag still hangs on the old rig.
- Test: `tests/lion-gait.test.cjs`; `GOTR_LION_PACKAGE=<folder>` runs it on a lion package.

## Closer camera, readable walker, softer street
- Camera (`free-walk.js`): a walk opens at zoom `ZOOM0` .58 and `STREET_PITCH` .205 (before 1 and .27); the zoom buttons keep their range (.55 to 1.45). He fills a third of a portrait picture (before a fifth), feet at about 73 %, horizon in the upper third. Running lets it fall back by `BACK` 12 %, softly.
- Follow turn: `FOLLOW` (1.2 rad/s, eased in and out) for the new lion, `FOLLOW_OLD` for the old one, who goes 2.5 times as fast. The player's own look stick is as quick as before; held stick axes stay latched. In tight places (gym door, Otto, old town lanes) the camera moves less than before; one closed pocket at (156.8, -126.8) puts it inside his head, as it did before.
- `CityFinish.bodyLight(root)`: sky light and a warm rim for a walker's materials, returns undo. `wearLion` uses it; call it for every new body. Strength per hour: `TIMES.*.body`.
- Ground shadows: `cfShadow` in `city-finish.js`, only on surfaces that face up. `TIMES.*.shade` is the part of the sun that still reaches the ground (day .50, morning .42, evening .26, night .16). Soft edge about 25 cm. Walls, trees and roofs with a slope keep the full shadow.
- Stone: light warm grey with single sandy and blue-grey setts, in the setts, slabs, kerbs, market stone and road marks. The fair keeps its sand.
- Belly skin at the pocket is cured in the lion package 2633ad2dd2fd: the adapter hides nothing any more.
- Same camera, before and after: hoodie back 14 -> 39 (of 255), jeans 33 -> 52, mane 57 -> 80, shaded stone 18 -> 76. One picture: 147 draw calls and about 643 thousand triangles in both, software driver 81 and 82 ms. Not checked on a real iPhone.

## One person at every distance (December 26, second round)
- `street-people.js` (with `cast-body.js`, `street-skirt.js`) draws everybody in the walk town; `town-folk.js` is only the way in for whoever places and moves them (`person / path / pose / look / hold / hand / stride`). The first bodies (`folk-body.js`, `folk-puppet.js`, `assets/town-folk/folk.json`) are out of the game; `tools/town-crew/` still needs them from commit 631978c9. The cards of `town-crew.js` stay for the story films; in the walk town their people (stalls, fair, bar) are made with `{ body: true }`, no picture is loaded.
- Six kinds: docker, market, kid, slim, older, teen. `hi` to 6 m (two at most), `lo` to 12 m (five with `hi`), `far` to 30 m (12, all on the same bones, so moves, props and clothes go on), picture cards to 58 m, one mesh a kind. Who sits is a body to 42 m or nothing. Changes are fine grain, .25 to .35 s.
- Who is who: `cast()` in `street-people.js`: role first (`ROLE`), then nobody of his kind within 8 m, on the ways of walkers too; two who walk together are never alike. Only who is out of the picture changes. In crowded spots a pair of a kind may still stand 5 to 8 m apart, in other clothes and coat.
- Readers hold a paper between both hands, drinkers a cup that goes to the mouth, balloon children the string in a raised fist.
- Lens: walkers keep off the line between camera and player; who comes from behind the camera is left out before he is in the picture.
- Old lion: `wearLion` throws his street clothes and moves away and puts his point lists into blobs, read back and compared before they are let go (`LionGait.stow`); `close` brings all of it back at once (about .3 s in the rig, byte for byte). Where blobs can't be read at once, everything stays in memory. `FreeWalk.open({ lion })` never dresses him at all.
- Camera nearer than 1.45 m: the lion thins out, gone at .85 m. The closed pocket at (156.8, -126.8) then shows roof and sky.
- Market: joints a third as wide and lighter, no ring stains (the docks' ring cracks are fainter too), softer damp and moss (`gloryland-map.js` marketWalkPaving, `places/market.js`). Lamp pools at night no longer burn out (`cfLamps`).
- Lion package 1.8 looked at in the rig; it is not in the repo. Its file list has to name `clips/things.bin`.

Rig (402 x 690 at 3, day, lion 1.8 in, eight directions):

| Place | Calls | max | Triangles | max | Memory |
| --- | --- | --- | --- | --- | --- |
| Bruno's street | 229 | 380 | 0.80 M | 1.30 M | 1461 MB |
| Market | 260 | 436 | 0.77 M | 1.31 M | 1445 MB |
| Docks | 261 | 436 | 0.80 M | 1.32 M | 1470 MB |
| Fair | 194 | 379 | 0.71 M | 1.24 M | 1464 MB |

- Memory: public game 1564 MB, last round 1593 to 1672. Beside it the old lion's 52 MB lie in blobs, which this count leaves out (with them 1498 to 1523). After leaving 277 MB stay (before: 295). Longest block at an arrival 146 ms (Bruno's street), market 105, docks and fair 57. All six kinds load in about .4 s before the street opens.
- Tests: `tests/street-people.test.cjs`, `tests/lion-gait.test.cjs`; the whole set: 311 of 323 pass, the other 12 (bruno-head-eyes, dream-*, story-bag-trial and so on) fail the same way on 631978c9, no browser here. Not looked at: a real iPhone, a real browser, blobs on Safari.
- Weak: the glass of the bus shelter makes who waits behind it pale; low graphics tier keeps the modelled walkers of `street-life.js`; the lion's carried bag still hangs on the old rig.
