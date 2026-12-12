"""decode saved latents with the VAE only. usage: decode.py lat.pt octree out.glb [chunks]"""
import sys, time, torch, gc
sys.path.insert(0, '/home/user/wolf/ai/dl/hy')
from hy3dgen.shapegen.models.autoencoders import ShapeVAE
from hy3dgen.shapegen.pipelines import export_to_trimesh
lat, octree, out = torch.load(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
ch = int(sys.argv[4]) if len(sys.argv) > 4 else 20000
t = time.time()
vae = ShapeVAE.from_pretrained('tencent/Hunyuan3D-2', subfolder='hunyuan3d-vae-v2-0-turbo', use_safetensors=True, device='cpu')
vae.enable_flashvdm_decoder(enabled=True, adaptive_kv_selection=True, topk_mode='mean', mc_algo='mc')
vae.to(dtype=torch.float32)
with torch.inference_mode():
    l = vae(1. / vae.scale_factor * lat)
    o = vae.latents2mesh(l, bounds=1.01, mc_level=0.0, num_chunks=ch, octree_resolution=octree, mc_algo='mc', enable_pbar=False)
m = export_to_trimesh(o)[0]
print('done', time.time() - t, m.vertices.shape, m.faces.shape, flush=True); m.export(out)
