"""Close a modelled hand in place (render-only poses for the concept sheet): each digit turns about its knuckle hinges, the
distal joint first, so the two fingers and the thumb curl toward the palm independently."""
import numpy as np, math
def rot(P, c, ax, th):
    ax = ax / np.linalg.norm(ax); Q = P - c; cos, sin = math.cos(th), math.sin(th)
    return c + Q * cos + np.cross(ax, Q) * sin + np.outer(Q @ ax, ax) * (1 - cos)
def curl(V, frame, L=1.0, fingers=(.6, .7, .5), thumb=(.5, .4), sel=None):
    """V: (n,3) verts of the body; frame: wrist, axis, thumb side, back normal; angles in radians per joint (knuckle .. tip)."""
    w, Aa, Tt, Nn = frame; Q = V - w; a = Q @ Aa / L; t = Q @ Tt / L; n = Q @ Nn / L
    hand = (np.linalg.norm(Q, axis=1) < .17 * L) & (a > -.03) if sel is None else sel
    sgn = 1. if np.cross(Tt, Aa) @ -Nn > 0 else -1.      # positive angle = toward the palm
    V = V.copy()
    finger = hand & (a > .056) & (np.abs(t) < .03)
    for a0, th in reversed(list(zip((.062, .081, .093), fingers))):
        m = finger & (a > a0); V[m] = rot(V[m], w + L * Aa * a0 - L * Nn * .002, Tt, sgn * th)
    th_ = hand & (t > .014) & (a < .06) & (a > .0)
    for a0, th in reversed(list(zip((.026, .036), thumb))):
        m = th_ & (a > a0); piv = w + L * (Aa * a0 + Tt * (.022 + (a0 - .025) * .7))
        V[m] = rot(V[m], piv, Aa * .6 + Tt * .8, -sgn * th)    # the thumb folds across the palm
    return V
