import sys, time, torch, numpy as np
sys.path.insert(0, '/home/user/lion/ai/dl/hy'); import os; WD = os.environ['WD']
from PIL import Image
sub, steps, octree, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
imgs = {k: Image.open(WD + k + '.png').convert('RGBA') for k in os.environ.get('VIEWS', 'front,right,back').split(',')}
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
    # The same sampling loop as Hunyuan3DDiTFlowMatchingPipeline.__call__, saved after every step (CK) so a container restart
    # resumes at the next step instead of starting the ~35 min sampling again.
    from hy3dgen.shapegen.pipelines import retrieve_timesteps
    CK = out + '.ck.pt'; gs = 5.0
    with torch.no_grad():
        ci = pipe.prepare_image(imgs); image = ci.pop('image')
        cfg = not (hasattr(pipe.model, 'guidance_embed') and pipe.model.guidance_embed is True)
        cond = pipe.encode_cond(image=image, additional_cond_inputs=ci, do_classifier_free_guidance=cfg, dual_guidance=False)
        ts, _ = retrieve_timesteps(pipe.scheduler, steps, pipe.device, sigmas=np.linspace(0, 1, steps))
        start, latents = 0, pipe.prepare_latents(image.shape[0], pipe.dtype, pipe.device, torch.manual_seed(12345))
        if os.path.exists(CK): c = torch.load(CK); start, latents = c['i'], c['lat']; print('resume at step', start, flush=True)
        guidance = torch.tensor([gs] * image.shape[0], dtype=pipe.dtype) if not cfg else None
        for i in range(start, len(ts)):
            t0 = ts[i]; pipe.scheduler._step_index = i
            x = torch.cat([latents] * 2) if cfg else latents
            npred = pipe.model(x, t0.expand(x.shape[0]).to(latents.dtype) / pipe.scheduler.config.num_train_timesteps, cond, guidance=guidance)
            if cfg: a_, b_ = npred.chunk(2); npred = b_ + gs * (a_ - b_)
            latents = pipe.scheduler.step(npred, t0, latents).prev_sample
            torch.save({'i': i + 1, 'lat': latents}, CK + '.tmp'); os.replace(CK + '.tmp', CK); print('step', i + 1, '/', len(ts), round(time.time() - t), flush=True)
    lat = latents
    torch.save(lat, LAT); print('latents saved', time.time() - t, flush=True)
pipe.model = None; pipe.conditioner = None; gc.collect()
with torch.no_grad():
    mesh = pipe._export(lat, 'trimesh', 1.01, 0.0, 20000, octree, 'mc')[0]
print('done', time.time() - t, mesh.vertices.shape, mesh.faces.shape, flush=True)
mesh.export(out)
