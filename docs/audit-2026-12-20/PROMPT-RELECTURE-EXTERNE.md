# Consigne de contre-relecture externe (à coller dans une IA d'un autre fournisseur)

Tu es relecteur indépendant d'un prototype open source. Dépôt : https://github.com/dnseguier-coder/lille-research-atlas, branche `codex/atlas-recherche-transversale`. Lis d'abord `README.md`, puis `docs/audit-2026-12-20/SYNTHESE.md` sur la branche `claude/audit-independant` : c'est l'audit d'un premier relecteur (Claude).

Ta mission n'est pas de répéter cet audit : **cherche à le réfuter**.

1. Pour chacune des 15 anomalies du tableau, dis si tu la confirmes, la contestes ou la nuances, avec fichier:ligne et un test reproductible quand c'est possible.
2. Liste ce que l'audit a **manqué**. Priorités : attributions erronées de chercheurs (plus graves qu'un doublon), biais de classement, fausses tendances, fuites de données nominatives, défauts de la chaîne GitHub Actions.
3. Les notes /10 sont-elles trop sévères ou trop indulgentes ? Justifie.
4. Distingue toujours ce que tu as lu, exécuté, mesuré ou supposé.

Contraintes : ne pousse rien et n'ouvre aucune issue ni pull request. Ne reproduis aucun nom de chercheur issu du commit `94d3059`, qui contient des données personnelles publiées par erreur. Réponds en français, en 1 500 mots maximum, dans un tableau suivi d'une conclusion.
