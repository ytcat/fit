"""garment reference pictures with a local open text-to-image model (Stable Diffusion 1.5, CPU).  gen_ref.py name seed "prompt" """
import sys, torch
from diffusers import StableDiffusionPipeline, DPMSolverMultistepScheduler
name, seed, prompt = sys.argv[1], int(sys.argv[2]), sys.argv[3]
pipe = StableDiffusionPipeline.from_pretrained('stable-diffusion-v1-5/stable-diffusion-v1-5', torch_dtype=torch.float32, variant='fp16', safety_checker=None, use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True); torch.set_num_threads(4)
neg = 'person, face, head, hands, legs, text, logo, watermark, shadow, background clutter, cropped, cut off, multiple garments, blurry, cartoon, drawing'
for k in range(int(sys.argv[4]) if len(sys.argv) > 4 else 2):
    im = pipe(prompt, negative_prompt=neg, num_inference_steps=24, guidance_scale=7.5, width=512, height=640 if 'tall' in name else 512, generator=torch.Generator().manual_seed(seed + k)).images[0]
    im.save(f'ref/{name}_{seed + k}.png'); print('saved', name, seed + k, flush=True)
