"""col.png -> col_sharp.png: sharpen + greener, less faded skin. Also grades the fist skin tile."""
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np, os
W='/home/user/alligator/ai/work/'
GS=float(os.environ.get('GS',1.0))
def grade(rgb):
    a=rgb.astype(np.float32)/255; mx=a.max(-1); mn=a.min(-1); d=mx-mn; S=d/np.maximum(mx,1e-5); V=mx
    r,g,b=a[...,0],a[...,1],a[...,2]; dd=np.maximum(d,1e-5)
    H=np.where(mx==r,((g-b)/dd)%6,np.where(mx==g,(b-r)/dd+2,(r-g)/dd+4))*60
    sm=lambda e0,e1,x: np.clip((x-e0)/(e1-e0),0,1)
    olive=sm(48,62,H)*(1-sm(140,170,H))*sm(.05,.14,S)          # yellow-green skin; greys (wraps, joggers) and tan belly excluded
    tan=sm(20,34,H)*(1-sm(48,62,H))*sm(.12,.22,S)
    H2=H+olive*22*GS; S2=np.clip(S*(1+olive*.75*GS+tan*.22*GS)+olive*.05*GS,0,1); V2=np.clip(V*(1+olive*.04),0,1)
    h=(H2%360)/60; i=np.floor(h).astype(int); f=h-i; p=V2*(1-S2); q=V2*(1-S2*f); t=V2*(1-S2*(1-f))
    out=np.zeros_like(a)
    for k,(R,G,B) in enumerate(((V2,t,p),(q,V2,p),(p,V2,t),(p,q,V2),(t,p,V2),(V2,p,q))):
        m=i==k; out[m]=np.stack([R,G,B],-1)[m]
    return (np.clip(out,0,1)*255).astype(np.uint8)
im=Image.open(W+'col.png').convert('RGB').filter(ImageFilter.UnsharpMask(radius=2.2,percent=110,threshold=2))
im=ImageEnhance.Contrast(im).enhance(1.10)
Image.fromarray(grade(np.asarray(im))).save(W+'col_sharp.png')
if not os.path.exists(W+'hand_skin_base.png'): Image.open(W+'hand_skin.png').save(W+'hand_skin_base.png')
Image.fromarray(grade(np.asarray(Image.open(W+'hand_skin_base.png').convert('RGB')))).save(W+'hand_skin.png')
