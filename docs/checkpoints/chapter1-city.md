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
