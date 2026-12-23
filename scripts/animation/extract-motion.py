#!/usr/bin/env python3
"""Body movement from a one-person video -> the JSON that combos/ref-player.js plays.
Usage: extract-motion.py VIDEO POSE_MODEL.task OUT.json
Needs mediapipe, opencv-python-headless, libEGL/libGLES; model: pose_landmarker_heavy.
Only extract from footage whose owner allows it. Depth from one camera is estimated."""
import sys, json
import cv2, numpy as np, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions

video, model, out = sys.argv[1:4]
cap = cv2.VideoCapture(video)
fps = cap.get(cv2.CAP_PROP_FPS) or 30
detector = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=model), running_mode=vision.RunningMode.VIDEO))
world, pixels, last = [], [], -1
while True:
    ok, frame = cap.read()
    if not ok:
        break
    last = max(int(cap.get(cv2.CAP_PROP_POS_MSEC)), last + 1)
    found = detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,
        data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB).copy()), last)
    if not found.pose_world_landmarks:
        sys.exit(f'No person found in frame {len(world)}')
    world.append([[p.x, p.y, p.z] for p in found.pose_world_landmarks[0]])
    pixels.append([[p.x * frame.shape[1], p.y * frame.shape[0]] for p in found.pose_landmarks[0]])

def smooth(a):  # 5-frame quadratic filter: removes jitter, keeps punch peaks
    k = np.array([-3, 12, 17, 12, -3]) / 35
    pad = np.concatenate([a[:1]] * 2 + [a] + [a[-1:]] * 2)
    return sum(k[i] * pad[i:i + len(a)] for i in range(5))

W = smooth(np.array(world)) * -1  # y up, z toward the camera, x mirrored like the fighter root
P = smooth(np.array(pixels))
torso = lambda a: np.median(np.linalg.norm(a[:, [11, 12]].mean(1) - a[:, [23, 24]].mean(1), axis=1))
hips = P[:, [23, 24], 0].mean(1)
travel = -(hips - hips[0]) * torso(W) / torso(P)  # sideways travel only; depth travel is unknown
json.dump({'fps': fps, 'w': W.round(4).tolist(), 'travel': travel.round(4).tolist()}, open(out, 'w'))
print(len(W), 'frames')
