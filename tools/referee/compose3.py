import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
base, src, out, wscale, cut, view = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5]), sys.argv[6]
b=np.array(Image.open(base).convert('RGB')).astype(int); gray=(b.max(-1)-b.min(-1)<28)&(b.mean(-1)>60)&(b.mean(-1)<215)
rows=gray.sum(1); hr=[y for y in range(0,300) if rows[y]>8]; top,chin=hr[0],hr[-1]
for y in range(hr[0],300):
    if rows[y]<=8 and y>top+40: chin=y; break
ys,xs=np.nonzero(gray[top:chin]); hb=(xs.min(),top,xs.max(),chin)
m0=np.zeros(gray.shape,bool); m0[:chin+2]=gray[:chin+2]; m0=ndimage.binary_dilation(ndimage.binary_closing(m0,iterations=3),iterations=3)
b[m0]=255
h=np.array(Image.open(src).convert('RGB')); m=h.min(-1)<225
m=ndimage.binary_opening(m,iterations=2); lab,n=ndimage.label(m); m=lab==np.argmax(np.bincount(lab.ravel())[1:])+1; m=ndimage.binary_fill_holes(m)
ys,xs=np.nonzero(m); m[int(ys.min()+(ys.max()-ys.min())*cut):]=False; ys,xs=np.nonzero(m)
c=h[ys.min():ys.max()+1, xs.min():xs.max()+1]; cm=m[ys.min():ys.max()+1, xs.min():xs.max()+1]
hw=hb[2]-hb[0]; sc=hw*wscale/c.shape[1] if view=='front' else wscale/c.shape[0]; W,H=int(c.shape[1]*sc),int(c.shape[0]*sc)
hi=Image.fromarray(c).resize((W,H),Image.LANCZOS); hm=Image.fromarray((cm*255).astype(np.uint8)).resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
o=Image.fromarray(b.astype(np.uint8)); cx=(hb[0]+hb[2])//2
x0=cx-W//2 if view=='front' else int(sys.argv[7])
o.paste(hi,(x0,chin+10-H),hm)
if view=='front':
    from PIL import ImageDraw
    d=ImageDraw.Draw(o); y=chin+16; d.polygon([(cx,y),(cx-15,y-8),(cx-15,y+8)],fill=(12,12,12)); d.polygon([(cx,y),(cx+15,y-8),(cx+15,y+8)],fill=(12,12,12)); d.ellipse((cx-4,y-4,cx+4,y+4),fill=(5,5,5))
o.save(out); print(hb, chin, W, H)
