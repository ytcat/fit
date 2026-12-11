# Chapter One journal opening · DEV 2.22.37
The player approved the revised one-direction book-opening review on 2026-12-11 at 20:06 Israel time. This is the agreed journal design only, on the existing Chapter One release branch; do not include a new playable Aryeh or Rhino model.
- Real city button below the logo. The only visible title is in the leather, localized to Journal / יומן / Дневник. The accessible control name remains localized separately.
- 1.44 s uninterrupted enlargement and 24° → 0° rotation, followed by a physical Blender hinge opening (0.68 s, 13 poses) and a brief crossfade to the interactive page.
- Swipe pagination, clue storage, map actions, skill-safe Skip and the game save are unchanged. Reduced motion and asset failure still open the proper page. The preview is not a public release.
- Run `node qa/approved-city/chapter-one-journal-native.cjs` with Playwright and all normal exact-commit release gates. Use disposable test profiles. The approval review media is in the owner's private journal-one-motion preview.
