# Otto Boxing Shop

Use **Shop** in the Adventure header to enter directly, or walk to the red door at the east end of Market Row is the equipment shop entrance. Approach the door in Adventure and tap **Enter Otto Boxing Shop** (or press **F**). Both entries open the same stock in Otto's existing story interior, with a short localized greeting and **Skip**. **Back to the street**, Close, or Escape return to the same spot, with the route still intact. This is a fitting-room/store interaction, not a freely walkable room or a replacement for the Chapter 1 heavy-bag scene.

| Featured gear | Slot | Coins |
| --- | --- | ---: |
| Oxblood gloves | Gloves | 36 |
| Navy racing stripe belt | Belt | 25 |

The existing shop and player account own every purchase. Buy and Equip remain separate actions; equipped gear carries into Adventure bouts and the normal Shop can re-equip owned items. There is no second wallet or combat-stat bonus. Both featured items are from the 2.04 stock, so their purchases also survive the 2.04 rollback. Development builds still follow the existing free-grant rule.

Canonical doorway is `town.targets.otto` (world metres, already snapped to the walk grid), built from Market `(u=44,w=4.2)` and then offset by `(x=.9,z=1.5)` in the facade's local frame. Do not create a second map location for the equipment outlet; it shares Otto's story doorway.

Run the focused browser scenario with `node qa/free-walk-city/otto-boxing-shop.cjs` and ledger regression with `node --test tests/game-domain.test.cjs`. The browser test uses a phone-sized viewport and paid catalogue, issues game-coin purchases and equips through the store menu, and checks Adventure ring material and return position.
