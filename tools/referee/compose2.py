import numpy as np, sys, os
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
view, src, out, wscale = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
body=np.array(Image.open(f''+os.environ.get('WD','work/referee/')+f'g_{view}.png').convert('RGB')).copy()
nb=body.min(-1)<235; rows=nb.sum(1); top=int(np.nonzero(rows)[0][0]); sh=next(y for y in range(top+10,500) if rows[y]<12)
ys,xs=np.nonzero(nb[:sh]); hb=(xs.min(),ys.min(),xs.max(),ys.max()); body[:sh-4]=255
h=np.array(Image.open(src).convert('RGB')); m=h.min(-1)<225
m=ndimage.binary_opening(m,iterations=2); lab,n=ndimage.label(m); m=lab==np.argmax(np.bincount(lab.ravel())[1:])+1; m=ndimage.binary_fill_holes(m)
ys,xs=np.nonzero(m); cut=float(sys.argv[5]) if len(sys.argv)>5 else 1.0; m[int(ys.min()+(ys.max()-ys.min())*cut):]=False; ys,xs=np.nonzero(m); c=h[ys.min():ys.max()+1, xs.min():xs.max()+1]; cm=m[ys.min():ys.max()+1, xs.min():xs.max()+1]
hw=hb[2]-hb[0]; sc=hw*wscale/c.shape[1]; W,H=int(c.shape[1]*sc),int(c.shape[0]*sc)
hi=Image.fromarray(c).resize((W,H),Image.LANCZOS); hm=Image.fromarray((cm*255).astype(np.uint8)).resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
o=Image.fromarray(body); cx=(hb[0]+hb[2])//2; x0=cx-W//2 if view!='right' else cx-int(W*.35)
o.paste(hi,(x0,sh+14-H),hm)
if view=='front':
    d=ImageDraw.Draw(o); y=sh+18; d.polygon([(cx,y),(cx-14,y-7),(cx-14,y+7)],fill=(15,15,15)); d.polygon([(cx,y),(cx+14,y-7),(cx+14,y+7)],fill=(15,15,15)); d.ellipse((cx-4,y-4,cx+4,y+4),fill=(10,10,10))
o.save(out); print(view, hb, sh, W, H)
