"""Client HTTP minimal (stdlib) : retries, User-Agent poli, JSON/texte."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

MAILTO = os.environ.get("ATLAS_MAILTO", "")
UA = f"lille-research-atlas/0.1 (+https://github.com/dnseguier-coder/lille-research-atlas; {MAILTO})"


_last_ncbi = 0.0


def get(url: str, params: dict | None = None, retries: int = 4, timeout: int = 60, raw: bool = False):
    global _last_ncbi
    ncbi = url.startswith("https://eutils.ncbi.nlm.nih.gov/")
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params, safe=":|,*")
    last = None
    for i in range(retries):
        try:
            if ncbi:
                gap = 0.11 if (params or {}).get("api_key") else 0.35
                time.sleep(max(0, _last_ncbi + gap - time.monotonic()))
                _last_ncbi = time.monotonic()
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/xml" if raw else "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read()
            return body if raw else json.loads(body)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            last = f"HTTP {e.code}" if isinstance(e, urllib.error.HTTPError) else type(e).__name__
            if isinstance(e, urllib.error.HTTPError) and 400 <= e.code < 500 and e.code not in (408, 429):
                break
            if i + 1 < retries:
                delay = e.headers.get("Retry-After", "") if isinstance(e, urllib.error.HTTPError) and e.headers else ""
                time.sleep(int(delay) if delay.isdigit() else 2 ** i)
    raise RuntimeError(f"échec {url.split('?')[0]} ({last})") from None
