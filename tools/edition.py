"""Prépare le site privé, le HTML autonome et le ZIP à partir des deux corpus."""
import argparse
import base64
import json
from pathlib import Path
import shutil
import tempfile

from .standalone import build, SITE
from .embeddings import digest
from ingest.links import attach


def prepare(corpus, history, output, vectors=None, signatures=None):
    if output.resolve().is_relative_to(SITE.parent):
        raise ValueError("Choisir un nouveau répertoire hors du dépôt")
    data = json.loads(corpus.read_text(encoding="utf-8"))
    data["observatory"] = json.loads(history.read_text(encoding="utf-8"))
    if not data["works"] or not data["observatory"]["hal"]:
        raise ValueError("Corpus ou historique vide")
    if vectors:
        index = json.loads(vectors.read_text(encoding="utf-8"))
        if index["checksum"] != digest(corpus):
            raise ValueError("Les vecteurs proviennent d’une autre édition")
        if (index["size"] != 384 or
                len(base64.b64decode(index["vectors"], validate=True)) != 384 * len(data["works"])):
            raise ValueError("Taille de l’index vectoriel incompatible")
        data["semantic"] = index
    if signatures:
        attach(data, data["observatory"], signatures)
        if not data["prior"]["rows"]:
            raise ValueError("Aucune correspondance historique")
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
    parser.add_argument("--vectors", type=Path)
    parser.add_argument("--signatures", type=Path)
    args = parser.parse_args()
    prepare(args.corpus, args.history, args.output, args.vectors, args.signatures)
