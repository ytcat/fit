# Joining Chapter 2 with main 2.22.64: what was decided where

Dec 25, 2026. Branch `join/chapter2-on-main`. "Main" is 2.22.64 with the Chapter 1 fixes; "Chapter 2" is the review branch with Chapter 2 and the speed work. The rule: no Chapter 1 fix is lost; where both fixed the same thing, main's way stays. Not released, not played in a browser yet.

## Places git reported
| Place | Main did | Chapter 2 did | Kept | Why |
| --- | --- | --- | --- | --- |
| `city-mystery.js`, entering the city | Restores the first clue (the letter) if its save failed, and tries failed saves again | Shows a small note when the story adds a clue by itself | Both; the note is shown for the bag clue only | Main wants the letter to come back quietly |
| `city-mystery.js`, exported functions | `arrivalStoryClue` | `storedFound` (for the clue book outside the city) | Both | Different users |
| `gloryland-map.js`, building the map | Frees the graphics memory of repeated objects | Paints the house fronts in small pieces, so the page does not stop | Both | Different problems |
| `oldtown.js`, Otto's counter | The counter stays open and locked until the purchase is saved; a second tap or another player changes nothing | The same counter also sells the league kit, free in the test version | Main's lock around both purchases | The kit is a purchase too |
| `oldtown.js`, start of a mini-game | A bag drill whose film fails brings its card back | Easier rounds after failed tries, the parcel puzzle | Both | Different cases |
| `oldtown.js`, exported functions | `resumeFreshArrival` | The Chapter 2 entries | Both | Different users |
| `dream-scenes.js`, end of a film | Sets the way back for the bus arrival before memory is freed | Lets characters nobody needs leave memory | Main's step first, then the freeing | The order protects the arrival |
| `story-scenes.js`, play again | No restart while the result is being saved | New puzzle each try, easier rounds, practice round | Chapter 2's restart with main's lock | One result, one save |
| `story-scenes.js`, buttons | Remembers the restart button to lock it | Hint line, practice buttons | Both | Different parts |
| `story-scenes.js`, result | Locks the screen until the save is done | Easier-round limit and advice after a failed try | Both | Different parts |
| `career-interface.js`, start | Remembers the newest training session | Repeats a refused save | Both | Different parts |
| `fight-corner.js`, end of a bout | Frees each towel surface and picture once | Freed them, and forgot the seconds | Main's freeing, plus forgetting the seconds | Main's covers a bout that never had a rest |
| `gym-details.js`, words on the ring floor | `releaseRing` | A second way to stop the same leak | Main's; the other one is removed, also from `fight-arena.js` | Same fix twice |
| `index.html`, coming back after an interruption | The bus arrival also counts when the phone restores the tab as a new page | A page that died in play counts as an interruption | Both | Different cases |
| `index.html`, `offline-manifest.json`, version marks | New marks for its files | New marks for its files | Every file of both sides, same order; `20261225X1` for files both sides changed | The browser must not keep an old copy |

## Clashes git did not report
| Place | Problem | Solution |
| --- | --- | --- |
| `game-shell.js`, start of the page | The restart helper took a restored tab for a closed one and dropped main's way back to the bus arrival | The bus arrival goes first in that case. After three deaths in a row at one place the menu still comes |
| `story-scenes.js`, the × button | Main locked only the restart. Leaving during the save gave the story a result that was not saved yet | × now waits for the save, then leaves |
| `oldtown.js`, parcel puzzle and Chapter 2 mini-games | A result could go to another player if the player was changed meanwhile | Same owner check as in main |
| `oldtown.js`, Night Shadow that cannot start | Main's new retry ran before Chapter 2's, and the card that came back had no Back button | The card says the start failed, so Back is there |
| `adventure-ui.js`, `free-walk.js`, `story-sets.js` | They ask for the map file with their own version mark; it differed from the one in `index.html` | One mark, `20261225X1` |
| `city-mystery.js`, note about a new clue | It used a different clock from main's repeated save | Same clock |
| `scripts/build_offline_manifest.py`, `offline-worker.js` | The offline copy still has main's version name although its contents changed | Left as it is, because four files must change together at a release. **Give a new version number when this goes public**, or phones keep the old copy |

## One difference to know about
After the film before Night Shadow, Chapter 2's branch shows one card that says what the coach will call; the drill starts on a tap. On main it starts at once. The card stays. Main's fix (a film that fails brings its card back, and a failed start can be tried again) works with it.

## Tests of main that needed new helpers
`boss-verdict-source`, `minigame-restart-result` and `night-shadow-film-failure` run pieces of the game code outside the game. Those pieces now use functions from Chapter 2, so the tests were given them. No check was removed; two were added: × during the save, and the card before Night Shadow.
