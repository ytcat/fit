# First Brick: remove the immediate map exit

2026-12-15. In live DEV 2.22.44 the × in the objective strip takes the player to the map mid-bout. This patch omits the control in the first Brick bout only, uses the freed space for its objective, and preserves Skip (including confirmation), pad controls, fight results, and all other exits. The two changed runtime URLs are revisioned together with their offline manifest entries.

Validation: JS syntax and diff whitespace checked. Phone-sized real-game coverage is in `qa/brick-postfight/first-start-recovery.cjs continue`: enter First Brick through Adventure → Continue → Fight, confirm the objective and absence of ×, then tap and cancel Skip and confirm the same active bout. Full browser run pending; no physical iPhone or deployment claimed. Do not publish this checkpoint as-is; include in an integrated, numbered DEV release.
