import numpy as np, sys
from scipy.ndimage import gaussian_filter1d as gf
d=np.load(sys.argv[1]); P=d['P']; R=d['R']; N=list(d['names']); ix=N.index
h=P[:,ix('Hips')]; side=P[:,ix('LeftHip')]-P[:,ix('RightHip')]; psi=np.unwrap(np.arctan2(side[:,1],side[:,0]))   # heading: left-right hip axis angle (0 when facing -y)
S=float(sys.argv[3]) if len(sys.argv)>3 else 20
psis=gf(psi,S); hs=gf(h[:,:2],S,axis=0)
c,s=np.cos(-psis),np.sin(-psis); Rz=np.zeros((len(P),3,3)); Rz[:,0,0]=c; Rz[:,0,1]=-s; Rz[:,1,0]=s; Rz[:,1,1]=c; Rz[:,2,2]=1
Q=P.copy(); Q[:,:,:2]-=hs[:,None]; Q=np.einsum('nij,nkj->nki',Rz,Q); RL=np.einsum('nij,nkjl->nkil',Rz,R)
speed=np.linalg.norm(np.gradient(hs,axis=0),axis=1)*30; turn=np.abs(np.gradient(psis))*30
gap=Q[:,ix('LeftAnkle'),1]-Q[:,ix('RightAnkle'),1]      # < 0: left foot in front (front is -y)
zc=[i for i in range(1,len(gap)) if gap[i-1]>=0>gap[i]]; per=np.diff(zc); print('cycles',len(zc),'period frames median',np.median(per),'speed med',np.median(speed).round(3))
V=np.gradient(Q,axis=0)
best=[]
for a,b in zip(zc[:-1],zc[1:]):
    if not (.75*np.median(per)<b-a<1.25*np.median(per)): continue
    for da in range(-2,3):
        for db in range(-2,3):
            i,j=a+da,b+db
            if i<0 or j>=len(Q): continue
            e=np.linalg.norm(Q[i]-Q[j],axis=1).mean()+.15*np.linalg.norm(V[i]-V[j],axis=1).mean()*30/10
            best.append((e+ .02*turn[i:j].mean()+ .0*abs(speed[i:j].mean()-np.median(speed)),i,j,speed[i:j].mean(),turn[i:j].mean()))
best.sort(); 
for b_ in best[:8]: print([round(float(x),4) for x in b_])
e,i,j,sp,tu=best[0]; np.savez(sys.argv[2],Q=Q[i:j+1],RL=RL[i:j+1],names=N,rest=d['rest'],restp=d['restp'],speed=sp,fps=30); print('loop',i,j,'frames',j-i,'speed',round(float(sp),3),'stride m',round(float(sp*(j-i)/30),3))
