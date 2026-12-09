"""Blender guide render -> realistic picture: local Stable Diffusion 1.5 img2img on CPU.
i2i.py guide.png outprefix strengths(csv) seed count "prompt" """
import sys, os, torch
from PIL import Image
from diffusers import StableDiffusionImg2ImgPipeline, DPMSolverMultistepScheduler
guide, outp, strengths, seed, n, prompt = sys.argv[1], sys.argv[2], [float(s) for s in sys.argv[3].split(',')], int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
init = Image.open(guide).convert('RGB').resize((512, 768), Image.LANCZOS)
pipe = StableDiffusionImg2ImgPipeline.from_pretrained('stable-diffusion-v1-5/stable-diffusion-v1-5', torch_dtype=torch.float32, variant='fp16', safety_checker=None, use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True); torch.set_num_threads(4)
neg = os.environ.get('NEG_EXTRA', '') + 'human face, human skin, low poly, polygonal, geometric, flat shading, toy, plastic, cartoon, drawing, anime, blurry, deformed, extra limbs, extra arms, cropped, cut off, text, watermark, background clutter, shadow on background'
for st in strengths:
    for k in range(n):
        im = pipe(prompt, image=init, strength=st, negative_prompt=neg, num_inference_steps=30, guidance_scale=7.5, generator=torch.Generator().manual_seed(seed + k)).images[0]
        im.save(f'{outp}_s{st}_{seed + k}.png'); print('saved', st, seed + k, flush=True)
