# Chapter One: The Dream — full DEV integration

Owner's release request: finish all agreed scenes and transitions, validate, then publish DEV only. Never use this note as proof of a deployment. Verify exact remote PR/CI and compare live Pages against the tested tree.

## Play route and quality contracts
- Bus heading is inside the movie; street arrival leads into Bruno's gym. Bruno gives the Lion a few days after the inevitable first loss. Delivery stays in the gym and leads to the nighttime workout and old bag.
- Bruno sends Lion to ask for a quote, not to buy. Lion intervenes on behalf of Hazel without a chase; Hazel's reward/price remains 90. Otto offers the owner's approved discount and farewell. Bruno asks Mack to hang the bag with Lion; the two test it. Mack's warning does not reveal Fang's employer. A dedicated film separates the bag game and mitts. The Docks proposal follows mitts, not the other way around.
- Win at the Docks, hear the unidentified voice, walk to Bruno, complete advanced training. The fair invitation opens a physical walk from Bruno. Fair games work without completing the mission. Tent gate accepts or declines; inspecting the nine exhibits is optional; only a real exit after accepting starts the return movie. Walk back to the gym, watch night-to-dawn, finish mitts, then fight the rematch. Lowest successful morning session qualifies for the rematch without mandatory level grinding. A loss cannot trigger the chapter finale.
- EN/HE/RU; Hebrew reads RTL inside unchanged LTR controls. Existing profiles that already won the rematch aren't pushed backward. No disclosure of Fang's employer in Chapter One.

## Release guard
1. Re-fetch main, confirm its live version and check competing release branches. The known prior verified release is `0cb6dbe0b36cd91d187de2358c7eeae2831ab009` (2.19.0).
2. Pre-publish status in chat; only merge the approved exact passing PR head and only to DEV. Verify Pages version and public run on a disposable profile; document real omissions/limits.
3. For a rollback involving new Chapter One progression, do **not** deploy a raw revert of 2.19.0. Use the 2.19 gameplay tree with the compatible `adventure-progress.js` from the tested 2.20 tree, matching its offline manifest and bumping its visible version/cache keys. `tests/chapter-one-rollback.test.cjs` runs the exact previous save sources against a disposable 2.20 save, then rehearses the bridge preserving bytes, ledger and boss win. It is a save test, not a deployed rollback.
4. Don't count 2.20 as shipped until public verification; keep version and results in the release ledger and issue #49.

Draft candidate: [PR #86](https://github.com/ytcat/fit/pull/86). The staged commit must match the final reviewed tree prior to merge. Focused Chapter One order, progression, scenes, storage rollback and script checks passed; full exact candidate CI and route proof remain release gates.

## Gate repair (22:43 UTC)
The first full PR check caught an actual held-subtitle deadlock (Mack's refusal expired before the tap clock), a collision boom collapse at Bruno's right façade, and sprint activating during a normal full diagonal. Fixed those in production code. Added exact hold-time coverage, narrowed the façade corner guard without blocking the door/pavement/alley, and checked native gesture dwell and ordinary diagonal speed. Aligned old fixtures with the approved new first-bout and mitts flow, the common loader, and the verified 2.19 overhead reference. Re-run all exact-head gates; branch is still a draft and is not deployed.
