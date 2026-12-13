# Movement library

One recorded human movement, cut once, plays on any character body type. A new outfit or a new scene needs no new movement work.

1. `extract.py <skeleton.glb> <out.npz>`: a motion-capture recording to neutral form (22 joint positions, 30 frames a second).
2. `sheet.py in.npz out.jpg [t0 t1] [step]`: stick-figure sheet to find the part you want.
3. `clip.py in.npz clips/<name>.npz --t0 --t1 [--loop] [--reverse] [--mirror]`: cut one movement. A loop is closed and its travel removed; a one-shot keeps its steps.
4. `retarget.py -- character.blend characters/<type>.json out.blend clips/a.npz:ActionName ...`: put clips on a character. Prints foot slip, sole lift and leg stretch per clip and writes `out.motion.json`.

`characters/<type>.json` is the whole description of a body type: bone names, foot spacing, sole outline, toe turn-out, arm clearance, which action gives the finger pose. A character of the same type with other clothes uses the same file.

In the game (Fang today): clips named `Move_*` in the character's model file are played by a film key `act: 'move:<name>'` (`adventure/story/fang-model.js`). The film moves the actor along the clip's own travel; `moveAt` on the scene can pin a hand to a place at a moment (a grab). What he holds follows the recorded hand.

Always judge a clip as video (`tools/wolf/walkvid.py`), never from single pictures.

Sources: 100STYLE (Ian Mason, CC BY 4.0). CMU Graphics Lab Motion Capture Database: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
