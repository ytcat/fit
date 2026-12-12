# Secrets of the City — developer-only story bible
Do not expose this document in the player UI. All future beats below are proposed except owner-approved facts.

## Canon
Victor beat Kai Roo in an illegal dock fight years ago. Kai arranged Victor's disappearance and falsely claimed victory. Victor never returns. Hazel has a physical object, proposed original bronze medal from the fight; the wolf steals her bag on Kai's orders to obtain it, not money or documents. Bruno lets Aryeh stay because he reminds him of Victor, not because Bruno knows his identity. Kai appears disguised at the current dock fight and wants Aryeh out of the picture. Kai recognizes a possible connection to Victor; the exact relationship and who directed Aryeh to town remain unconfirmed proposals. Do not depict a medal as a key or Victor as alive. Mr Gold's approved visual direction: enormous brown wild boar, dark pinstripe three-piece suit, dark red tie, gold watch, short ivory tusks, commanding presence. No white suit. No duplicate rhino (referee) or lion (protagonist).

## Narrative rules
Keep first chapter mostly a boxing adventure. Show a physical detail, an unexplained pause, or a contradiction rather than a confession. Never identify the disguised Kai in early player-facing text. Each clue is a fact or observation; theories are explicitly marked. Every chapter closes its own conflict; local cases can resolve without touching Victor. Optional exploration cannot block core progression. Missed clues remain recoverable, with replay or revisits. Avoid fake choices that secretly punish curiosity.

## Chapter 1 — The Dream (existing main sequence stays intact)
Arrival: bus timetable clue. Bruno encounter: subtle pause, photo near gym; he offers shelter because of resemblance, not knowledge. First Brick fight: existing scripted defeat. Gym delivery, night shadow, bag incident, apology: existing sequence, no exposition. Market theft: add moment of medal visible when Hazel recovers bag; do not reveal employer to player. Otto: old glove and unrelated missing trophy case; retain purchase. Dock fight: disguised Kai threatens Aryeh; black wrap with gold seam found after bout; do not identify owner. Advanced training: retain. Fair: matching medal outline, smooth edge; no conclusion. Return gym, morning preparation, rematch Brick: close chapter with victory earned through training, not revelation.
Optional routes: bus stop -> downtown -> bus stop (clock deduction); Otto -> market -> Otto (serial-number puzzle); docks -> cove -> docks (angler falsely accused, retired witness corroborates; contact for future harbour access). Main fragments: gym -> Otto; market -> fair; docks wrap. No mandatory order between unrelated chains.

## Chapter 2 — Junior League
Preserve existing Vix footwork, clean hands, skateboard, rooftops, stolen whistle, show-off, hustler, crowd circle and King Hyena progression. Integrate Nico (young streetwise fox, subject to roster collision check) with skateboard/whistle route: accused of missing delivery, cornered by older street bullies. Aryeh intervenes; follow a trace through old town, distinguish parcels by unique number, return evidence, protect Nico in a non-graphic confrontation. Nico becomes an information contact, not a follower required in every scene. Optional future gameplay: chase through rooftop checkpoints, visual parcel matching, safe alternate route via witness, existing league drills. Do not require side case to win league. Independent cases: downtown -> tech -> downtown (odometer test rig); neon -> market (two posters, twins; fix dialogue so different names are explained by separate careers); Nico tip at fair if chapter 1 medal comparison found. Final: win league, Nico provides first small observation only. No Victor identity, no revelation of Kai disguise.
Chapter 2 branch currently implements text-based deduction and proximity encounters, not full character rescues, chases or new combat scenes.

## Cast and districts (proposed placement, use existing district anchors; interiors require assets)
- Bruno / gym: coaching, trust, old history. Mack / gym: training and event staffing. Hazel / market: rumours and medal. Otto / market shop: ordinary equipment and repairs. Brick / gym: rival, possible respect. Rhino / arena: referee, do not duplicate.
- Nico / market, old town, rooftops: rescue in chapter 2; information and shortcuts later. His claims are imperfect.
- Sebastian / downtown: wealthy white tiger, chapter 3; sponsorship, venues, introductions. Must be earned via an independent conflict, not a blank cheque.
- Titan / tech: gorilla, chapter 4; elite equipment supplier, custom gear and training devices. Verify species availability before asset creation.
- Dante / neon and docks: black panther, chapter 5; underworld influence and access. Conditional ally, obligations matter.
- Shadow / fort or secluded hill: raven, later; rare dangerous contact, not routine quest solution. No player-facing identity before meeting.
- Kai Roo / fair, elite arena: public champion; secret wrongdoing. Wolf / market and streets: Kai's operative. Rourke crocodile / docks: Kai's muscle; professional respect may complicate loyalty.
- Rex / dome or elite gym: hyena coach who lured Kai from Bruno with wealth and publicity; verify distinction from existing King Hyena, different silhouette/name if needed.
- Mr Gold / downtown, VIP arena: boar, controls promotion, contracts and money; backs Kai while profitable. Silas / neon: snake, betting interests, not automatically loyal.

## Long arc (proposals, no fixed number of chapters)
3: Sebastian and independent promotion dispute. Player chooses contact route via Nico, Otto or sporting reputation; all reach same fair outcome with different costs. Close dispute and earn introduction.
4: Titan and counterfeit elite equipment case; inspect serials, compare gear, win qualification. Unlock professional equipment. A small historical photo may surface.
5: Dante and harbour ownership conflict; use angler or Nico for introduction; resolve a local access dispute and earn conditional support.
6: Rex and Gold block a league opportunity. Win a sporting challenge and negotiate alternative venue; rival coach's past is only partially revealed.
7: independent event organization, combining Mack, Sebastian, Titan and existing contacts. Allow fallback routes if contacts not earned.
8+: one major false conclusion about Bruno, disproved by contextual evidence; later truth about Victor's defeat of Kai and disappearance, with corroboration not a single convenient object. Aryeh's family connection remains an option pending approval. Victor never returns. Final confrontation is both sporting and moral.

## Implementation and QA gates
Current branch: data-driven clue graph, profile-local journal, bookmarks, notes, map handoff, chapter/step gating, four multiple-choice evidence checks, local case closure and Nico contact text. No 3D props, new NPC model, cutscenes, actual follow/chase minigames or new chapter bosses in this branch yet.
Before merge: rebase or reconcile with latest main; verify all targets on live city layout; confirm chapterOpen/doneOf calls against real save; test fresh/resumed profile, Hebrew/Russian/English, optional route and map navigation, missing targets, portrait/landscape iPhone safe areas, input locking, cancellation and repeated collections. Test chapter 1 full route and chapter 2 league from real saves. Do not mark chapter complete or publish until these pass.
