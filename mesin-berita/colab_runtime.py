#!/usr/bin/env python3
"""colab_runtime.py buka|tutup: runtime GPU lewat Colab API resmi (cukup cakupan colaboratory).

`colab new` memakai API lama yang juga menuntut cakupan userinfo.email; refresh token di secrets tidak punya.
Sesi yang dibuat di sini ditulis ke sessions.json milik Colab CLI, jadi `colab exec` dan `colab download` tetap dipakai."""
import datetime as dt, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, uuid

API = "https://colaboratory.googleapis.com/v1beta/"
CFG = os.path.expanduser("~/.config/colab-cli")
SESI = os.environ.get("SESI") or "foto"
CATAT = f"/tmp/runtime-{SESI}.txt"


def bersih(s):  # log repo ini publik
    s = re.sub(r"https?://[^\s\"']+", "<url>", str(s))
    s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "<email>", s)
    return re.sub(r"\d{6,}|[\w-]{40,}", "<disamarkan>", s)


def token():
    """Access token dari token.json; diperbarui lewat refresh token bila hampir habis (run panjang > 1 jam)."""
    p = CFG + "/token.json"
    t = json.load(open(p))
    if dt.datetime.strptime(t["expiry"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc) - dt.datetime.now(dt.timezone.utc) > dt.timedelta(minutes=5):
        return t["token"]
    data = urllib.parse.urlencode({"client_id": t["client_id"], "client_secret": t["client_secret"], "refresh_token": t["refresh_token"],
                                   "grant_type": "refresh_token"}).encode()
    with urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data), timeout=60) as r:
        b = json.load(r)
    print(f"::add-mask::{b['access_token']}")
    t["token"] = b["access_token"]
    t["expiry"] = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=int(b.get("expires_in", 3600)) - 60)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(os.open(p, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        json.dump(t, f)
    return t["token"]


def api(method, path, body=None):
    at = token()
    req = urllib.request.Request(API + path, None if body is None else json.dumps(body).encode(),
                                 {"authorization": "Bearer " + at, "content-type": "application/json"}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(bersih(f"Colab API {method} {re.split('[/?]', path)[0]}: HTTP {e.code}: {e.read().decode(errors='replace')[:1200]}"))


def buka():
    specs = api("GET", "runtimespecs").get("runtimeSpecs", [])
    layak = [s["key"] for s in specs if s.get("eligible") and s["key"].get("variant") == "VARIANT_GPU"]
    print("GPU yang boleh dipakai:", ", ".join(f"{k.get('accelerator')}/{k.get('shape')}" for k in layak) or "tidak ada")
    if not layak:
        sys.exit("akun Colab ini tidak punya GPU yang boleh dipakai lewat API")
    key = min(layak, key=lambda k: (k.get("accelerator") != "T4", k.get("shape") != "SHAPE_STANDARD"))
    op = api("POST", f"runtimes?requestId={uuid.uuid4()}", {"runtimeSpec": key})
    for _ in range(60):
        if op.get("done"):
            break
        time.sleep(5)
        op = api("GET", op["name"])
    if op.get("error") or not op.get("done"):
        sys.exit(bersih(f"runtime gagal dibuat: {json.dumps(op.get('error') or 'kelamaan')}"))
    rt = op["response"]
    with open(CATAT, "w") as f:
        f.write(rt["name"])
    if not rt.get("connectionInfo"):
        rt = api("GET", rt["name"])
    c = rt["connectionInfo"]
    print(f"::add-mask::{c['token']}")
    print(f"::add-mask::{c['url']}")
    sesi = {"name": SESI, "token": c["token"], "url": c["url"], "endpoint": rt["name"].split("/", 1)[1],
            "token_expires_at": re.sub(r"\.\d+", "", c["expireTime"]), "variant": "GPU",
            "accelerator": key.get("accelerator", "NONE"), "machine_shape": "STANDARD"}
    with open(os.open(CFG + "/sessions.json", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        json.dump({SESI: sesi}, f)
    print("runtime siap:", sesi["accelerator"])


def tutup():
    if os.path.exists(CATAT):
        api("DELETE", open(CATAT).read().strip())
        print("runtime Colab dimatikan")


{"buka": buka, "tutup": tutup}[sys.argv[1]]()
