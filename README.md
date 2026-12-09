# Lille Research Atlas (alpha)

Moteur de recherche et carte de la recherche biomédicale lilloise, construit **exclusivement sur des sources publiques circonscrites** : trouver la bonne personne par requête en langage naturel, avec justification sourcée ; en sous-produit, tendances et signaux faibles. Idée : Xavier Biardeau. Interface FR/EN.

## Principes

- **Aucune donnée générée.** Chaque résultat renvoie à une publication, un essai ou un projet vérifiable. Hors corpus, le moteur répond « non trouvé ».
- **Périmètre :** santé/biomédical ; affiliations CHU de Lille, Université de Lille, Inserm (Lille), Institut Pasteur de Lille, Centre Oscar Lambret (+ « Lille (autre) », signalé, désactivable avec `--strict`).
- **Deux couches séparées :** *publique* (sources, vérifiable) et *déclarée* (versée par le chercheur identifié par ORCID : mots-clés, méthodes, plateformes, besoins, projets, documents), toujours étiquetée « déclaré ».
- **Pas de donnée personnelle hors sources publiques** ; adresses e-mail des affiliations supprimées à l'ingestion.

## État de l'alpha v0

| Élément | État |
|---|---|
| Moteur (BM25 par concepts, expansion FR→EN, agrégation par chercheur, seuil « non trouvé ») | testé sur échantillon réel |
| Site FR/EN : recherche, fiche chercheur, carte, tendances, besoins, profil déclaré, évaluation | testé en navigateur |
| Ingestion PubMed, OpenAlex, HAL, ClinicalTrials.gov | **écrite, non exécutée en réseau** (bloqué depuis l'environnement de développement) : premier run à vérifier |
| theses.fr, Pépite, ANR, CORDIS, brevets, annuaires de labos | non implémenté (`ingest/sources/todo.py`) |
| Connexion ORCID | **simulée** (format + clé de contrôle). OAuth réel = étape suivante |
| Données déclarées | stockées dans le navigateur ; partage par export/import JSON |
| Embeddings sémantiques, réponse rédigée par LLM | non inclus (v0 lexical) |

Le corpus fourni (`site/data/corpus.json`) est un **jeu de démonstration** : 15 articles PubMed de neuro-urologie (`data/seed/`). Une bannière l'indique tant que le premier moissonnage n'a pas eu lieu.

## Mise en route

1. **GitHub Pages :** Settings → Pages → Source : *GitHub Actions*.
2. **Optionnel :** variable de dépôt `ATLAS_MAILTO` (votre e-mail, politesse envers les API), secret `NCBI_API_KEY` (débit PubMed).
3. **Premier moissonnage :** onglet Actions → « Moissonnage et déploiement » → *Run workflow* (ingest coché). Le workflow commit `site/data/corpus.json` puis déploie. Ensuite : rafraîchissement chaque lundi.
4. Si une source échoue (format d'API différent de celui attendu, notamment **HAL**), le run continue avec les autres et `meta.sources` du corpus l'indique ; corrigez le module concerné dans `ingest/sources/`.

En local : `python -m ingest.run` puis `cd site && python -m http.server` (ne pas ouvrir en `file://`).

## Protocole d'évaluation (critère de réussite)

Onglet **Évaluation** : 10 requêtes de neuro-urologie (`site/data/queries.json`), dont un témoin hors périmètre (« non trouvé » attendu, contrôlé automatiquement). Chaque évaluateur (Xavier, Denis) juge les 5 premiers résultats par requête (pertinent / hors sujet) puis exporte le JSON. À fixer avant lecture : seuil de réussite (proposition : au moins 3 pertinents sur 5 pour 7 requêtes sur 9).

## Limites connues

- La recherche repose sur les publications : elle trouve des **sujets**, pas des **rôles** (« biostatisticien » remontera les auteurs d'études multicentriques, pas les biostatisticiens). C'est la couche déclarée qui doit porter les compétences.
- Dédoublonnage des auteurs : ORCID si présent, sinon nom + initiale. Risque d'homonymes ; noms composés fragiles.
- Pas d'authentification réelle : ne pas considérer les profils déclarés comme vérifiés.

## Feuille de route

1. Vérifier le premier moissonnage, corriger les sources, ajouter theses.fr / Pépite / ANR / CORDIS / brevets.
2. Embeddings (modèle multilingue) précalculés dans Actions, recherche hybride dans le navigateur.
3. ORCID OAuth + base partagée pour la couche déclarée (besoins, profils) ; cadrage RGPD avant ouverture.
4. Synthèse rédigée bornée au corpus, avec citations obligatoires.

## Structure

```
ingest/      moissonnage et construction du corpus (Python, stdlib)
site/        site statique (engine.js = moteur, app.js = interface)
tools/       seed_from_mcp.py (jeu de démonstration)
data/seed/   échantillon PubMed source du jeu de démonstration
```
