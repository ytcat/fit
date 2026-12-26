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
- `adventure/free-walk/lion-gait.js`: drives a `LionBody` in the city: stand, start, walk, brisk walk, run, stop, turns, turning on the spot. Standing feet are fixed in the world. All speeds of the new lion are in `LionGait.SPEED` (walk 1.55 m/s, run 3.6 m/s, before 3.40 and 7.10).
- `FreeWalk.wearLion(body)` puts him in the old lion's place until the walk closes; without that call nothing changes, the old lion keeps his numbers.
- Slower ways with him: a hedge maze route of 92 m takes 60 s walking (limit 90 s), the docks are 1:45 min from the gym at a run. To be decided before he goes in: a faster run clip, or the maze limit.
- The carried bag still hangs on the old rig.
- Test: `tests/lion-gait.test.cjs`; `GOTR_LION_PACKAGE=<folder>` runs it on a lion package.
