# Training action ownership
The active training run and current player own all delayed training callbacks.
Stopping or leaving a scene does not stop an already admitted profile save, but a
late callback cannot show its result in Home, move the player to the map, or open
a new training arena after they leave. An explicitly failed venue write cannot
launch training at the wrong location.

Runtime change: `adventure/oldtown.js`. Regression uses a disposable night
shadowboxing progression, real touchscreen buttons, a short held venue or save
write and a deterministic score fixture, with no changes to player rewards or
training thresholds. Use the ordinary non-interrupted retry/Next browser test to
verify the successful path still shows and saves the original result.

The touchscreen regression also found a separate reproducible clean-gym pose
failure at the outer end of a mopping stroke. The right wrist could fall onto
the upper grip. The character now steps into reach with a narrower lateral
dead band, and adjusts the handle angle about the floor socket when its normal
grip cannot hold both wrists apart. The original browser test and scoring are
unchanged.
