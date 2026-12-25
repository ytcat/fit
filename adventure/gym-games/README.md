# Chapter 1 mini-games, rebuilt

`GymGames.play(id, options)` (gym-games.js) runs one of them in place of the old training step; `adventure/oldtown.js` calls it in `launch()` through `gymGame()`. `GymGames.off = true` brings the old steps back.

| Step | Game | File |
|---|---|---|
| night_shadow | The shadow: he boxes his own shadow, until it fights back | shadow.js |
| night_bag | The last link: an old heavy bag that fights back, on a chain that won't last | last-link.js |
| fight_prep | Bruno's mitts: Bruno holds the mitts, then Brick takes them | mitts.js |
| morning_prep | The morning run: behind Bruno's bicycle through the waking market | morning.js |

Controls: the four punch buttons of every fight, and a swipe anywhere to get away (left, right), duck (down) and guard (up, held). The run is swipes only: aside, up to jump, down to duck. No joystick. Keyboard: arrows, J, H, K, L.

Saves and rewards are unchanged: a game answers with the old step's own measure (`measured`), so stars and coins come from `adventure-progress.js` as before.

Nothing loads before a game is opened; everything is given back afterwards (renderer state, textures, geometries, sounds).

Shared parts: pad.js, arms.json (his gloved arms), sounds.json, room/ (Bruno's gym, evening and night), cast/ (Bruno and Brick).

Licences: code, room, mitts, bag and shadows are the project's own; bodies MakeHuman CC0 with own work; heads of Bruno and Brick TRELLIS.2 (MIT); four sound files CC0 from the game; three.js MIT.
