# Axe sécurité, confidentialité, RGPD, chaîne de publication

Branche @ 41648df, audit du 20/12/2026 vers 22 h 20 UTC. Scripts et sorties dans `/tmp/review/secu/`. `/tmp/wt3` n'a pas été modifié.

## Anomalies (triées par gravité)

| # | Gravité | Lieu | Constat et preuve | Correction |
|---|---|---|---|---|
| C1 | **Critique** | `origin/main:.github/workflows/deploy.yml` (workflow actif) | Le cron `17 3 * * 1` reste actif, avec `contents: write` et `git push` du corpus. Le lancement planifié 49374039615 du 14/12 a réussi la collecte et l'étape « Enregistrer le corpus » : c'est le commit 94d3059 de `atlas-bot`. Il a ensuite échoué sur `configure-pages` (`has_pages=false`). Le dépôt est public. **Prochain lancement : lundi 21/12 à 03:17 UTC, soit environ 5 h après cet audit.** Il produira un nouveau commit nominatif public. [M] (`gh api …/runs`, `…/jobs`) | Désactiver le workflow tout de suite (Settings › Actions ou `gh workflow disable`). Sinon, pousser sur main un correctif minimal : sans `schedule`, avec `contents: read`. |
| C2 | **Critique** | `README.md:26` | Le README demande d'extraire le corpus par `git show 94d3059…`. Conséquences : (a) le pipeline dépend d'un commit à purger, ce qui décourage la remédiation ; (b) le SHA est affiché sur une branche publique ; (c) données figées, sans rectification ni opposition ; (d) instantané `strict: False` (2 012 fiches « autre »), dont les résumés contiennent 15 adresses e-mail [M], car `main` ne les filtrait pas (la branche filtre, `lille.py:223`). Seuls année, PMID et titre sont repris (`observatory.py:67-72`) : minimisation correcte [L]. | Exporter hors dépôt les seuls triplets [année, PMID, titre]. Purger l'historique : `git filter-repo`, force-push de toutes les branches, demande au support GitHub pour les vues en cache et les SHA orphelins (0 fork constaté [M]). Retirer le SHA du README. Consigner l'incident au registre des violations et demander l'avis du DPO. |
| I1 | Important | Fusion dans main ; `ingest/run.py:15,30` ; `tools/standalone.py:45` ; `.gitignore` | La fusion vers main ne produit qu'**un conflit : `site/data/corpus.json`** [E] (`git merge-tree`). Une résolution « ours » laisse 59 038 travaux en HEAD, et aucun test CI ne vérifie que le corpus versionné est le jeu démo. `ingest.run` écrit par défaut dans le dépôt (README §3, l. 99). `standalone.py` n'interdit que `site/` : `--output Atlas.html` à la racine est accepté. `.gitignore` ne couvre ni `*.html`, ni `*.zip`, ni les caches. [L] | Ajouter un test CI : `meta.seed is True` et fichier de moins de 1 Mo. Sortie par défaut hors dépôt. Même refus que `edition.py` (`is_relative_to(SITE.parent)`). Compléter `.gitignore`. |
| I2 | Important | `ingest/*`, `site/atlas.js:226-241` | Le cadre RGPD n'est pas implémenté. Aucune liste d'exclusion ou d'opposition dans l'ingestion (grep négatif). La page « Sources et confidentialité » ne nomme ni responsable, ni finalité, ni base légale, ni contact, ni droits (art. 13-14, 21). Classer des personnes et inférer des contacts « par intermédiaire » est un traitement nouveau. Faire circuler le HTML ou le ZIP vaut diffusion. [L] | Créer `exclusions.json` (ORCID, idHal, nom), appliqué dans `lille.py` et `links.attach`, avec un test. Ajouter une notice art. 14 dans « À propos » et le README. Inscrire le traitement au registre. Consulter les DPO du CHU et de l'Université avant l'alpha. |
| I3 | Important | `deploy.yml:49-56,61,74` (branche) | La publication ne dépend que de la variable `ATLAS_PUBLISH`. L'environnement `github-pages` n'a ni relecteur requis ni contrôle de contenu. Une fois activée, chaque lundi publie sans relecture humaine le corpus complet (résumés compris) sur un github.io public. [L] | Imposer des « required reviewers » sur l'environnement. Ajouter une étape qui vérifie les champs autorisés, le volume et l'absence de résumés. Publier une édition minimisée. |
| M1 | Moyen | `lille.py:135,223` | Les résumés (jusqu'à 1 400 caractères) sont redistribués dans le HTML et le ZIP. Il y en a 45 555 (902 caractères en moyenne) dans 94d3059 [M]. Droit d'auteur des éditeurs. **Non corrigé depuis l'audit du 09/12 (#12).** | Garder titre, extrait court et lien. Le texte complet ne doit servir qu'au calcul local des vecteurs. |
| M2 | Moyen | `app.js:77-83` | En `file://`, **un autre fichier HTML local lit `atlas.profiles`** [E] (`ls_test.py`, Chrome). Sur github.io, l'origine est partagée avec toutes les Pages du compte [S]. Les profils peuvent contenir 20 documents de 20 000 caractères chacun. | Ne pas persister documents et projets par défaut. Avertir avant l'enregistrement. Utiliser un domaine dédié si publication. |
| M3 | Moyen | `feedback.js:155,177` ; `lille.py:231` ; `app.js:348-350` ; `meeting.js:240-246` | Exports nominatifs. Dans l'export des avis, `profile` vaut `o`+ORCID, soit un identifiant direct associé à une appréciation (« hors sujet », « identité à vérifier »). L'export d'évaluation contient le nom libre de l'évaluateur. La note de réunion contient le texte du projet, les noms et les ORCID. Seul l'export des avis porte un avertissement. [L] | Pseudonymiser par hachage salé, ou afficher un avertissement à chaque export. |
| F1 | Faible | `app.js:162` et `:174` (`${n}`) ; `network-ui.js:28` (`doc.year`) ; `atlas.js:65` | Valeurs numériques interpolées sans échappement. Injection DOM démontrée si la valeur est une chaîne (balises `co-count` et `topic-count`) [E]. Non exploitable par les sources, car ce sont des entiers produits par l'ingestion [L]. | Passer par `Number()` ou `esc()`. |
| F2 | Faible | `deploy.yml` ; README l. 32 | Actions épinglées par tag et non par SHA. Pas de `timeout-minutes`. `pip install` sans `--require-hashes`. [L] | Épingler par SHA. Ajouter des empreintes pip. |
| F3 | Faible | `edition.py` | Fichiers de l'édition créés en 0644 [M]. La CSP posée en `<meta>` ne peut pas porter `frame-ancestors`. | `umask 077` ou `chmod` sur la sortie. |

## Vérifié conforme

- **XSS [E].** 46 sinks recensés. Corpus piégé dans tous les champs texte : titres, noms, mots-clés, DOI, URL `javascript:`/`data:`/`user:pass@`/hôte sosie, `</script>`, observatoire, liens historiques, profil importé. 25 étapes Playwright, en trois modes : avec CSP, **sans CSP**, HTML autonome en `file://`. Résultat : **0 exécution, 0 lien dangereux** ; seules les injections F1 apparaissent (témoin positif). Fragments d'URL piégés : 0 injection.
- **HTML autonome.** Données en base64 gzip, donc `</script>` reste inerte [E]. CSP par empreintes, `connect-src 'none'`. Aucune requête externe [E].
- **CSV.** Apostrophe devant `= + - @`, variantes pleine chasse comprises. 18 cas testés, aucun contournement [E].
- **CSP** présente (`index.html:8`), ce qui corrige l'audit du 09/12. `no-referrer`. Bouton d'effacement local.
- **MiniLM.** Révision fixée, SHA-256 vérifiés avant calcul (`embeddings.py:25-28`) [L]. Concordance avec Hugging Face non vérifiable hors réseau [S].
- **Workflow de la branche.** `contents: read`, `persist-credentials: false`, `pages`/`id-token` limités au job `deploy`, collecte réservée à main, secrets confinés à la collecte [L].

## Suivi de l'audit du 09/12 (périmètre)

- Absence de CSP : **corrigé**.
- Publication verrouillée : **amélioré** (artefact, plus de commit).
- Résumés de 1 400 caractères : **non corrigé**.
- Notice, opposition et rectification : **non corrigé**.

## Trois recommandations prioritaires

1. **Avant lundi 03:17 UTC :** désactiver le workflow de main (C1). Puis purger 94d3059 de l'historique et retirer le SHA du README, après export privé des seuls PMID et titres (C2).
2. **Verrouiller la chaîne :** test CI « corpus versionné = démo », sorties par défaut hors dépôt, `.gitignore`, relecteur requis sur l'environnement Pages. Résoudre le conflit de fusion avec la version de la branche (I1, I3).
3. **Cadre RGPD avant toute circulation de l'édition privée :** liste d'exclusion appliquée à l'ingestion, notice art. 14, registre, avis des DPO, édition sans résumés (I2, M1).

## Note : 5/10

Le code client mériterait 8,5 : aucune XSS exploitable malgré un corpus hostile, même sans CSP ; CSV protégé ; HTML autonome étanche ; workflow de la branche au moindre privilège. Mais l'axe couvre aussi la chaîne réelle et le droit. Le workflow actif sur main republiera un corpus nominatif public dans quelques heures, et le README rend le pipeline dépendant de cette fuite. Il n'existe ni opposition ni information, et les résumés restent redistribués. Faute de garde-fou CI, une fusion mal résolue republierait 59 038 travaux.
