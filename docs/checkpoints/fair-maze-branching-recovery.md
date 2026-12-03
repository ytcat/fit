# Fair Hedge Maze branching

Base: DEV 2.20.9 (963ce5b). The existing 11 × 6 footprint, entrances, compass,
outside paths, night fill, oblique camera, 90-second limit, five-coin charge
and 15-coin prize are unchanged. Only the internal topology changes.

The baseline had 7 decision cells and a single route on each side of the
checkpoint. The replacement has 17 choices, 12 dead ends, and 4 cycles.
Two equally short approaches to the compass and three equally short return
routes exist; the compass area is still the only link between both sections.
The shortest lengths are 22 + 17 cell links (baseline 28 + 13), and physical
hedge segments fall from 56 to 52. No added render meshes or simulation work.

Run `node qa/free-walk-city/fair-maze-branching.cjs`. It floods the actual
eroded city collision floor in daylight and at night, verifies every exposed
opening and solid boundary against the authored topology (115 adjacencies),
and confirms that all 66 lanes and dead ends can be reached without turning
the physical hedge walls into shortcuts. It checks the exit remains
inaccessible from within the maze when removing the compass cell.
