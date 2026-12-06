# matrix.sh blend outdir prefix showlist   -> rest/guard/jab/cross/hook/walk/talk x F,S,B,Q, one 4-up sheet per pose
B=$1; O=$2; P=$3; S=$4; mkdir -p $O; cd $O
for spec in rest:Idle_Stand:1 guard:Guard_Idle:5 jab:Jab:17 cross:Cross:17 hook:Hook:18 walk:Walk:10 talk:Talk:16; do
  IFS=: read n c f <<< "$spec"
  SPP=${SPP:-20} SHOW=$S CLIP=$c FRAME=$f python3 /home/user/wolf/ai2/view2.py $B ${P}_$n.jpg 700 F,S,B,Q 2>&1 | grep -E "Error|Trace|KeyError"
  python3 - <<PY
from PIL import Image
ims = [Image.open('${P}_${n}_%s.png' % v).convert('RGB') for v in 'FSBQ']; s = Image.new('RGB', (sum(i.width for i in ims), ims[0].height))
x = 0
for i in ims: s.paste(i, (x, 0)); x += i.width
s.save('${P}_${n}_sheet.jpg', quality=88)
PY
done
