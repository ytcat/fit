# Shared startup and town loading presentation

The static gold-framed brand splash and the prior city vector spinner are replaced by one shared layout and one playback clock. It starts ahead of the app's main vendor and game scripts. Both surfaces use the approved 48 Blender poses of the fixed hook, slow full swivel, and slight asymmetric sway. The exact first frame supplies the still fallback while the atlas downloads or if it fails. Reduced-motion users stay on that pose. Errors retain a separate message without animation.

Both use the same loading title in English, Hebrew and Russian. The startup bar is indeterminate because there is no measured startup percentage; the town keeps actual builder progress. There is no new artificial minimum wait, and the existing boot failsafe remains. Cold network/CPU startup and cached re-entry naturally take different amounts of time.

QA: `node qa/free-walk-city/town-loader.cjs <output folder>`, also `--reduced` and `--fallback`. It tests the pre-vendor boot cover, real Home / Adventure / Continue, visual consistency, localization, the real town build and warm town re-entry, and the existing WebGL loss notice. The offline manifest and worker version must be generated together with any integration version bump.
