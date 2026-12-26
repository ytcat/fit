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

## Finished street people near the camera (December 26)
- `adventure/free-walk/street-people.js` (with `cast-body.js`, `street-skirt.js`): the town folk stay the same Groups with the same calls (`TownFolk.person / pose / look / light / stride`); the nearest five get a finished body, called from `TownFolk.near`. In the picture goes before out of the picture. Fine files up to 6 m (two at most), light ones to 15 m, the old bodies and cards beyond 12 m only; who has no place among the five steps back softly inside 12 m. Changes are a fine grain over .4 s. Far people melt away between 35 and 40 m.
- Who becomes whom: `ROLE`; body, dyes and coat tints: `KINDS`. Two of a kind never get the same coat or shirt, and none is chosen within 4.5 m of his like (2.5 m in a crowd). Walkers of one kind can still meet for a moment.
- Moves: the lion's own clips as turns from the rest pose. Feet are held where they were put down (own two-bone solve), step sideways and back, take small steps when a standing person turns, and stand on the stone that is there. Measured: standing foot 0 cm median.
- Pictures and nets of a kind are there once; every person has own bones, face, tints. Idle bodies and fine files go back after 3 to 9 s, everything when the walk closes.
- Fewer people: Bruno's street lost five standing people and two walkers, the pool of passers-by is 7 instead of 11.
- `CityFinish.pack`: normals and colours of the largest nets in one and two bytes.
- Lion package 1.7: `lion-gait.js` gives his driver the height of the ground (`stride.ground`) and hands him over with `stride.into`. About-turn, sharp running turns, circles on the spot and the kerb looked at at 12 pictures a second: no limit in the wish needed.

Rig (402 x 690 at 3, light day, average and max over eight directions, lion 1.7 in): see the numbers below. Limits: calls 450, triangles 1.7 M.

| Place | Calls | max | Triangles | max |
| --- | --- | --- | --- | --- |
| Bruno's street | 244 | 392 | 0.83 M | 1.38 M |
| Market | 267 | 447 | 0.79 M | 1.34 M |
| Docks | 269 | 443 | 0.82 M | 1.37 M |
| Fair | 209 | 388 | 0.74 M | 1.22 M |

- Memory of the open walk in the rig (`place.js city`): 1513 MB, the public game 1564 MB. With the new lion beside the old one, who is still loaded: 1593 to 1672 MB at the four places (public game there 1540 to 1596). It falls under the line when the old lion is no longer loaded.
- After leaving the walk 295 MB stay (commit before: 291). Longest block while people come: 91 ms at the market, 176 ms at the first arrival in Bruno's street; the same places without these people gave 98 and 155 ms.
- Tests: `tests/street-people.test.cjs`, `tests/lion-gait.test.cjs`. Not looked at: evening and night, a real iPhone, a browser.
- Weak: `old` is drawn as badger, cat or hound until `older` is there; nobody younger than 30 but the child until `teen`; the paper reader and the drinker hold nothing; two people may stand at the kerb with a heel over the edge.
