"""Paint whiskers out of a town picture before the 3D shape is made (the shape model turns fine whiskers into straw tufts).
unwhisker.py in.png out.png x0 y0 x1 y1 - inside the box (fractions of the picture), thin lines lighter than the fur around them and thin
lines darker than the white background are inpainted from their surroundings."""
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]; x0, y0, x1, y1 = map(float, sys.argv[3:7])
im = cv2.imread(src); H, W = im.shape[:2]; bx = (int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H))
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
top = cv2.morphologyEx(g, cv2.MORPH_TOPHAT, k); black = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, k)
bg = cv2.morphologyEx(g, cv2.MORPH_CLOSE, k) > 200   # white background around a dark thin line
m = ((top > 22) | ((black > 14) & bg)).astype(np.uint8); box = np.zeros_like(m); box[bx[1]:bx[3], bx[0]:bx[2]] = 1; m &= box
m = cv2.dilate(m, np.ones((3, 3), np.uint8))
if len(sys.argv) > 10: nx0, ny0, nx1, ny1 = map(float, sys.argv[7:11]); m[int(ny0 * H):int(ny1 * H), int(nx0 * W):int(nx1 * W)] = 0   # keep the nose
print('mask px', int(m.sum()))
solid = cv2.morphologyEx((g < 246).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))).astype(bool)  # the figure without thin lines
onbg = m.astype(bool) & ~solid   # over the backdrop: backdrop colour
fur = m.astype(bool) & ~onbg
res = cv2.inpaint(im, fur.astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA); res[onbg] = np.median(im[bg & (g > 200)], axis=0)
cv2.imwrite(out, res)
