"""Usage: skeleton-from-video.py VIDEO POSE.json OUTDIR
POSE.json: {"fps":30,"rows":[{"p":[[x,y]*33 pixels],"w":[[x,y,z,visibility]*33 metres]}]} from MediaPipe Pose.
Writes OUTDIR/skeleton.json and check frames. Do not commit output made from footage without a licence."""
# Skeleton only: x,y = the joint's place in each video frame; depth solved so bone lengths stay constant.
import json,sys,numpy as np,cv2,os
from scipy.optimize import least_squares
from scipy.sparse import lil_matrix
video,pose,outdir=sys.argv[1:4];os.makedirs(outdir,exist_ok=True);d=json.load(open(pose));P=np.array([r['p'] for r in d['rows']],float)
Wd=np.array([[q[:3] for q in r['w']] for r in d['rows']]);N=len(P)
J=[0,11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32]
B=[(11,12),(23,24),(11,23),(12,24),(11,13),(13,15),(12,14),(14,16),(23,25),(25,27),(24,26),(26,28),(27,29),(29,31),(27,31),(28,30),(30,32),(28,32)]
PAIR={(11,13):(12,14),(13,15):(14,16),(23,25):(24,26),(25,27):(26,28),(27,29):(28,30),(29,31):(30,32),(27,31):(28,32),(11,23):(12,24)}
def tor(a): return np.median(np.linalg.norm((a[:,11]+a[:,12])/2-(a[:,23]+a[:,24])/2,axis=1))
px=tor(P)/tor(Wd)                                   # pixels per metre
Zd=(Wd[:,:,2]-Wd[:,[23,24],2].mean(1,keepdims=True))*px
L={}
for a,b in B:
    flat=np.linalg.norm(P[:,a]-P[:,b],axis=1);full=np.sqrt(flat**2+(Zd[:,a]-Zd[:,b])**2)
    L[a,b]=np.median(full)
for k,v in PAIR.items(): L[k]=L[v]=(L[k]+L[v])/2
for k in B: L[k]=max(L[k],np.percentile(np.linalg.norm(P[:,k[0]]-P[:,k[1]],axis=1),97))
idx={j:n for n,j in enumerate(J)};M=len(J)
def res(z):
    Z=z.reshape(N,M)
    r=[(Z-Zd[:,J]).ravel()*.35]
    for a,b in B: r.append((np.sqrt(((P[:,a]-P[:,b])**2).sum(1)+(Z[:,idx[a]]-Z[:,idx[b]])**2)-L[a,b]))
    r.append((Z[2:]-2*Z[1:-1]+Z[:-2]).ravel()*.8)
    return np.concatenate(r)
z0=Zd[:,J].ravel();S=lil_matrix((len(res(z0)),len(z0)),dtype=int);row=0
for i in range(N*M): S[row,i]=1;row+=1
for a,b in B:
    for i in range(N): S[row,i*M+idx[a]]=1;S[row,i*M+idx[b]]=1;row+=1
for i in range(N-2):
    for j in range(M): S[row,[i*M+j,(i+1)*M+j,(i+2)*M+j]]=1;row+=1
Z=least_squares(res,z0,jac_sparsity=S,loss='soft_l1',f_scale=12,max_nfev=200).x.reshape(N,M)
X=np.zeros((N,33,3));X[:,:,:2]=P;X[:,J,2]=Z
dev=[np.abs(np.linalg.norm(X[:,a]-X[:,b],axis=1)-L[a,b])/L[a,b]*100 for a,b in B]
print('bone length change %: median',np.median(dev).round(1),'95th',np.percentile(dev,95).round(1),'| px per metre',int(px))
json.dump({'fps':d['fps'],'px':px,'joints':X[:,J].round(1).tolist(),'ids':J},open(outdir+'/skeleton.json','w'))
# The same movement in the form combos/ref-player.js plays (y up, z to camera, x mirrored like the fighter root).
w=np.array([[q[:3] for q in r['w']] for r in d['rows']])*-1
mid=X[:,[23,24]].mean(1,keepdims=True);w[:,J]=-(X[:,J]-mid)/px
json.dump({'fps':d['fps'],'w':w.round(4).tolist(),'travel':(-(mid[:,0,0]-mid[0,0,0])/px).round(4).tolist()},open(outdir+'/ref.json','w'))
def col(a,b): return (0,200,255) if (a%2 and b%2) else ((255,160,0) if not(a%2 or b%2) else (255,255,255))  # left orange-yellow, right blue
def draw(img,pt,t):
    for a,b in B: cv2.line(img,tuple(pt[a].astype(int)),tuple(pt[b].astype(int)),col(a,b),t,cv2.LINE_AA)
    neck=(pt[11]+pt[12])/2;cv2.line(img,tuple(neck.astype(int)),tuple(pt[0].astype(int)),(255,255,255),t,cv2.LINE_AA)
    cv2.circle(img,tuple(pt[0].astype(int)),22,(255,255,255),t,cv2.LINE_AA)
    for j in J[1:]: cv2.circle(img,tuple(pt[j].astype(int)),t+2,(60,60,255),-1,cv2.LINE_AA)
cap=cv2.VideoCapture(video)
floor=np.percentile(P[:,[29,30,31,32],1].max(1),90);cx=P[:,[23,24],0].mean()
for i in range(N):
    ok,f=cap.read()
    over=(f*.6).astype(np.uint8);draw(over,X[i,:,:2],4)
    side=np.full_like(f,28)
    pt=np.stack([300+X[i,:,2],X[i,:,1]],1);cv2.line(side,(40,int(floor)),(560,int(floor)),(90,90,90),2);draw(side,pt,4)
    top=np.full_like(f,28);draw(top,np.stack([300+(X[i,:,0]-cx),420+X[i,:,2]],1),4)
    out=np.hstack([f,over,side,top])
    for n,t in enumerate(['your video','skeleton on your video','from the side (estimated)','from above (estimated)']): cv2.putText(out,t,(600*n+20,700),0,.9,(255,255,255),2,cv2.LINE_AA)
    cv2.imwrite(f'{outdir}/{i:03d}.png',out)
