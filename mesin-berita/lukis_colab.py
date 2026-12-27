# Dijalankan di runtime GPU Colab, tanpa kunci apa pun. Model dan gaya sama dengan tulis.py (SDXL-Lightning, anime).
import subprocess, sys
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "diffusers", "accelerate", "safetensors"], check=True)
import torch
from diffusers import StableDiffusionXLPipeline, UNet2DConditionModel, EulerDiscreteScheduler
from huggingface_hub import hf_hub_download
from safetensors.torch import load_file

print("GPU:", torch.cuda.get_device_name(0), flush=True)
base = "stabilityai/stable-diffusion-xl-base-1.0"
unet = UNet2DConditionModel.from_config(UNet2DConditionModel.load_config(base, subfolder="unet")).to("cuda", torch.float16)
unet.load_state_dict(load_file(hf_hub_download("ByteDance/SDXL-Lightning", "sdxl_lightning_4step_unet.safetensors"), device="cuda"))
pipe = StableDiffusionXLPipeline.from_pretrained(base, unet=unet, torch_dtype=torch.float16, variant="fp16").to("cuda")
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing="trailing")
for nama, adegan in __TUGAS__:
    img = pipe("anime style illustration, 2D cel shading, detailed anime background art, vibrant colors, soft cinematic light, " + adegan,
               num_inference_steps=4, guidance_scale=0, width=1344, height=768).images[0]
    img.resize((1200, 686)).crop((0, 5, 1200, 680)).save(f"/content/{nama}", "WEBP", quality=75)
    print("selesai:", nama, flush=True)
