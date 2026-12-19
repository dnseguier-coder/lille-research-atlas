"""Index local optionnel des publications, sans service d’inférence en ligne."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

from ingest.observatory import write


MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
REVISION = "e8f8c211226b894fcb81acc59f3b34ba3efd5f42"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def encode(works, folder):
    import numpy as np
    import onnxruntime as ort
    from tokenizers import Tokenizer

    model = folder / "model.onnx"
    vocabulary = folder / "tokenizer.json"
    if (digest(model) != "98a01d88b7de996cdea58c32ca71208c09968d143798814b2ea09d3439dc334f" or
            digest(vocabulary) != "2c3387be76557bd40970cec13153b3bbf80407865484b209e655e5e4729076b8"):
        raise ValueError("Vérifier la révision du modèle MiniLM et du vocabulaire.")
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    session = ort.InferenceSession(str(model), options, providers=["CPUExecutionProvider"])
    tokenizer = Tokenizer.from_file(str(vocabulary))
    tokenizer.enable_truncation(max_length=128)
    tokenizer.enable_padding(pad_id=tokenizer.token_to_id("<pad>"), pad_token="<pad>")
    texts = [" ".join([w["title"], ", ".join(w.get("kw", [])[:8]), w.get("abstract") or ""]) for w in works]
    order = sorted(range(len(works)), key=lambda i: len(texts[i]))
    vectors = np.zeros((len(order), 384), dtype=np.int8)
    for start in range(0, len(order), 32):
        batch = order[start:start+32]
        tokens = tokenizer.encode_batch([texts[i] for i in batch])
        ids = np.asarray([t.ids for t in tokens], dtype=np.int64)
        masks = np.asarray([t.attention_mask for t in tokens], dtype=np.int64)
        states, = session.run(None, {"input_ids": ids, "attention_mask": masks,
                                     "token_type_ids": np.zeros_like(ids)})
        # La normalisation élimine le facteur 1/n du pooling moyen.
        sums = (states * masks[:, :, None]).sum(axis=1)
        peaks = np.max(np.abs(sums), axis=1, keepdims=True)
        if not np.all(np.isfinite(peaks) & (peaks > 0)):
            raise ValueError("Vecteur invalide")
        vectors[batch] = np.rint(127 * sums / peaks).astype(np.int8)
        if start % 1024 == 0:
            print(start + len(batch), "/", len(order), flush=True)
    return {"model": MODEL, "revision": REVISION, "size": 384,
            "vectors": base64.b64encode(vectors.tobytes()).decode()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", type=Path, required=True)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    corpus = json.loads(args.corpus.read_text(encoding="utf-8"))
    checksum = digest(args.corpus)
    index = encode(corpus["works"], args.model)
    write(args.output, {**index, "checksum": checksum})
