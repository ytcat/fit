# black gloves on the guide's bare hands: the warm hand colour only where the hands are (front/back: far out to the sides; right: low)
import numpy as np;from PIL import Image
for v in ['front','right','back']:
  p='work/referee2/c_'+v+'.png';a=np.array(Image.open(p).convert('RGB')).astype(int);y=np.arange(a.shape[0])[:,None];x=np.arange(a.shape[1])[None,:]
  where=(np.abs(x-256)>165)&(y>300)&(y<420) if v!='right' else (y>320)&(y<420)
  g=((a[...,0]-a[...,2])>6)&(a.mean(-1)>100)&(a.mean(-1)<215)&where;a[g]=(a[g]*0.18).astype(int);Image.fromarray(a.astype(np.uint8)).save(p);print(v,g.sum())
im=[Image.open('work/referee2/c_'+v+'.png').convert('RGB') for v in ['front','right','back']]
o=Image.new('RGB',(1536,768));[o.paste(i,(512*k,0)) for k,i in enumerate(im)];o.resize((960,480)).save('/tmp/claude-0/s/334950749960/scratchpad/c2.jpg')
