# Town pedestrians on the final pavement grid

Base: published DEV 2.22.37 merge `2d801c4a56696b4341c004613ccc28f918714bea`. Private candidate only; no visual assets, actor designs, arena atlases, story, save, or public release changed.

Before: block perimeters were accepted with over 93% allowed samples. Bins and the angler reserved grid cells only after those routes were chosen. An invalid sidestep reverted to the unchecked route centre, using fallback land height on blocked cells. Native Adventure → Continue on 393×852 touch Chromium; 135 blocked positions in 8,985 live City pedestrian samples over 45 simulated seconds, 10 active pedestrians.

Candidate: retain full legal loops; on a partial loop use safe continuous sections at least five metres long. Crossings are checked against each cell of the final terrain grid, including sidesteps; retain a safe position if a target is unreachable. Constrain sideways correction to avoid instantaneous displacement and pick new pedestrians only beyond the intended spawn distance. Existing procedural low-tier and decoded-atlas lifecycle/fallback are untouched.

Test: `NODE_PATH=/path/to/node_modules GOTR_CHROMIUM_EXECUTABLE=/path/to/chromium node qa/town-crew/pavement-native.cjs`. Uses native touch and actual City geometry, then advances the actual Town simulation in fixed steps. Skips one-pixel renderer warm-up only and limits software rendering frequency. Not physical Safari or a complete story run.
