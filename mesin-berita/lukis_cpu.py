"""Pelukis di prosesor runner sendiri, tanpa jatah harian: SANA-Sprint 1,6B (NVIDIA dan MIT, lisensi Apache 2.0), dua langkah, sekitar
semenit per gambar 1344x768. Dipakai lukis.py begitu jatah gratis Cloudflare hari itu habis, supaya berita tidak menunggu besok.

Berjalan sebagai proses sendiri (python3 lukis_cpu.py <map>) karena bobotnya besar. Permintaannya berkas <map>/<nama>.minta berisi adegan
dalam bahasa Inggris; hasilnya <map>/<nama>.png, atau <map>/<nama>.gagal berisi sebabnya. Berkas <map>/tutup mengakhirinya.
Bobot penyandi teks dijadikan 8 bit dan bobot pelukisnya disimpan 16 bit, sehingga semuanya muat di memori 16 GB."""
import gc, glob, os, sys, time

os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1"); os.environ.setdefault("HF_HUB_ENABLE_HF_TRANSFER", "1")
MODEL = os.environ.get("MODEL_CPU") or "Efficient-Large-Model/Sana_Sprint_1.6B_1024px_diffusers"
GAYA = "Anime style illustration, 2D cel shading, clean line art, detailed anime background art, vibrant colors, soft light, full-bleed artwork filling the whole frame. "


def siapkan():
    import torch
    from diffusers import AutoencoderDC, SanaSprintPipeline, SanaTransformer2DModel
    from transformers import Gemma2Model
    torch.set_num_threads(os.cpu_count() or 4); torch.set_grad_enabled(False)

    class Sematan(torch.nn.Module):   # tabel kata tetap 16 bit, keluarannya 32 bit
        def __init__(s, e): super().__init__(); s.e = e
        def forward(s, x): return s.e(x).float()

    def delapan_bit(m):
        for n, k in list(m.named_children()):
            if isinstance(k, torch.nn.Linear):
                k = k.float(); k.qconfig = torch.ao.quantization.default_dynamic_qconfig; setattr(m, n, torch.ao.nn.quantized.dynamic.Linear.from_float(k))
            elif not isinstance(k, torch.nn.Embedding): delapan_bit(k)

    te = Gemma2Model.from_pretrained(MODEL, subfolder="text_encoder", torch_dtype=torch.bfloat16, low_cpu_mem_usage=True).eval()
    delapan_bit(te); e = te.embed_tokens; te.embed_tokens = torch.nn.Identity(); te.float(); te.embed_tokens = Sematan(e); gc.collect()
    tr = SanaTransformer2DModel.from_pretrained(MODEL, subfolder="transformer", torch_dtype=torch.bfloat16, low_cpu_mem_usage=True).eval()
    tr.enable_layerwise_casting(storage_dtype=torch.bfloat16, compute_dtype=torch.float32)
    for m in tr.modules():   # lapisan yang tidak ikut dihitung per lapis (norm dan pembuka gambar) langsung 32 bit
        if not list(m.children()) and not hasattr(m, "_diffusers_hook"): m.to(torch.float32)
    vae = AutoencoderDC.from_pretrained(MODEL, subfolder="vae", torch_dtype=torch.float32).eval().to(memory_format=torch.channels_last); gc.collect()
    p = SanaSprintPipeline.from_pretrained(MODEL, text_encoder=te, transformer=tr, vae=vae); p.set_progress_bar_config(disable=True)

    def lukis(adegan, benih):
        with torch.inference_mode():
            e, m = p.encode_prompt(GAYA + adegan.strip().rstrip(".") + ".", device="cpu")
            return p(prompt=None, prompt_embeds=e.float(), prompt_attention_mask=m, width=1344, height=768, num_inference_steps=2, guidance_scale=4.5, generator=torch.Generator().manual_seed(benih)).images[0]
    return lukis


def main(folder):
    t = time.time(); lukis = siapkan(); print(f"pelukis prosesor siap dalam {time.time() - t:.0f} detik", flush=True); n = 0
    while True:
        antre = sorted(glob.glob(f"{folder}/*.minta"), key=os.path.getmtime)
        if not antre:
            if os.path.exists(f"{folder}/tutup"): print(f"pelukis prosesor: {n} lukisan", flush=True); return
            time.sleep(0.5); continue
        f = antre[0]; dasar = f[:-6]; t = time.time()
        try: lukis(open(f, encoding="utf-8").read(), int(t) % 100000).save(dasar + ".sementara.png"); os.replace(dasar + ".sementara.png", dasar + ".png"); n += 1; print(f"lukisan {n}: {time.time() - t:.0f} detik", flush=True)
        except Exception as e: open(dasar + ".gagal", "w").write(f"{type(e).__name__} {str(e)[:120]}")
        os.remove(f)


if __name__ == "__main__": main(sys.argv[1])
