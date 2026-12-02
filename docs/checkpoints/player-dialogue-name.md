# Active player name in dialogue

User example: market fruit stall thought (“Everyone here knows each other…”), speaker shown as “Lion”. Read the active profile at render time in the shared AdventureStory speaker resolver. Named players keep their exact display name; automatic guest or missing names retain translated per-surface fallback. Individual names are plain text and use automatic bidi direction/isolation without flipping layout. NPCs and generic words like “lion” in prose remain unchanged. No matching direct address by the generic species name exists in the current authored Chapter One text.

Ownership: dialogue rendering only, based on 63160423. Release integration needs to refresh script asset cache keys and regenerate its versioned offline manifest, as usual (notify release integrator; do not edit version here).

Resume with `node --test tests/player-dialogue-name.test.cjs tests/kai-story-approach.test.cjs tests/dream-scenes.test.cjs`. Browser QA uses disposable profiles and does not represent physical iPhone Safari.
