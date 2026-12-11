import numpy as np, sys
from PIL import Image, ImageDraw
S='/tmp/claude-0/s/334950749960/scratchpad'
def nonwhite(a): return (a[...,:3].min(-1)<235)
def bbox(m):
    ys,xs=np.nonzero(m); return xs.min(),ys.min(),xs.max(),ys.max()
for view,neck_rg in [('front',205),('right',205),('back',200)]:
    body=np.array(Image.open(f'work/referee/g_{view}.png').convert('RGB')).copy()
    rg=np.array(Image.open(f'{S}/rg/g_{view}.png').convert('RGB'))
    # bear head on the body: non-white above the shoulders (rows above the shirt top)
    nb=nonwhite(body); rows=nb.sum(1); top=int(np.nonzero(rows)[0][0])
    sh=next(y for y in range(top+10,500) if rows[y]<12)
    hb=bbox(nb[:sh]); hw=hb[2]-hb[0]
    body[:sh-4]=255
    m=nonwhite(rg); m[neck_rg:]=False; rb=bbox(m)
    head=Image.fromarray(rg[rb[1]:rb[3]+1, rb[0]:rb[2]+1]); hm=Image.fromarray((m[rb[1]:rb[3]+1, rb[0]:rb[2]+1]*255).astype(np.uint8))
    # size: front width 1.05 x the old head width
    fw=float(sys.argv[1]) if len(sys.argv)>1 else 1.0
    if view=='right': sc=(hw*1.0*fw)/ (rb[3]-rb[1]) * (rb[3]-rb[1])/ (rb[2]-rb[0]) * 1.9
    else: sc=hw*1.05*fw/(rb[2]-rb[0])
    if view=='right': sc=( (hb[3]-hb[1])*1.15*fw )/(rb[3]-rb[1])
    nw,nh=int(head.width*sc),int(head.height*sc); head=head.resize((nw,nh),Image.LANCZOS); hm=hm.resize((nw,nh),Image.LANCZOS)
    out=Image.fromarray(body); cx=(hb[0]+hb[2])//2
    if view=='right': x0=cx-int(nw*0.42)
    else: x0=cx-nw//2
    out.paste(head,(x0,sh+6-nh),hm)
    if view=='front':
        d=ImageDraw.Draw(out); y=sh+14; d.polygon([(cx,y),(cx-15,y-7),(cx-15,y+7)],fill=(15,15,15)); d.polygon([(cx,y),(cx+15,y-7),(cx+15,y+7)],fill=(15,15,15)); d.ellipse((cx-4,y-4,cx+4,y+4),fill=(10,10,10))
    out.save(f'work/referee/c_{view}.png'); print(view, sh, hb, rb, sc)
