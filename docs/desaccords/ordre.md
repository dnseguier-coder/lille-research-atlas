# ordre

Le tri des clés canoniques perd l’ordre, même si les identifiants finaux ne sont pas triés. Tester avec test_positions. La v2 retient le rang et la taille par notice source, avec correspondant inconnu si absent. Comparer le compte brut et la somme de 1/(n−1), une contribution par paire et travail, poids minimal en cas de tailles discordantes. Une équipe tronquée biaise ce poids.

Référence de départ `3235b24`. Diagnostics reproductibles via `python tests/audit/audit_identity.py` et `python tests/audit/audit_corpus_local.py chemin/vers/corpus.json`. Décision expérimentale à valider par le porteur.
