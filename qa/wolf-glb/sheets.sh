set -e
S=${1:-/tmp/wolf-shots}; rm -rf $S
cd /home/user/fit; node qa/wolf-glb/shots.cjs $S 2>&1 | tail -1 | cut -c1-200
cd $S; python3 - <<'P'
from PIL import Image; import glob,os
V=['front','q34','side','back','low']
for p in sorted({os.path.basename(f).rsplit('-',1)[0] for f in glob.glob('*.png')}):
    W=Image.new('RGB',(2000,600)); [W.paste(Image.open(f'{p}-{v}.png'),(400*i,0)) for i,v in enumerate(V)]; W.save(f'sheet_{p}.jpg',quality=88)
def stack(names,out):
    ims=[Image.open(f'sheet_{n}.jpg').resize((1500,450)) for n in names]; W=Image.new('RGB',(1500,450*len(ims))); [W.paste(im,(0,450*i)) for i,im in enumerate(ims)]; W.save(out,quality=85)
stack(['fight-rest','fight-jab','fight-shove','fight-snatch_reach'],'A.jpg'); stack(['jacket-snatch_pull','jacket-hold_bag','jacket-run_bag','jacket-walk'],'B.jpg'); stack(['jacket-guard','jacket-hook','jacket-talk','jacket-victory'],'C.jpg')
a=[Image.open(f'fight-{n}-low.png').crop((100,40,330,260)).resize((690,660),Image.LANCZOS) for n in ('rest','talk','roar')]
W=Image.new('RGB',(2070,660)); [W.paste(x,(690*i,0)) for i,x in enumerate(a)]; W.save('head3.jpg')
P
