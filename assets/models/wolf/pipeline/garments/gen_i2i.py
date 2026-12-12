"""reference picture from a pose guide: local Stable Diffusion 1.5 image-to-image (CPU).
gen_i2i.py name guide.png strengths(csv) seed "prompt" [count] [fill]   -> ref/{name}_s{strength}_{seed}.png"""
import sys, torch, numpy as np
from PIL import Image
from diffusers import StableDiffusionImg2ImgPipeline, DPMSolverMultistepScheduler
name, guide, strengths, seed, prompt = sys.argv[1], sys.argv[2], [float(s) for s in sys.argv[3].split(',')], int(sys.argv[4]), sys.argv[5]
n = int(sys.argv[6]) if len(sys.argv) > 6 else 2; fill = 'fill' in sys.argv[7:]
g = np.asarray(Image.open(guide).convert('RGBA').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255; a = g[..., 3:]; rgb = g[..., :3]
if fill:   # close the open front: fill between the two front panels with the garment's own mean colour
    m = a[..., 0] > 0.5; ys, xs = np.nonzero(m); cx = int(xs.mean()); hw = int(0.17 * (xs.max() - xs.min())); mean = rgb[m].mean(0)
    for y in range(ys.min() + 6, ys.max() - 4):
        r = np.nonzero(m[y, cx - hw:cx + hw])[0]
        if len(r) > 1:
            s = slice(cx - hw + r.min(), cx - hw + r.max()); rgb[y, s] = np.where(a[y, s] > 0.5, rgb[y, s], mean); a[y, s] = 1
init = Image.fromarray(((rgb * a + (1 - a)) * 255).astype(np.uint8))
if 'collar' in sys.argv[7:]:   # sketch a fold-down collar and a zip on the guide
    from PIL import ImageDraw
    m = a[..., 0] > 0.5; ys, xs = np.nonzero(m); cx = int(np.nonzero(m[ys.min() + 30])[0].mean()); yt = int(np.nonzero(m[:, cx])[0].min()); d = ImageDraw.Draw(init)
    d.polygon([(cx - 62, yt + 10), (cx - 46, yt - 30), (cx + 46, yt - 30), (cx + 62, yt + 10)], fill=(46, 46, 48))
    d.ellipse([cx - 36, yt - 34, cx + 36, yt - 12], fill=(12, 12, 13))
    d.polygon([(cx - 62, yt + 8), (cx - 40, yt - 26), (cx - 3, yt + 62), (cx - 50, yt + 40)], fill=(60, 60, 63), outline=(120, 120, 124))
    d.polygon([(cx + 62, yt + 8), (cx + 40, yt - 26), (cx + 3, yt + 62), (cx + 50, yt + 40)], fill=(60, 60, 63), outline=(120, 120, 124))
    d.line([(cx, yt + 60), (cx, int(ys.max()) - 6)], fill=(170, 170, 175), width=3)
init.save(f'ref/{name}_init.png')
pipe = StableDiffusionImg2ImgPipeline.from_pretrained('stable-diffusion-v1-5/stable-diffusion-v1-5', torch_dtype=torch.float32, variant='fp16', safety_checker=None, use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True); torch.set_num_threads(4)
neg = 'person, face, head, hands, feet, skin, text, logo, watermark, harsh shadow, background clutter, cropped, cut off, blurry, cartoon, drawing, low quality'
for st in strengths:
    for k in range(n):
        im = pipe(prompt, image=init, strength=st, negative_prompt=neg, num_inference_steps=30, guidance_scale=7.5, generator=torch.Generator().manual_seed(seed + k)).images[0]
        im.save(f'ref/{name}_s{int(st * 100)}_{seed + k}.png'); print('saved', name, st, seed + k, flush=True)
