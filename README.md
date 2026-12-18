# Lille Research Atlas (alpha)

Moteur de recherche et carte de la recherche lilloise, toutes disciplines, construit **exclusivement sur des sources publiques circonscrites** : trouver la bonne personne par requête en langage naturel, avec justification sourcée ; en sous-produit, tendances et signaux faibles. Idée : Xavier Biardeau. Interface FR/EN.

## Atelier et observatoire

Ouvrir `#/project` pour préciser la question, puis sélectionner deux pistes. Le sujet et la méthode sont recherchés séparément dans les notices locales. Un libellé de discipline exact sélectionne les travaux classés dans ce domaine. Les autres requêtes exigent tous les concepts dans une même notice. La rédaction utilise des modèles de phrases modifiables. L’objectif et le contexte cadrent la note. Aucune requête vers un modèle distant.

Choisir une fiche de départ permet d’écarter les fiches partageant au moins une notice avec elle sur toute l’édition de partenaires. Une relation antérieure peut manquer au corpus. Le classement présente d’abord des travaux distincts, puis tient compte de la présence du sujet dans la fiche, des mots-clés partagés entre les deux références et du score lexical. Vérifier les contributions individuelles auprès des intéressés. Les sélections de l’atelier sont en mémoire et la note s’exporte en texte.

L’observatoire `#/trends` utilise une série de titres indépendante de l’index de partenaires. HAL couvre les notices dont une structure répond à `structName_t:Lille`, par année de production. Les croisements comptent les doubles classements de notices. Les thèmes sont des expressions régulières explicites appliquées aux titres. Chaque part utilise comme dénominateur toutes les notices de l’année dans le périmètre choisi avant le filtre textuel. La variation est en points de pourcentage. Les écarts de dépôt, d’indexation et de couverture limitent les comparaisons. PubMed reste une série séparée.

### Reconstruire l’édition privée

Depuis la racine du dépôt, avec Python 3.12, lancer les commandes ci-dessous. Le fichier historique de la branche principale apporte les titres PubMed. Pour HAL seul, omettre la deuxième commande et l’option `--pubmed`. Le cache de collecte conserve chaque année validée. Utiliser un nouveau dossier de cache pour actualiser les données.

```sh
python -m ingest.run --sources pubmed,hal,ctgov --from 2025 --to 2025 --strict --only-dated --output ../annuel.json
git show 94d30597832b5043b563f73808322ce3fc195717:site/data/corpus.json > ../historique.json
python -m ingest.observatory --start 2020 --end 2025 --cache ../hal-cache --pubmed ../historique.json --output ../observatoire.json
python -m tools.edition --corpus ../annuel.json --history ../observatoire.json --output ../Atlas-Lille
python -m http.server 3000 --bind 127.0.0.1 --directory ../Atlas-Lille/site
```

Utiliser un dossier de sortie neuf hors du dépôt. Le HTML autonome, le ZIP et le dossier site incluent le corpus nominatif. Garder ces fichiers en accès privé. L’édition créée par cette commande est indépendante de la publication GitHub Pages. Le dépôt seul conserve le jeu de 15 articles et la vue de mots-clés.

Tests complémentaires : `node tests/consortium.cjs` et `node tests/project.cjs`.

## Version autonome

Pour essayer la démo, exécuter `python tools/standalone.py --output ../Atlas.html`, puis ouvrir le fichier dans Edge, Chrome, Firefox ou Safari récent. Le fichier contient les données compressées, la mise en page et le moteur. Il se consulte sans serveur. Seuls les liens vers les sources nécessitent Internet.

Pour une année locale sans clé OpenAlex, utiliser une copie de travail privée et lancer `python -m ingest.run --sources pubmed,hal,ctgov --from 2025 --to 2025 --strict --only-dated --output ../annuel.json`, puis `python tools/standalone.py --corpus ../annuel.json --output ../Atlas.html`. Conserver ces deux fichiers hors du dépôt public. L’option `--only-dated` exclut les notices dont l’année extraite ne correspond pas à la période demandée. Les volumes évoluent avec les mises à jour des bases.

L’interface recherche un thème, un nom ou un ORCID et filtre par structure, source et discipline. Une carte permet de suivre jusqu’à huit co-auteurs par fiche. Les périodes courtes donnent une fréquence des thèmes sans extrapolation temporelle. Les résultats déclarés sont locaux et non authentifiés.

## Principes

- **Aucune donnée générée.** Chaque résultat renvoie à une publication, un essai ou un projet vérifiable. Hors corpus, le moteur répond « non trouvé ».
- **Périmètre :** toutes disciplines, domaine affiché quand disponible (OpenAlex, HAL), essais identifiés séparément ; affiliations CHU de Lille, Université de Lille, Inserm (Lille), Institut Pasteur de Lille, Centre Oscar Lambret (+ « Lille (autre) », signalé, désactivable avec `--strict`).
- **Deux couches séparées :** *publique* (sources, vérifiable) et *déclarée* (versée par le chercheur identifié par ORCID : mots-clés, méthodes, plateformes, besoins, projets, documents), toujours étiquetée « déclaré ».
- **Pas de donnée personnelle hors sources publiques** ; adresses e-mail des affiliations supprimées à l'ingestion.

## État de l'alpha v0

| Élément | État |
|---|---|
| Moteur (BM25 par concepts, expansion FR→EN, agrégation par chercheur, seuil « non trouvé ») | testé sur échantillon réel |
| Site FR/EN : recherche, fiche chercheur, carte, tendances, besoins, profil déclaré, évaluation | testé en navigateur |
| Ingestion PubMed, OpenAlex, HAL, ClinicalTrials.gov | petites pages contrôlées, collecte exhaustive à valider |
| theses.fr, Pépite, ANR, CORDIS, brevets, annuaires de labos | non implémenté (`ingest/sources/todo.py`) |
| Connexion ORCID | **simulée** (format + clé de contrôle). OAuth réel = étape suivante |
| Données déclarées | stockées dans le navigateur ; partage par export/import JSON |
| Embeddings sémantiques, réponse rédigée par LLM | non inclus (v0 lexical) |

Le corpus fourni (`site/data/corpus.json`) est un **jeu de démonstration** : 15 articles PubMed de neuro-urologie (`data/seed/`). Une bannière l'indique tant que le premier moissonnage n'a pas eu lieu.

## Mise en route

1. Lancer `python -m unittest discover -s tests` puis `node tests/engine.cjs`. Python 3.12+ et Node 22+.
2. Essayer `python -m ingest.run --probe --from 2025 --to 2025` (cinq notices maximum par source, aucun fichier écrit). Dans Actions, lancer manuellement en laissant **ingest** décoché. Un sondage valide les formats, il ne mesure pas la couverture.
3. Pour une collecte privée, travailler dans une copie locale, renseigner `OPENALEX_API_KEY` (indispensable pour le curseur), `ATLAS_MAILTO` et éventuellement `NCBI_API_KEY` dans l’environnement. Tester d’abord `python -m ingest.run --strict --from 2025 --to 2025`. Le fichier local de démonstration est remplacé seulement après succès. Ne pas le pousser. Un dépassement de `--max-works` bloque l’écriture. Les années portent sur la publication ou sur le début des essais.
4. Lancer `python -m http.server --bind 127.0.0.1 --directory site`. Vérifier des attributions par source, les volumes, les homonymes, le poids et les requêtes. Les essais ne renseignent que les responsables globaux avec affiliation locale reconnue. Les domaines HAL sont issus du [référentiel HAL](https://api.archives-ouvertes.fr/ref/domain/?q=*:*&fq=level_i:0).
5. Avant toute ouverture, documenter responsable, finalités, base légale et mise en balance, information des personnes, droits et exclusions durables, conservation, hébergement, transferts et droits de diffusion des résumés. Ne saisir aucune donnée patient ni document confidentiel. Le stockage local et les exports ne sont pas confidentiels.
6. **Publication désactivée par défaut.** Après validation, choisir GitHub Actions comme source Pages, renseigner les secrets ci-dessus et la variable `ATLAS_MAILTO`. Activer `ATLAS_PUBLISH=true` autorise à la fois la collecte et publication du lundi et le lancement manuel coché sur main. Un push sur main ne fait que tester. Le site est déployé depuis un artefact, sans commit du corpus. Une erreur laisse la version en ligne inchangée.

## Protocole d'évaluation (critère de réussite)

Onglet **Évaluation** : 10 requêtes de neuro-urologie (`site/data/queries.json`), dont un témoin hors périmètre (« non trouvé » attendu, contrôlé automatiquement). Chaque évaluateur (Xavier, Denis) juge les 5 premiers résultats par requête (pertinent / hors sujet) puis exporte le JSON. À fixer avant lecture : seuil de réussite (proposition : au moins 3 pertinents sur 5 pour 7 requêtes sur 9).

## Limites connues

- La recherche repose sur les publications : elle trouve des **sujets**, pas des **rôles** (« biostatisticien » remontera les auteurs d'études multicentriques, pas les biostatisticiens). C'est la couche déclarée qui doit porter les compétences.
- Identités séparées par ORCID valide, sinon nom complet normalisé ou mention isolée pour les initiales. Risque de fiches scindées et d’homonymes parfaits. Les ORCID HAL non reliés sont ignorés.
- Pas d'authentification réelle : ne pas considérer les profils déclarés comme vérifiés.

## Feuille de route

1. Vérifier la première collecte complète, corriger les sources, ajouter theses.fr / Pépite / ANR / CORDIS / brevets.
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
