"""Client HTTP minimal (stdlib) : retries, User-Agent poli, JSON/texte."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

MAILTO = os.environ.get("ATLAS_MAILTO", "")
UA = f"lille-research-atlas/0.1 (+https://github.com/dnseguier-coder/lille-research-atlas; {MAILTO})"


def get(url: str, params: dict | None = None, retries: int = 4, timeout: int = 60, raw: bool = False):
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params, safe=":|,*")
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read()
            return body if raw else json.loads(body)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            last = e
            time.sleep(2 ** i)
    raise RuntimeError(f"échec {url[:120]} : {last}")
