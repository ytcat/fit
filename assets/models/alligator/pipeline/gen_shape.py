import sys, time, torch, numpy as np
sys.path.insert(0, '/home/user/alligator/ai/dl/hy')
from PIL import Image
sub, steps, octree, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
imgs = {k: Image.open(f'/home/user/alligator/ai/work/{k}.png').convert('RGBA') for k in ('front', 'right')}
t = time.time()
pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained('tencent/Hunyuan3D-2mv', subfolder=sub, variant='fp16', device='cpu', dtype=torch.float32)
print('loaded', time.time() - t, flush=True)
pipe.enable_flashvdm()
print('decoder', type(pipe.vae.volume_decoder).__name__, flush=True)
pipe.vae.to(dtype=torch.float32); pipe.model.to(dtype=torch.float32); pipe.conditioner.to(dtype=torch.float32)
import gc, os
LAT = out + '.lat.pt'
if os.path.exists(LAT):
    lat = torch.load(LAT)
else:
    lat = pipe(image=imgs, num_inference_steps=steps, octree_resolution=octree, num_chunks=20000, generator=torch.manual_seed(12345), output_type='latent')
    torch.save(lat, LAT); print('latents saved', time.time() - t, flush=True)
pipe.model = None; pipe.conditioner = None; gc.collect()
with torch.no_grad():
    mesh = pipe._export(lat, 'trimesh', 1.01, 0.0, 20000, octree, 'mc')[0]
print('done', time.time() - t, mesh.vertices.shape, mesh.faces.shape, flush=True)
mesh.export(out)
