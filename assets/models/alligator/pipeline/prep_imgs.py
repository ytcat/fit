from PIL import Image
import numpy as np
from rembg import remove, new_session
s = new_session('u2net')
for k, f in (('front', 'R01.jpg'), ('right', 'R02.jpg')):
    im = Image.open('/home/user/alligator/cook/refs/' + f).convert('RGB')
    o = remove(im, session=s)
    a = np.asarray(o)[..., 3]; print(k, (a > 128).mean())
    o.save(f'/home/user/alligator/ai/work/{k}.png')
