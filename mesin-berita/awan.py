"""Model bahasa Workers AI milik akun Cloudflare repositori ini, hanya di dalam jatah gratisnya (10.000 neuron per hari, kembali penuh pukul 07.00 WIB).

Pemakaian NYATA akun dibaca dulu dari Cloudflare; pemakaian putaran ini ditambahkan sendiri karena catatan Cloudflare terlambat beberapa menit.
Begitu mendekati batas, `Habis` dilempar dan pekerjaannya diteruskan GPU. Kunci dan nomor akun tidak pernah dicetak."""
import datetime as dt, json, os, re, threading, time, urllib.error, urllib.request

API = os.environ.get("CF_API") or "https://api.cloudflare.com/client/v4"
MODEL = "@cf/google/gemma-4-26b-a4b-it"
TARIF = (9091, 27273)  # neuron per sejuta token masuk dan keluar
BATAS = 8800
AKUN = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
_kunci, _p = threading.Lock(), {"nyata": None, "kini": 0.0, "tanya": 0, "masuk": 0, "keluar": 0}


class Habis(Exception): pass


def _kepala(): return {"X-Auth-Email": os.environ.get("CLOUDFLARE_EMAIL", "").strip(), "X-Auth-Key": os.environ.get("CLOUDFLARE_API_KEY", "").strip(), "content-type": "application/json"}


def _kirim(url, isi, t):
    with urllib.request.urlopen(urllib.request.Request(url, json.dumps(isi).encode(), _kepala()), timeout=t) as r: return json.load(r)


def nyata():
    """Neuron yang sudah terpakai akun ini sejak pukul 00.00 UTC; None bila tidak terbaca (dianggap habis)."""
    q = "query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){aiInferenceAdaptiveGroups(limit:1000,filter:{date:$d}){sum{totalNeurons}}}}}"
    try:
        j = _kirim(API + "/graphql", {"query": q, "variables": {"a": AKUN, "d": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")}}, 30)
        return sum(float(g["sum"]["totalNeurons"] or 0) for g in j["data"]["viewer"]["accounts"][0]["aiInferenceAdaptiveGroups"])
    except Exception as e: print("jatah Workers AI tidak terbaca:", type(e).__name__); return None


def sisa():
    if not AKUN: return 0
    with _kunci:
        if _p["nyata"] is None:
            n = nyata(); _p["nyata"] = BATAS if n is None else n; print(f"Workers AI: {_p['nyata']:.0f} neuron sudah terpakai hari ini, batas {BATAS}", flush=True)
        return BATAS - _p["nyata"] - _p["kini"]


def tanya(messages, n=1200, bentuk_json=False, suhu=0.4, coba=3):
    """Jawaban model sebagai teks. Biaya diperkirakan dulu supaya jatah gratis tidak pernah terlewati."""
    masuk = sum(len(m["content"]) for m in messages) / 3.2; kira = (masuk * TARIF[0] + n * TARIF[1]) / 1e6
    for i in range(coba):
        if sisa() < kira: raise Habis("jatah gratis hari ini hampir habis")
        with _kunci: _p["kini"] += kira  # dipesan dulu: permintaan lain yang berjalan bersamaan ikut menghitungnya
        pakai = 0.0
        try:
            j = _kirim(f"{API}/accounts/{AKUN}/ai/run/{MODEL}",
                       {"messages": messages, "max_tokens": n, "temperature": suhu, "chat_template_kwargs": {"enable_thinking": False}, **({"response_format": {"type": "json_object"}} if bentuk_json else {})}, 300)
            r = j.get("result") or {}; p = r.get("choices") or [{}]; t = r.get("response") or (p[0].get("message") or {}).get("content") or p[0].get("text") or ""; u = r.get("usage") or {}
            a, b = u.get("prompt_tokens") or masuk, u.get("completion_tokens") or len(str(t)) / 3
            pakai = (a * TARIF[0] + b * TARIF[1]) / 1e6
            with _kunci: _p["tanya"] += 1; _p["masuk"] += a; _p["keluar"] += b
            t = t if isinstance(t, str) else json.dumps(t, ensure_ascii=False)
            if t.strip(): return re.sub(r"(?s)<think>.*?</think>", "", t).strip()
        except urllib.error.HTTPError as e:
            s = e.read().decode("utf8", "replace")[:400]
            if re.search(r"daily free allocation|neurons", s, re.I):
                with _kunci: _p["nyata"] = BATAS
                raise Habis("Cloudflare: jatah gratis hari ini habis")
            if e.code in (400, 401, 403, 404): raise RuntimeError(f"Workers AI HTTP {e.code}: " + re.sub(r"[0-9a-f]{32}", "<akun>", s)[:200])
        except (OSError, ValueError): pass
        finally:
            with _kunci: _p["kini"] += pakai - kira
        time.sleep(4 * 2 ** i)
    raise RuntimeError("Workers AI tidak menjawab")


def pesan(neuron):
    """Memesan neuron untuk pekerjaan lain (gambar) sebelum dijalankan; False bila jatah gratis tidak cukup lagi."""
    if sisa() < neuron: return False
    with _kunci: _p["kini"] += neuron
    return True


def habis():
    with _kunci: _p["nyata"] = BATAS


def catatan(): return f"Workers AI: {_p['tanya']} permintaan, {_p['masuk']:.0f} token masuk, {_p['keluar']:.0f} token keluar, {_p['kini']:.0f} neuron"
