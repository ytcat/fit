"""repair projection errors in work/col.png by 3D region rules: wrap-white outside the wrist zone, pale patches on
the joggers, red eye smear on the crown. Bad texels take the colour of a nearby valid texel of the same region."""
import numpy as np, colorsys
from PIL import Image
from scipy.spatial import cKDTree
W='/home/user/alligator/ai/work/'
d=np.load(W+'texfix.npz'); P,Wt,T,U=d['P'],d['Wt'],d['T'],d['U']; names=list(d['names']); bn=list(d['bn']); bh,bt=d['bh'],d['bt']
src=W+'col_orig.png'
import os, shutil
if not os.path.exists(src): shutil.copy(W+'col.png',src)
img=np.asarray(Image.open(src).convert('RGB')).astype(np.float32); N=img.shape[0]
tri=np.full((N,N),-1,np.int32); bar=np.zeros((N,N,3),np.float32)
for k in range(len(T)):
    uv=U[k]*[N,N]; x=uv[:,0]; y=(N-uv[:,1])
    x0,x1=int(max(0,np.floor(x.min()))),int(min(N-1,np.ceil(x.max()))); y0,y1=int(max(0,np.floor(y.min()))),int(min(N-1,np.ceil(y.max())))
    if x1<x0 or y1<y0: continue
    den=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(den)<1e-9: continue
    gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
    a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/den; b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/den; c=1-a-b
    m=(a>=-.02)&(b>=-.02)&(c>=-.02)
    sub=tri[y0:y1+1,x0:x1+1]; sub[m]=k; bb=bar[y0:y1+1,x0:x1+1]; bb[m]=np.stack([a,b,c],-1)[m]
ys,xs=np.nonzero(tri>=0); tk=tri[ys,xs]; bk=bar[ys,xs]
pos=(P[T[tk]]*bk[:,:,None]).sum(1); w=(Wt[T[tk]]*bk[:,:,None]).sum(1)
col=img[ys,xs]; mx=col.max(1); mn=col.min(1); V=mx; S=(mx-mn)/np.maximum(mx,1)
gi=lambda n: names.index(n); wsum=lambda pre: sum(w[:,i] for i,n in enumerate(names) if n.startswith(pre))
print('texels',len(ys))
bad=np.zeros(len(ys),bool); region=np.zeros(len(ys),np.int8)
white=(V>158)&(S<.20)
# 1 arms: no wrap-white above the wrap zone
for s in 'LR':
    h=bh[bn.index('Forearm.'+s)]; t=bh[bn.index('Hand.'+s)]; ax=(t-h); L=np.linalg.norm(ax); ax/=L
    along=((pos-h)@ax)/L
    wa=w[:,gi('UpperArm.'+s)]+w[:,gi('Forearm.'+s)]+w[:,gi('Shoulder.'+s)]+w[:,gi('Hand.'+s)]
    arm=(wa>.6); zone=arm&(along<float(os.environ.get('WRAP0',.55)))
    region[arm]=1 if s=='L' else 2
    bad|=zone&white
# 2 joggers: must be dark cloth
legs=wsum('UpLeg')+wsum('LowLeg')+w[:,gi('Hips')]; tail=wsum('Tail'); feet=wsum('Foot')
pants=(legs>.6)&(tail<.15)&(feet<.2)&(pos[:,2]<1.02)&(pos[:,2]>.20)
cloth=(V<105)&(S<.30)
region[pants]=3; bad|=pants&~cloth
# 3 head: red smear away from the eyes
hd=w[:,gi('Head')]>.5; eyes=np.array([[.095,-.41,1.95],[-.095,-.41,1.95]])
de=np.minimum(np.linalg.norm(pos-eyes[0],axis=1),np.linalg.norm(pos-eyes[1],axis=1))
red=(col[:,0]>1.3*col[:,1])&(col[:,0]>85)
region[hd&(region==0)]=4; bad|=hd&(de>.036)&red
out=img.copy(); rng=np.random.default_rng(1)
for r,nm in ((1,'armL'),(2,'armR'),(3,'pants'),(4,'head')):
    b=bad&(region==r); g=(region==r)&~bad
    if r in (1,2): g&=~white
    if r==3: g&=cloth
    if r==4: g&=~red
    print(nm,'bad',int(b.sum()),'good',int(g.sum()))
    if not b.sum() or not g.sum(): continue
    gidx=np.nonzero(g)[0]; gidx=gidx[rng.permutation(len(gidx))[:400000]]
    tr=cKDTree(pos[gidx]); q=pos[b]+rng.normal(0,.003,(int(b.sum()),3)); _,nn=tr.query(q)
    out[ys[b],xs[b]]=col[gidx[nn]]
# gutter: spread repaired texels 3 px into unmapped pixels
chg=np.zeros((N,N),bool); chg[ys[bad],xs[bad]]=True; free=tri<0
for _ in range(3):
    for dy,dx in ((0,1),(0,-1),(1,0),(-1,0)):
        sh=np.roll(chg,(dy,dx),(0,1)); m=sh&free&~chg; out[m]=np.roll(out,(dy,dx),(0,1))[m]; chg|=m
Image.fromarray(out.astype(np.uint8)).save(W+'col.png'); print('saved; repaired %.1f%% of texels'%(100*bad.mean()))
