"""Prépare le site privé, le HTML autonome et le ZIP à partir des deux corpus."""
import argparse
import json
from pathlib import Path
import shutil
import tempfile

from .standalone import build, SITE


def prepare(corpus, history, output):
    if output.resolve().is_relative_to(SITE.parent):
        raise ValueError("Choisir un nouveau répertoire hors du dépôt")
    data = json.loads(corpus.read_text(encoding="utf-8"))
    data["observatory"] = json.loads(history.read_text(encoding="utf-8"))
    if not data["works"] or not data["observatory"]["hal"]:
        raise ValueError("Corpus ou historique vide")
    output.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        staging = Path(temp) / "edition"
        site = staging / "site"
        shutil.copytree(SITE, site, ignore=shutil.ignore_patterns("corpus.json"))
        combined = site / "data/corpus.json"
        combined.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        build(combined, staging / "Atlas.html")
        shutil.make_archive(str(staging / "Atlas-site"), "zip", site)
        staging.rename(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", type=Path, required=True)
    parser.add_argument("--history", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    prepare(args.corpus, args.history, args.output)
