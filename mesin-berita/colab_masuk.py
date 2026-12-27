#!/usr/bin/env python3
"""Masuk Colab CLI tanpa browser: refresh token -> access token -> ~/.config/colab-cli/token.json. Token tidak dicetak."""
import datetime as dt, json, os, sys, urllib.error, urllib.parse, urllib.request

cid, sec, rt = (os.environ.get(k, "").strip() for k in ("CID", "CSEC", "RT"))
if not (cid and sec and rt):
    sys.exit("secrets COLAB_* belum lengkap")
data = urllib.parse.urlencode({"client_id": cid, "client_secret": sec, "refresh_token": rt, "grant_type": "refresh_token"}).encode()
try:
    with urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data), timeout=60) as r:
        t = json.load(r)
except urllib.error.HTTPError as e:
    b = json.load(e)
    sys.exit(f"Google menolak token: {b.get('error')}: {str(b.get('error_description', ''))[:200]}")
at = t["access_token"]
print(f"::add-mask::{at}")
print("cakupan token:", " ".join(s.rstrip("/").rsplit("/", 1)[-1] for s in t.get("scope", "").split()))
habis = dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=int(t.get("expires_in", 3600)) - 60)
d = os.path.expanduser("~/.config/colab-cli")
os.makedirs(d, exist_ok=True)
with open(os.open(d + "/token.json", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
    json.dump({"type": "authorized_user", "client_id": cid, "client_secret": sec, "refresh_token": rt, "token": at,
               "expiry": habis.strftime("%Y-%m-%dT%H:%M:%SZ")}, f)
print("masuk: berhasil")
