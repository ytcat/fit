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

Clips for Mrs. Hazel, a market woman. All are CMU recordings, none mirrored. Times are seconds in the source take.

| Clip | Source | Seconds | What it shows |
| --- | --- | --- | --- |
| `lady_idle` | CMU 113_21 | 3.00 to 7.73 | Calm stance with one slow weight shift. Saved as a one-shot whose two ends match (1.6 cm), because `clip.py --loop` only finds walk cycles. Play it on repeat. |
| `lady_walk` | CMU 120_19 | 4 to 11, loop | Slow upright walk, arms close, 0.58 m/s. The steps are normal length. 100STYLE Old_FW was too stooped and slow. |
| `lady_talk_a` | CMU 18_08 | 11.5 to 14.6 | From rest, the hands meet in front and open wide, palms up, then drop. Feet planted. |
| `lady_talk_b` | CMU 80_48 | 2.5 to 6.1 | Arguing. A right-hand jab forward, then a right-hand toss by the head. Ends with the torso turned about 40 degrees. |
| `lady_call` | CMU 143_25 | 0.2 to 2.3 joined to 4.65 to 5.4 | The left hand goes up and waves, then drops to rest. Joined because the take waves for 4 s. The drop is the 0.3 s blend. |
| `lady_handover` | CMU 80_06 | 9.0 to 11.6 | Paying. The right hand reaches forward and comes back. Starts and ends with both hands holding a wallet at the chest. |
| `lady_startle` | CMU 76_03 | 0.55 to 2.0 | From rest, a recoil back and to the side with both hands up. Ends hands up, mid-step. Blend into idle after it. |
| `lady_guarded` | CMU 80_06 | 11.8 to 14.6 | The head turns over the shoulder while the right hand goes to the back pocket, then she settles to rest. Starts with both hands at the chest. |

No honest source was found for `lady_offer`, `lady_tug` or `lady_reach_after`.
