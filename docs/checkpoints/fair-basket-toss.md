# Three Basket Toss

Independent skill game staged on verified 2.07 `89169b6e1b7234afdf2e4dc079e450f8f60fcd53`. Not connected to a paid entrance yet. No wallet, route, authored aerial scene, cache/version or published game changes.

Load `adventure/free-walk/fair-basket-game.css` and `fair-basket-game.js` with the existing Three.js r128 available. Mount on an attached, sized overlay parent:
```js
const game = window.FairBasketGame.open({parent, lang, onFinish, onExit});
```
Result is once per completed round: `{id:'basket-toss',won,score,throws}`. Score counts distinct baskets, up to three, within up to five throws. Early exit calls `onExit(null)` and does not report a result; after a completed round onExit repeats the terminal result for the caller's navigation only. `dispose()` silently and idempotently cleans up. Host owns pause/resume, explicit payment and skill reward accounting; neither callback is a debit/reward and onExit must not grant a second reward.

Pull backward in the scene to increase throw speed/arc, drag sideways to aim and release. The button throws using the current aim; keyboard arrows adjust, Space/Enter throw, Escape exits. Ball starts on a small brass cup. Underlying shot is computed from a deterministic gravity parabola. A descending ball must clear the angled lip radius and still be inside the tapered cup after dropping below the mouth. Rim impacts recoil and are not rewards; repeated retained balls don't duplicate score. Ribbons/three distinctive colors and a Roman badge identify the same baskets on the HUD and on the models. Daytime input is not tied to graphics refresh.

Art is book-style Midnight Fair: walnut board detail, canvas canopy, brass wall bays, mounted sockets and warm lights, realistic tapered woven round baskets with different distances/heights and visible cups, localized 3D sign. No external art or textures; repeated geometry/materials are instanced as shared draws, manual contact shadows, 1.5 max DPR and no continuous idle draw. Pregame at 393×852 uses 48 draw calls, 37,780 triangles and 6 textures. Marks and score remain HTML/readable. Exit cleans scene buffers/textures, disconnects resize, stops animation, disposes the isolated renderer and releases its WebGL context. Visibility pause shifts the airborne timeline instead of silently spending a ball while a tab is hidden. A lost renderer stops play without issuing an invisible result.

QA:
- `node qa/free-walk-city/fair-basket-physics.cjs`
- `node qa/free-walk-city/fair-basket-touch.cjs OUTPUT_DIRECTORY` (Chromium + Playwright) touches a genuine 3D board, aims at all three distances, tests duplicate/rim/floor behavior, win and loss callbacks, Hebrew RTL and Russian 852×393 landscape, and checks paused airborne timing in a controlled visibility fixture. Browser teardown is exercised across repeated starts/exits/disposals; no claim is made about the total memory of the host game on a physical device. Captures use 393×852 touch-config Chromium, not a physical iPhone. No user photos, tracks or screenshots are committed.
