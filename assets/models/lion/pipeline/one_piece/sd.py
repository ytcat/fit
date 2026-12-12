"""SD1.5 img2img on the replaced region only; composite back over the init at full resolution.
usage: sd.py look view strength seed n "prompt" """
import sys, torch, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
from diffusers import StableDiffusionImg2ImgPipeline, DPMSolverMultistepScheduler
look, view, st, seed, n, prompt = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
init = Image.open(f'init_{look}_{view}.png').convert('RGB'); R = np.asarray(Image.open(f'mask_{look}_{view}.png')) > 127
A = np.asarray(Image.open(f'alpha_{look}_{view}.png')).astype(np.float32) / 255
ys, xs = np.nonzero(R & (A > 0.1)); x0, x1, y0, y1 = max(0, xs.min() - 32), min(1024, xs.max() + 32), max(0, ys.min() - 32), min(1024, ys.max() + 32)
s = min(1.0, 768 / max(x1 - x0, y1 - y0)); w, h = int((x1 - x0) * s) // 8 * 8, int((y1 - y0) * s) // 8 * 8
crop = init.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)
pipe = StableDiffusionImg2ImgPipeline.from_pretrained('stable-diffusion-v1-5/stable-diffusion-v1-5', torch_dtype=torch.float32, variant='fp16', safety_checker=None, use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True); torch.set_num_threads(4)
neg = 'deformed, extra limbs, extra fingers, bad anatomy, blurry, cartoon, drawing, 3d render, cgi, text, logo, watermark, cropped, low quality, plastic'
m = ndimage.gaussian_filter(ndimage.binary_dilation(R, iterations=4).astype(np.float32), 4)[..., None]
for k in range(n):
    out = pipe(prompt, image=crop, strength=st, negative_prompt=neg, num_inference_steps=30, guidance_scale=7.0, generator=torch.Generator().manual_seed(seed + k)).images[0]
    full = np.asarray(init).astype(np.float32).copy()
    full[y0:y1, x0:x1] = np.asarray(out.resize((x1 - x0, y1 - y0), Image.LANCZOS)).astype(np.float32)
    res = m * full + (1 - m) * np.asarray(init).astype(np.float32)
    res = res * A[..., None] + 255 * (1 - A[..., None])
    rgba = np.concatenate([res, A[..., None] * 255], -1)
    Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA').save(f'sd/{look}_{view}_s{int(st*100)}_{seed+k}.png'); print('saved', look, view, st, seed + k, flush=True)
