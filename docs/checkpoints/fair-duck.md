# Duck Targets (private draft)
- Started from exact DEV 2.13.0 tree `4b331229a801eb5f61e80438e58425efdfeaca09`, local `1694d2bc`, public squash `348c83b0`. No version, map, audio, live scenery or booth relocation changes.
- At the existing #2 Duck Targets booth only, tag 7 out of 10 painted tin duck cutouts. Mechanical silhouettes only, no weapons. Large direct buttons alternate directions/rails; the stationary timing button supports keyboard and one-switch play. All text Hebrew, English and Russian; controls remain LTR.
- Existing after-dark staffing, shared cross-tab lease, explicit 5 earned virtual coin confirmation and 15-coin win. Separate `fairDuck` state and receipt prefix keep previous releases able to read newer saved careers. No fee on approach/cancel. Native check `qa/free-walk-city/fair-duck-native.cjs`; skill/wallet check `tests/fair-duck-game.test.cjs`.

DEV 2.14.0 integration base: exact published 2.13.1 `deed9fafd4696ad4473816b6882a7f9e50e61cfa`. Existing audio bundle keys retained. Added real street and localization checks to the exact Fair CI matrix, alongside all previous checks. No other Fair game or overhead model changed.
