# Audit multi-agents — Lille Research Atlas — 20/12/2026

**Objet audité** : branche `codex/atlas-recherche-transversale` @ `41648df` (19/12, la plus avancée), plus l'état de `main` (`94d3059`).
**Méthode** : un coordinateur (Claude) et quatre relecteurs Claude indépendants, chacun sur un axe, en lecture seule. Chaque relecteur a lu le README avant le code. Les rapports détaillés sont dans ce dossier.
**Preuves** : [L] lu, [E] exécuté, [M] mesuré, [S] supposé.
**Limites** : relecteurs du même modèle, donc pas d'indépendance de modèle (contre-relecture externe proposée en fin de document). Pas de réseau vers les API. Données réelles mesurées uniquement en agrégats sur le corpus déjà public `94d3059`, sans en reproduire aucun nom.

## 0. Urgence : données nominatives publiques

- Le dépôt est **public**. Sur `main`, `94d3059` contient le corpus réel : 59 038 travaux, 24 542 fiches nommées, 45 555 résumés, 15 adresses e-mail [M].
- Origine : le workflow de l'alpha v0 (ma première version), resté sur `main`. Il est planifié chaque lundi à 03:17 UTC, avec `contents: write` et `git push` [L][M]. Le passage du 14/12 a commité le corpus, puis a échoué sur Pages, qui n'est pas activé [M].
- Le README de la branche Codex s'appuie sur ce commit (`git show 94d3059…`), ce qui freine sa purge.
- **Actions du porteur** : (1) désactiver le workflow ; (2) rendre le dépôt privé ; (3) décider de la purge de l'historique (`git filter-repo` + force-push + support GitHub) ; (4) consigner l'incident et demander l'avis du DPO.

## 1. Avis général

La branche a beaucoup progressé en fonctionnalités : atelier de collaborations, chemins par intermédiaires, observatoire HAL/PubMed, comparaison sémantique MiniLM locale, note de réunion. Elle a aussi progressé en robustesse : pagination HAL par curseur, CSP stricte, exports CSV protégés, aucune faille XSS trouvée sur un corpus piégé [E].

Mais elle ajoute des étages sur des fondations non réparées.

- **L'identité reste le point faible**, et la nouvelle couche historique l'aggrave : elle rattache des signatures anciennes à une fiche sur le seul nom [E].
- **L'évaluation reste circulaire** : le dictionnaire et les règles sont calés sur les requêtes de test [M].
- **Les indicateurs annoncés ne prouvent pas ce qu'ils suggèrent** : backtest comparé à une base proche du hasard, « expressions en hausse » sans test statistique [E].
- **Branches divergentes** : `identite-v2-experimentale`, qui contenait les correctifs de l'audit du 09/12, n'a pas été fusionnée dans `atlas-recherche-transversale`. Ces correctifs y sont perdus. Exemple : une affiliation « Univ. Lille … ; ULB, Belgium » est encore rejetée [E].

## 2. Notes /10

| Axe | Note | Motif principal |
|---|---|---|
| Identité des chercheurs | **4** | Homonymes fusionnés (`lille.py:199`) ; rattachement historique au nom seul (`links.py:107-112`), utilisé par défaut dans les chemins [E] |
| Collecte | **6** | Plus de plafond HAL, pagination contrôlée [E]. Pas de reprise sur `IncompleteRead`, caches partiels acceptés, `--strict` exclut 8 % des fiches [E][M] |
| Moteur et évaluation | **4** | Évaluation circulaire ; FR hors domaine 4/22 contre EN 18/22 ; négation inversée ; un article de 30 auteurs occupe 9 des 10 premières places [E] |
| Indicateurs (backtest, signaux) | **3** | Base de comparaison triviale ; 70-77 % des succès sont intra-labo ; 20 « hausses » renvoyées même sans tendance [E] ; artefact de +46 % dans l'observatoire [M] |
| Sécurité du code | **8** | XSS, liens, `</script>`, CSV : 0 faille sur 25 parcours piégés [E] ; CSP en place |
| RGPD et publication | **2** | Corpus nominatif public ; aucune notice, opposition ni liste d'exclusion ; résumés redistribués |
| Interface et accessibilité | **5,5** | Requête phare dominée par des fiches à initiales, toutes à « 100 % » [E] ; 11 champs sans étiquette ; régressions d'accessibilité corrigées le 09/12 |
| Performance et maintenabilité | **5** | Index reconstruit à chaque ouverture : 10 s sur téléphone simulé à 10 000 travaux [M] ; 12 globales, état partagé par 4 modules, pas de test d'interface en CI |

**Global : 4,5/10.** Démonstrateur riche, pas encore un instrument fiable pour orienter des chercheurs.

## 3. Anomalies prioritaires (détail et correctifs dans les rapports d'axe)

| # | Gravité | Lieu | Constat | Preuve |
|---|---|---|---|---|
| 1 | Critique | `main` workflow / dépôt public | Corpus nominatif publié, nouveau commit chaque lundi | [M] |
| 2 | Critique | `ingest/links.py:107-112` | Signature historique rattachée sur le nom seul, y compris à une fiche ORCID | [E] |
| 3 | Critique | `ingest/lille.py:199-200` | Homonymes sans ORCID fusionnés | [E] |
| 4 | Critique | `engine.js:14-80`, `project.js:42`, `consortium.js:25` | Règles et dictionnaire calés sur les requêtes de test | [M][E] |
| 5 | Important | `atlas.js:140`, `app.js:141-148` | Recherche principale : fiches à initiales en tête, score relatif à 100 % | [E] |
| 6 | Important | `observatory.py` | Travaux PubMed classés sous identifiant HAL ignorés : +46 % artificiel entre 2020 et 2022 | [M] |
| 7 | Important | `tools/backtest.cjs`, README | 16,3 % contre 7,4 % : la base vaut le hasard ; les voisins communs donnent ~20 % | [E] |
| 8 | Important | `site/signals.js` | Toujours 20 « hausses », sans test ni correction des comparaisons multiples | [E] |
| 9 | Important | Branches | Correctifs du 09/12 et identité v2 non fusionnés | [E] |
| 10 | Important | `ingest/lille.py` | `--strict` et `signatures()` écartent CNRS, Centrale, Catholique, GHICL, Villeneuve-d'Ascq ; « Catholic University » classée Université de Lille | [E][M] |
| 11 | Important | `ingest/netget.py`, caches | Coupure réseau = collecte entière abandonnée ; cache partiel accepté sans contrôle | [E] |
| 12 | Important | Fusion vers `main` | Conflit sur `corpus.json` : risque de garder le corpus réel ; aucun contrôle CI que le corpus versionné est la démo | [E] |
| 13 | Moyen | `index.html`, profil | 11 champs sans étiquette ; carte SVG : 12 violations | [E] |
| 14 | Moyen | `project.js:51`, atelier | « Explorer » fige l'écran jusqu'à 2,4 s, menu de 16 000 fiches | [M] |
| 15 | Moyen | `lille.py` | Ordre des auteurs perdu ; un DOI de supplément partagé crée une fausse cosignature | [E] |

## 4. Recommandations (ordre d'exécution)

1. **Confiner les données** (aujourd'hui) : workflow désactivé, dépôt privé, décision sur la purge, contrôle CI qui refuse tout `corpus.json` de plus de 100 travaux.
2. **Une seule branche de référence** : fusionner `identite-v2-experimentale` et les correctifs du 09/12 dans la branche active, avant tout nouveau module.
3. **Identité à indices multiples** : nom + structure, coauteur ou discipline, avec un statut certain / probable / ambigu. Aucun lien historique ni chemin sur la base du nom seul. Mentions à initiales retirées de la recherche principale.
4. **Évaluation honnête** : jeu de requêtes gelé, écrit par des tiers et hors domaine neuro-urologie. Bases de comparaison publiées (hasard, voisins communs) avec intervalles de confiance. Test binomial et correction de Benjamini-Hochberg pour les signaux, avec un code prêt dans `/tmp/review/moteur/signals_synth.cjs`, à verser au dépôt.
5. **RGPD avant toute démonstration hors du binôme** : notice art. 14, procédure d'opposition et de rectification avec liste d'exclusion appliquée à la collecte, extraits de résumé courts, avis du DPO.
6. **Performance** : index précalculé à la construction, atelier dans un Web Worker avec indicateur de progression.

## 5. Ce qui est solide

Sécurité du code côté navigateur [E]. CSP stricte. Exports CSV protégés contre les formules. Pagination HAL et découpage PubMed testés. Dénominateurs de l'observatoire corrects [L]. Année en cours refusée à l'ingestion. Mise en page mobile sans débordement [E]. Prudence affichée (« à vérifier », limites décrites dans le README). Tous les tests existants passent (13 Python, 4 Node) [E], mais aucun ne vérifie l'exactitude des identités ni la pertinence.

## 6. Contre-relecture externe

Voir `PROMPT-RELECTURE-EXTERNE.md`, à coller dans une IA d'un autre fournisseur avec accès au dépôt.
