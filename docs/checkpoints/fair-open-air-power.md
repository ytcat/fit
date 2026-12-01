# Fair: open-air machines and unique attractions
Private checkpoint based on the staged 2.16.3 tree `bd532c5a01f421e0f54706b780188832ad459afc`. No release from this branch.

| World object | Canonical physical station | Entry |
|---|---|---|
| Ring Toss | 1 | Decorative only. No charge prompt. |
| Duck Targets | 2 | Original counter booth, one existing playable entry. Removed duplicate 8. |
| Three Basket Toss | 3 | Original counter booth, one existing playable entry. Removed duplicate 7. |
| Boxing / Midnight Bell | 4 | One existing playable entry, freestanding cabinet and turquoise ring. |
| High Striker | 5 | One existing playable entry, freestanding hammer tower and amber ring. Removed duplicate 9. |
| Duplicate Ring Toss | Former 6 | Removed; no duplicate signs, collision or staff. |

The operating hedge maze remains one game with a separate physical exit; the exit is not a paid station. Ferris wheel, carousel, drop tower, haunted house, bumper cars and three distinct colored big-top structures are unchanged (decorative, no new tickets). The four retired stands were duplicate shells, not additional game IDs. Removing them does not remove a game. Night staffing, gameplay, earned-coin terms, same-pose return and cross-tab reservation are unchanged. Original map uses the untouched nine-stand authored aerial illustration, not street geometry.

Verification: `node qa/free-walk-city/fair-booth-presence.cjs` checks canonical rows, clearance, independent entry points, and real day/night staffing. `node qa/free-walk-city/fair-booth-presence-render.cjs <output> bd532c5` captures matched 393×852 WebGL images for the aisle and stations plus HE/RU signs. `node qa/free-walk-city/fair-arcade-native.cjs` operates existing native touch games and wallet. During integration rotate the three city-map load keys, Fair arcade entry key and offline manifests.
