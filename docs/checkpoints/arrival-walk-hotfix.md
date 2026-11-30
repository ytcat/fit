# DEV 2.06 candidate: opening bus handoff

**Not published.** Released 2.05 showed the Old Town chapter map after the bus opening on the owner's iPhone. Reproduce via Main Menu → Adventure → New Game, let the bus exit finish, then confirm the player can move immediately near the bus stop. The previous public smoke tested Continue, Map and Go, not this New Game entry. Do not claim the precise iPhone-specific trigger without a device reproduction.

- Launch the film directly for fresh Adventure; its own map camera remains. Do not create a second WebGL renderer for a separate story map before the film.
- Hand off at the bus stop using the real pending Bruno story walk and its ticket. Retry once in lighter rendering mode after a failed open; do not mark the objective complete or replay the opening. Keep the user's live profile and replay save behavior.
- Recheck the phone-size Chromium touch entry both normally and with a deliberately failed first handoff; no legacy map can be instantiated on a successful entry. Tests preserve one-time story advancement and verify offline keys. Verify the exact fully gated build and the real public New Game flow before calling it shipped. No graphics slice or save format change.

Follow-up: an allocated town that rejects GPU warmup is destroyed before retry, and a lost WebGL context is never reported as a successful handoff. On arrival only, a retry waits briefly for native context restoration if needed. Expanded dedicated browser gate uses a real allocated-town warmup rejection and traces exact disposal, exercises actual joystick displacement, and tests Continue with a completed opening but pending Bruno goal. Physical iPhone and actual browser WebGL context-loss recovery are separate from that fault-injection proof.
