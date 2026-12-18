"""Construit un fichier HTML privé autonome, sans dépendance ni serveur."""
import argparse
import base64
import gzip
import hashlib
import re
import json
from pathlib import Path

SITE = Path(__file__).resolve().parents[1] / "site"


def build(corpus, output):
    data = json.loads(corpus.read_text(encoding="utf-8"))
    queries = json.loads((SITE / "data/queries.json").read_text(encoding="utf-8"))
    serial = json.dumps([data, queries], ensure_ascii=False, separators=(",", ":")).encode()
    payload = base64.b64encode(gzip.compress(serial, compresslevel=6, mtime=0)).decode()
    html = (SITE / "index.html").read_text(encoding="utf-8")
    css = (SITE / "style.css").read_text(encoding="utf-8")
    for filename in ("icon.svg", "lille.svg"):
        asset = "assets/" + filename
        url = "data:image/svg+xml;base64," + base64.b64encode((SITE / asset).read_bytes()).decode()
        html, css = html.replace(asset, url), css.replace(asset, url)
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
    hashes = []
    for fn in re.findall(r'<script src="([a-z-]+\.js)"></script>', html):
        js = (SITE / fn).read_text(encoding="utf-8")
        digest = hashlib.sha256(js.encode()).digest()
        hashes.append("'sha256-" + base64.b64encode(digest).decode() + "'")
        html = html.replace(f'<script src="{fn}"></script>', '<script>' + js + '</script>')
    html = html.replace("script-src 'self'", "script-src " + " ".join(hashes))
    html = html.replace("connect-src 'self'", "connect-src 'none'")
    html = html.replace('<body>', '<body><script type="application/octet-stream" id="payload">' + payload + '</script>')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding="utf-8")
    print(output.name, output.stat().st_size, "octets")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", type=Path, default=SITE / "data/corpus.json")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".html" or args.output.resolve().is_relative_to(SITE):
        parser.error("Choisir un fichier .html hors du dossier site.")
    build(args.corpus, args.output)
