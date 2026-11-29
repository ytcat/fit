"""Make matching portrait screenshots and compare same gameplay frame across scripts."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw
import numpy as np

root = Path(sys.argv[1])
venues = ("street", "docks", "underground")
report = {}
for venue in venues:
    reports = [json.loads((root/folder/(venue+".json")).read_text())["shots"] for folder in ("before", "after")]
    labels = [q["stage"] for q in reports[0]]
    assert labels == [q["stage"] for q in reports[1]]
    board = Image.new("RGB",(196*len(labels),452*2),"#172234")
    changes = []
    for i,(old,new) in enumerate(zip(*reports)):
        # The simulated actors, scripted finish and frame numbers are held fixed.
        for key in ("frame", "phase", "mode", "outcome"): assert old[key]==new[key], (venue,key)
        assert abs(old["clock"]-new["clock"])<1e-9, (venue,new["stage"],"clock")
        for fighter in new["subjects"]:
            assert np.linalg.norm(np.array(old["subjects"][fighter]["body"])-new["subjects"][fighter]["body"])<1e-3, (venue,fighter,"pose")
        for j, (label, folder, q) in enumerate(zip(("Old camera","New camera"),("before","after"),(old,new))):
            caption = f'{label} / {q["stage"]}'
            im=Image.open(root/folder/(venue+"-"+q["stage"]+".png")).convert("RGB")
            assert im.size==(393,852)
            board.paste(im.resize((196,426), Image.Resampling.BILINEAR),(i*196,j*452+25))
            ImageDraw.Draw(board).text((i*196+5,j*452+6),caption,fill="white")
        changes.append({"stage":new["stage"],"old_inside":old["inside"],"new_inside":new["inside"],
                        "old_subjects_in_frame":old["bothInFrame"],"new_subjects_in_frame":new["bothInFrame"]})
    assert all(x["new_inside"] and x["new_subjects_in_frame"] for x in changes), venue
    old_out = [x["stage"] for x in changes if not x["old_inside"]]
    assert old_out == (["orbit", "ko-settled"] if venue == "underground" else ["ko-settled"]), (venue, old_out)
    board.save(root/(venue+"-comparison.jpg"),quality=94)
    report[venue] = changes
print(json.dumps(report,indent=2))
