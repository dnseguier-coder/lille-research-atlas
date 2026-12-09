# mentions

Dix notices J Dupont donnent dix fiches en v1 et dix mentions sans fiche en v2. La fusion par initiale produit des fausses attributions. Préférer les mentions séparées, conserver les travaux sans personne résolue. Test `python -m unittest discover -s tests`.

Référence de départ `3235b24`. Diagnostics reproductibles via `python tests/audit/audit_identity.py` et `python tests/audit/audit_corpus_local.py chemin/vers/corpus.json`. Décision expérimentale à valider par le porteur.
