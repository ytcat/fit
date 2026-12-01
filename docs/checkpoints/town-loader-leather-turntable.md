# Town loader: leather turntable

Follow-up from the owner, December 1: make the paired hanging boxing gloves almost realistic in Blender. They remain upright and turn 360° sideways about the hanging cord.

Original Blender authoring script constructs joined sculpted palm/thumb bodies, rolled wrist cuffs, contrasting leather seams, threaded brass lace eyelets, crossed cotton ties, and an aged calfskin wrist patch. Studio lighting shows padding and grain from front, sides and reverse. The orthographic turntable rotates the same pair around the vertical Z axis with a stationary central pin and cord. The transparent 48-pose 192px/frame atlas is an 8×6 WebP, about 232 KiB on disk and 6.75 MiB decoded. It has no additional WebGL context, runtime canvas, model fetch or build dependency.

The original CSS/vector hanging pair appears immediately and remains available after missing/failed requests. Asynchronously decoded rendered art takes over without blocking the town. Reduced motion leaves the first fully rendered pose still (or the still vector fallback). The real build percentage and language updates are untouched. The offline manifest includes assets/brand/town-loader-gloves.webp. Both Free Walk JS/CSS version suffixes should change together when integrating into a release.

Regenerate from the checkout root:
    BLENDER_USER_CONFIG=/tmp/gotr-gloves-blender blender -b -t 4 --python tools/blender/town-loader-gloves.py -- /tmp/gotr-glove-frames
    python tools/blender/pack-town-loader-gloves.py /tmp/gotr-glove-frames assets/brand/town-loader-gloves.webp
    python scripts/build_offline_manifest.py

Visual reference: /tmp/gotr-loader-blender-proof.png shows four rendered angles. Focused checks: node --test tests/free-walk*.test.cjs tests/story-walk.test.cjs tests/offline-version-match.test.cjs (12 passed). Browser probe node qa/free-walk-city/town-loader.cjs /tmp/gotr-loader-blender-phone verifies all 48 pose indexes and actual town. Repeat with --reduced or --fallback to inspect each optional mode. No physical iPhone or production release.
