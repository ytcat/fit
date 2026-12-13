# Movement library

One recorded human movement, cut once, plays on any character body type. A new outfit or a new scene needs no new movement work.

1. `extract.py <skeleton.glb> <out.npz>`: a motion-capture recording to neutral form (22 joint positions plus the turn of the head and of each hand, 30 frames a second).
2. `sheet.py in.npz out.jpg [t0 t1] [step]`: stick-figure sheet to find the part you want.
3. `clip.py in.npz clips/<name>.npz --t0 --t1 [--loop] [--reverse] [--mirror]`: cut one movement. A loop is closed and its travel removed; a one-shot keeps its steps.
4. `retarget.py -- character.blend characters/<type>.json out.blend clips/a.npz:ActionName ...`: put clips on a character. Prints foot slip, sole lift and leg stretch per clip and writes `out.motion.json`.

5. `join.py a.npz b.npz out.npz --a0 --a1 --b0 --b1 --blend`: two movements as one take. The second is moved to where the first stands and cross-faded (used for `jacket_throw`: take the jacket off, then throw it down).

Clips added 2026-12-13: `run_plain` (CMU 16_55, a plain run with the arms close to the body; replaces the Heavyset run, which carried the arms wide) and `jacket_throw` (CMU 56_02 take-off joined to the throw). `snatch` and `throw_down` use the performer's own hand (no mirror), so the grab, the carry and the throw are the same hand.

`characters/<type>.json` is the whole description of a body type: bone names, foot spacing, sole outline, toe turn-out, arm clearance, which action gives the finger pose. A character of the same type with other clothes uses the same file.

In the game (Fang today): clips named `Move_*` in the character's model file are played by a film key `act: 'move:<name>'` (`adventure/story/fang-model.js`). The film moves the actor along the clip's own travel; `moveAt` on the scene can pin a hand to a place at a moment (a grab). What he holds follows the recorded hand.

Always judge a clip as video (`tools/wolf/walkvid.py`), never from single pictures.

Sources: 100STYLE (Ian Mason, CC BY 4.0). CMU Graphics Lab Motion Capture Database: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."

## Hands

A clip keeps each hand's turn from the performer's rest pose (`W`). `retarget.py` applies it relative to the forearm, so a character whose arm sits further from the body keeps a straight wrist. Per character: `wrist_bend_max`, `wrist_twist_max` (degrees) and the `hand`, `fingers`, `thumb` bones. Fingers are not recorded; `hands_from` names an action that poses them.

## Playing a clip in the game

The clips are 30 frames a second. The Blender glTF export writes key times at the scene rate, so a player must time a clip by its frame count, not by the file's duration.

## Hazel clips

Clips for Mrs. Hazel, a market woman. All are CMU recordings. Only `lady_tug` is mirrored. Times are seconds in the source take.

| Clip | Source | Seconds | What it shows |
| --- | --- | --- | --- |
| `lady_idle` | CMU 113_21 | 3.00 to 7.73 | Calm stance with one slow weight shift. Saved as a one-shot whose two ends match (1.6 cm), because `clip.py --loop` only finds walk cycles. Play it on repeat. |
| `lady_walk` | CMU 120_19 | 4 to 11, loop | Slow upright walk, arms close, 0.58 m/s. The steps are normal length. 100STYLE Old_FW was too stooped and slow. |
| `lady_talk_a` | CMU 18_08 | 11.5 to 14.6 | From rest, the hands meet in front and open wide, palms up, then drop. Feet planted. |
| `lady_talk_b` | CMU 80_48 | 2.5 to 6.1 | Arguing. A right-hand jab forward, then a right-hand toss by the head. Ends with the torso turned about 40 degrees. |
| `lady_call` | CMU 143_25 | 0.2 to 2.3 joined to 4.65 to 5.4 | The left hand goes up and waves, then drops to rest. Joined because the take waves for 4 s. The drop is the 0.3 s blend. |
| `lady_handover` | CMU 80_06 | 9.0 to 11.6 | Paying. The right hand reaches forward and comes back. Starts and ends with both hands holding a wallet at the chest. |
| `lady_startle` | CMU 76_03 | 0.55 to 2.0, joined to `lady_idle` 0 to 0.9 | From rest, a recoil back and to the side with both hands up, then she settles to rest. The settle is a 0.35 s blend, and the feet draw together in it. |
| `lady_guarded` | CMU 80_06 | 11.8 to 14.6 | The head turns over the shoulder while the right hand goes to the back pocket, then she settles to rest. Starts with both hands at the chest. |
| `lady_tug` | CMU 19_03 mirrored, 0.7 to 2.45, joined to CMU 113_01 5.05 to 6.3 | Her left arm is pulled out to her left. She braces with a wide stance, leans away and is dragged a step to her left-front. Then the pull lets go in a 0.15 s blend, she backs off two steps and stands. The backing-off is a calm backward walk, not a flailing stumble. |
| `lady_offer` | CMU 80_27, 1.8 to 4.3, joined to `lady_idle` 0 to 0.7 | From rest, the right hand picks something up at waist height, raises it forward to chest height and holds it about 0.5 s. The left hand comes forward at belly height too. The return to rest is the 0.4 s blend. |
| `lady_reach_after` | `lady_idle` 0 to 0.5, CMU 23_04 0 to 1.55, then `lady_idle` 0 to 0.6 | From rest, a step forward with the right arm reaching out at shoulder height, held about 0.6 s while the body turns about 30 degrees, then the arm drops to rest. The drop is the 0.35 s blend. |
