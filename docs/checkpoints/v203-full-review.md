# v2.03 combined review candidate

This worktree combines the approved night Fair art and dock bin with the requested follow-ups. Public Pages is not changed while the candidate is under review.

- Main menu: no language shortcut on Home; all rows start dark and only the chosen row highlights for a second. New Game/Continue and Settings language remain supported.
- Adventure: arrival and replay open at the bus stop; returning profile chooser cannot intercept a fight; walking mode stays available without the "Free Walk" title.
- Midnight Fair: nine themed decorative booths, pavilion and supported-light art, stone paths (no playable booth games in this slice).
- Market Row: full pedestrian plaza limestone/terracotta paving, separate render-only geometry; suspended fallback awnings, wiring, pennants and bulbs do not count as walking obstacles. Visible counter frames, stalls and crates retain collision.
- Stockroom: rear-facing lower-right lion, perspective, 24 separate carton flap trajectories, larger inspection, gym-themed shelf and lockers; the rejected hanging decor is absent. Legacy save, wages and actual boxing gear unchanged.
- Steering: lateral touch follows the visible camera and cannot become forward drift along a wall. The verified camera fix around the Ferris wheel support is included; it does not change the collision layout or manual camera bearing.
- Out of scope here: playable fair games, new wheel base or doing a pose edit without reviewing the Bruno wrist-lift sequence, avatar meshes, and independent city roadmaps.

Focused QA: Market and Fair browser navigation, stockroom three phone-size layouts, camera/input traces for any admitted camera change, Home and arrival smoke, automatic offline v2.02→v2.03 upgrade, then integrated GitHub workflow on the exact final PR head. See issue #49.
