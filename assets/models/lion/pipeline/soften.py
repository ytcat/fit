# exec'd by rig.py after decimation: relax muscle definition below the head. needs me, SOFT_Z (top of the softened zone)
_co = np.array([v.co[:] for v in me.vertices]); _ed = np.array([e.vertices[:] for e in me.edges])
_w = np.clip((SOFT_Z - _co[:, 2]) / 0.08, 0, 1); _w = (_w * _w * (3 - 2 * _w))[:, None]
_P = _co.copy()
for _ in range(SOFT_IT):
    _acc = np.zeros_like(_P); _cnt = np.zeros(len(_P)); np.add.at(_acc, _ed[:, 0], _P[_ed[:, 1]]); np.add.at(_acc, _ed[:, 1], _P[_ed[:, 0]]); np.add.at(_cnt, _ed[:, 0], 1); np.add.at(_cnt, _ed[:, 1], 1)
    _P = _P + 0.5 * _w * (_acc / np.maximum(_cnt, 1)[:, None] - _P)
me.update(); _n = np.array([v.normal[:] for v in me.vertices])
_P = _P + _n * 0.0015 * _w                      # give back the volume the relaxation takes
for i, v in enumerate(me.vertices):
    v.co = Vector(_P[i])
me.update(); print('softened body, mean move mm', float(np.linalg.norm(_P - _co, axis=1).mean() * 1000))
