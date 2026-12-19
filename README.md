# Lille Research Atlas (alpha)

Moteur de recherche et carte de la recherche lilloise, toutes disciplines, construit **exclusivement sur des sources publiques circonscrites** : trouver la bonne personne par requête en langage naturel, avec justification sourcée ; en sous-produit, tendances et signaux faibles. Idée : Xavier Biardeau. Interface FR/EN.

## Atelier, réseau et observatoire

1. Dans `#/project`, commencer par une question libre ou un sujet court. Le bouton de repérage propose des groupes de mots attestés dans le corpus. On choisit le sujet, une méthode facultative et une fiche de départ. Le modèle de phrase reste modifiable. Sans méthode, une édition avec index MiniLM suggère des mots-clés accompagnés de leurs publications.
2. Examiner chaque recommandation. Les filtres permettent d’écarter les notices communes connues, de restreindre les candidats aux fiches avec ORCID ou d’inclure les signatures incomplètes. On peut retenir plusieurs méthodes dans la même note de réunion. Changer de sujet réinitialise la sélection.
3. Dans `#/map`, explorer les contacts par un intermédiaire ou chercher un chemin vers un nom ou un ORCID. Le dessin affiche huit voisins au maximum et la liste dépliable donne toutes les références retenues. Une option isole les personnes dont les disciplines renseignées ne se recouvrent pas avec celles du point de départ. Les affiliations datent de la publication.
4. Dans `#/trends`, examiner une discipline, un croisement, un thème, une expression en hausse ou un filtre libre. Choisir une case pour accéder aux titres, aux fiches disponibles et à l’atelier. L’export CSV porte sur la sélection appliquée, avec les effectifs et les dénominateurs. Les colonnes de parts utilisent le point décimal.
5. Pour tester avec des chercheurs, les avis de l’atelier restent dans la mémoire de l’onglet. Chaque changement de question, de fiche ou de filtre suivi d'un nouveau classement ouvre une nouvelle série. L’export JSON contient le numéro de série, les rangs, les avis et les identifiants des fiches et notices. Il permet de retrouver des personnes et doit rester privé. La note de réunion inclut le texte du projet.

### Interpréter les résultats

- **Atelier.** Le sujet et la méthode exigent chacun la présence des concepts dans une même notice ou un libellé de discipline exact. La recherche « traitement du signal » exige l’expression française ou anglaise. Les deux ensembles de travaux peuvent être différents. Le classement retient jusqu’à trois références par fiche et compare les travaux par similarité cosinus des vecteurs quand ils sont disponibles. Il intègre également les indices lexicaux du contexte et de la question, les mots-clés communs, le score lexical de méthode et la couverture du sujet. Une référence distincte passe avant les répétitions. La pertinence scientifique, le rôle et la disponibilité restent à confirmer.
- **Historique.** Les signatures locales sont reliées aux fiches actuelles par ORCID commun ou par nom complet normalisé unique et sans conflit détecté. Les initiales seules ne suffisent pas. Une notice historique et une fiche peuvent être attribuées à des homonymes. Les archives HAL et PubMed peuvent décrire un même travail. Une relation absente du corpus peut exister. Les chemins utilisent au plus quatre liens de cosignature, excluent les essais et évitent les signatures incomplètes comme intermédiaires. Le classement à deux liens additionne les inverses du nombre de voisins de chaque intermédiaire commun.
- **Observatoire.** HAL couvre les titres répondant à `structName_t:Lille` par année de production. Les croisements mesurent le double classement des notices. Les thèmes reposent sur un lexique français et anglais. La vue exploratoire extrait jusqu’à vingt expressions de deux mots après filtrage de termes génériques. Elle exige une hausse de part et douze titres récents au minimum, avec au moins deux années représentées en mode triennal. Les formulations, langues et variantes restent distinctes. Les séries HAL et PubMed sont traitées séparément.
- **Comparaison.** On divise la somme des effectifs d’une période par le volume total de la même période, après les filtres de discipline et type, avant le filtre textuel. On affiche le changement en points de pourcentage. Une année sans dénominateur empêche la comparaison de la période. Les pratiques de dépôt et les délais d’indexation peuvent influer sur les variations. Les hausses sont descriptives.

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

### Ajouter l’historique des signatures et la comparaison multilingue

Ces deux options sont indépendantes. Les commandes suivantes utilisent les deux séries de titres ci-dessus et un environnement Python 3.12. Le modèle [MiniLM multilingue](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) est téléchargé en local à une révision fixée. Les empreintes des fichiers sont contrôlées avant le calcul sur CPU. Les textes restent locaux.

```sh
python -m ingest.links --cache ../signatures --source hal --start 2020 --end 2024
python -m ingest.links --cache ../signatures --source pubmed --start 2020 --end 2024
python -m pip install numpy==2.3.5 tokenizers==0.22.1 onnxruntime==1.23.2
mkdir -p ../minilm
base=https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2/resolve/e8f8c211226b894fcb81acc59f3b34ba3efd5f42
curl -fL "$base/onnx/model_quint8_avx2.onnx" -o ../minilm/model.onnx
curl -fL "$base/tokenizer.json" -o ../minilm/tokenizer.json
python -m tools.embeddings --corpus ../annuel.json --model ../minilm --output ../vecteurs.json
python -m tools.edition --corpus ../annuel.json --history ../observatoire.json --signatures ../signatures --vectors ../vecteurs.json --output ../Atlas-Lille-Plus
```

Le calcul porte sur les 128 premiers jetons du titre, des huit premiers mots-clés et du résumé disponibles, pris ensemble. Les vecteurs de 384 dimensions sont quantifiés sur 8 bits signés. La construction vérifie la correspondance avec le fichier annuel. L’atelier compare localement ces vecteurs de publications. La question libre est traitée par des règles lexicales. Cette édition ne fournit ni modèle génératif ni contrôle d’accès institutionnel.

### Contrôles de l’édition

```sh
python -m unittest discover -s tests
for script in tests/*.cjs; do node "$script"; done
node tools/compare.cjs ../Atlas-Lille-Plus/site/data/corpus.json
node tools/backtest.cjs ../signatures
```

- `compare.cjs` fait varier le sujet à méthode constante. La diversité des cinq premiers résultats mesure la sensibilité du classement. Pour juger la pertinence, utiliser des questions et avis de chercheurs.
- `backtest.cjs` utilise uniquement les noms complets normalisés des signatures locales HAL, indépendamment du répertoire 2025. Avec les liens 2020–2022, il propose cinq noms jamais associés à la fiche dans cette fenêtre. Il vérifie ensuite si au moins un nom apparaît dans une nouvelle cosignature 2023–2024. Les identifiants HAL et les DOI déjà vus sont écartés du jeu de vérification. La comparaison locale utilise les mêmes candidats triés par nombre de voisins. La mesure porte sur toutes les fiches ayant cinq suggestions, y compris les personnes qui ne republient pas. Les doublons, homonymes et collaborations déjà engagées limitent l’interprétation.
- Sur la collecte de travail de décembre 2026, 1 245 fiches sur 7 644 satisfont ce critère (16,3 %), contre 563 (7,4 %) avec le tri local par degré. Il s’agit d’un contrôle rétrospectif des contacts par intermédiaire. Il ne valide pas les transferts de méthodes.
- Le test d’interface optionnel utilise Playwright Python et Chromium. Avec l’édition complète 2025 et ses archives, lancer `python tests/browser_private.py ../Atlas-Lille-Plus/Atlas.html --chromium /usr/bin/chromium`. Le scénario intercepte uniquement le chargement du HTML, coupe le réseau puis vérifie les parcours, les téléchargements et le passage en anglais.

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
| Comparaison sémantique de publications | MiniLM local facultatif, sans génération de réponse |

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
