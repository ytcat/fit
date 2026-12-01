# Chapter One: Otto and the gym return

- Morning gym: Bruno asks Lion to check the price only and explains that business has been slow.
- The market keeps Fang’s attempted theft separate from Lion walking across to block him. Hazel receives her bag back; Otto witnesses this and invites Lion to visit his shop without knowing what Lion needs.
- Otto’s in-engine conversation uses the approved HE script and matching EN/RU captions. The sale still costs 90 coins; the market wallet reward, purchase confirmation and persistent heavy-bag inventory are unchanged. Lion still carries it out on his shoulder.
- The new bag is staged on Lion’s shoulder in the gym, lowered and fastened by Lion and Mack, with Bruno watching. Dialogue stops for individual taps, but the placement and the physical bag test run in real time. Mack does not reveal Fang’s association with Kai.
- `dream_mitts_intro` is a distinct connector to the rabbit’s mitts session after the two-sided bag drill. `dream_offer` is the separate option to fight Rourke after the mitts, before the trip to the Docks.
- Scenery, player state, existing avatar rigs and three-language support are retained. No generated voiceover or fourth locale. Status: candidate only; not published.

Verification: 6/6 focused script/economy/pose/contact/adapter checks passed via `GOTR_GYM_SCRIPT_ONLY=1 GOTR_MARKET_SCRIPT_ONLY=1 node --test tests/{dream-market-films,dream-gym-return,bag-duo,otto-civilian-lifecycle,kai-story-approach}.test.cjs`. The two complete software-WebGL browser runs had not reached playback during the available QA window and were stopped. The lower-quality 393×852 capture via `qa/films-11-12/otto-gym-review.cjs` crashed during browser startup under concurrent QA; no phone visual or full playthrough pass recorded. Retry the capture and the regular real-touch tests sequentially once browser capacity is available.
