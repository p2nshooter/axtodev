"""Bicara ke mediabahari.id lewat pintu mesinnya (portal-berita/src/mesin.js). Token = HMAC kata sandi admin, tidak pernah dicetak."""
import base64, functools, hashlib, hmac, json, os, time, urllib.error, urllib.parse, urllib.request

SITUS = os.environ.get("SITUS") or "https://media-bahari.pages.dev"


@functools.cache
def _kepala(): return {"authorization": "Bearer " + base64.b64encode(hmac.new(os.environ["PW"].strip().encode(), b"mesin", hashlib.sha256).digest()).decode(), "user-agent": "mesin-berita"}


def _kirim(method, jalur, isi, tipe, coba=5):
    for i in range(coba):
        try:
            with urllib.request.urlopen(urllib.request.Request(SITUS + jalur, isi, {**_kepala(), "content-type": tipe}, method=method), timeout=120) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429: return {"error": f"HTTP {e.code}", **(json.loads(e.read() or b"{}") or {})} if e.code != 404 else None
        except (OSError, ValueError): pass
        time.sleep(2 * 2 ** i)
    return {"error": "situs tidak menjawab"}


def api(act, **isi): return _kirim("POST", "/api/mesin", json.dumps({"act": act, **isi}, ensure_ascii=False).encode(), "application/json")
def baca(k): return api("baca", k=k)
def taruh(k, isi): return _kirim("PUT", "/api/mesin/berkas?k=" + urllib.parse.quote(k, safe=""), isi if isinstance(isi, bytes) else json.dumps(isi, ensure_ascii=False).encode(), "application/octet-stream")
def cfg(): return baca("cfg.json") or {}
def berkas(k):
    """Isi berkas biner dari penyimpanan tertutup; None bila tidak ada."""
    try:
        with urllib.request.urlopen(urllib.request.Request(SITUS + "/api/mesin/berkas?k=" + urllib.parse.quote(k, safe=""), headers=_kepala()), timeout=120) as r: return r.read()
    except OSError: return None


def indeks(prefix):
    """Semua objek berawalan ini: [(nama, metadata), …]."""
    l, c = [], None
    while True:
        r = api("indeks", prefix=prefix, cursor=c); l += r["k"]; c = r.get("cursor")
        if not c: return l
