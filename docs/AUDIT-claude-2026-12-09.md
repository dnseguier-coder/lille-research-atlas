# Audit indépendant — Lille Research Atlas (second agent : Claude)

Date : 2026-12-09 · Base auditée : `codex/revue-alpha-collecte` @ `3235b24` (aucun commit plus récent au moment de l'audit) · Branche de travail : `claude/audit-independant` (main intacte, aucun déploiement, aucun corpus nominatif lu ni publié).

**Légende des preuves** — **[L]** lu dans le code · **[E]** exécuté (test) · **[M]** mesuré · **[S]** supposé, à vérifier.

**Limites de l'audit.** Je n'ai pas eu accès au corpus réel 2025 (conservé en local, volontairement non transféré), ni au HTML autonome réel, ni au réseau vers les API (bloqué dans mon environnement). Tous les chiffres du corpus réel (9 218 travaux, 8 571 fiches, 955 ORCID…) sont donc **repris du brief, non vérifiés** par moi. Mes tests utilisent des données synthétiques ou l'échantillon public de démonstration (15 articles PubMed). Un script (`tests/audit/audit_corpus_local.py`) permet de mesurer le corpus réel **sans rien en exposer** (sortie : agrégats seulement).

Certains défauts décrits ci-dessous viennent de ma propre version initiale (alpha v0, première session) : ordre des auteurs perdu, année PubMed absente quand seule `MedlineDate` existe, clé de nom par initiale. Ils sont signalés comme tels.

---

## 1. Avis général

Le produit a une vraie colonne vertébrale scientifique : traçabilité de chaque résultat, « non trouvé » fonctionnel, séparation public / déclaré, garde-fous de complétude de collecte, refus de publier sans autorisation. L'interface est nettement au-dessus d'un prototype (mobile correct, version autonome hors ligne vérifiée **[M]**).

Le maillon faible est exactement celui que vous désigniez : **l'identité des chercheurs**. Le modèle actuel est binaire (ORCID, sinon nom complet identique) et sans niveau de confiance. Il fusionne en silence des homonymes, scinde les chercheurs les mieux documentés, et crée une « fiche » par mention à initiale seule. Tant que ce point n'est pas traité, la carte des collaborations et le classement de personnes ne sont pas défendables devant une direction de la recherche.

Deuxième réserve : **recall des affiliations** (le mode `--strict` du workflow de production écarte tous les laboratoires dont l'affiliation ne cite que « Lille » : CNRS seul, Centrale, Université catholique, GHICL).

Troisième : **RGPD / droits d'auteur** non traités à la hauteur d'un corpus nominatif de ~8 500 fiches.

## 2. Notes /10 (argumentées)

| Dimension | Note | Justification principale |
|---|---|---|
| Fiabilité des identités | **4** | Règle ORCID conservatrice (bien). Mais fusion d'homonymes sans ORCID **[E]**, ORCID/sans-ORCID scindés **[E]**, 1 fiche par mention à initiale **[E]**, identifiants persistants HAL/OpenAlex ignorés **[L]**, aucun statut de confiance. |
| Pertinence du moteur | **6** | Base BM25 saine et traçable ; acronymes (IA, AI, IRM) non reconnus **[E]**, négation ignorée **[E]**, dictionnaire partiellement calé sur les requêtes de test **[L]**, score affiché relatif **[E]**. |
| Qualité / couverture des données | **6** | Gardes de complétude solides (tests **[E]**). Recall affiliations **[E]**, ordre des auteurs perdu **[L]**, `MedlineDate` **[E]**. Sources complémentaires (ROR, Crossref, Europe PMC, theses.fr) absentes. |
| Expérience utilisateur | **7,5** | Accueil, mobile, recherche, fiche : bons **[M]**. Score peu lisible, carte = voisinage d'une personne seulement (pas de vue d'ensemble), accessibilité corrigée en grande partie **[M]**. |
| Architecture / montée en charge | **5** | Correct jusqu'à ~10–30 k travaux ; insoutenable en navigateur à 150 k **[M]**. |
| Sécurité | **7** | Échappement systématique, liste blanche d'hôtes de liens, import JSON validé, publication verrouillée **[L]**. Pas de CSP **[L]**. ORCID simulé. |
| RGPD / droits | **4** | Corpus nominatif, classement de personnes, résumés reproduits ; pas de notice, d'opposition ni de rectification **[L]**. |
| Qualité logicielle / tests | **6** | 10 tests Python + tests moteur passent **[E]**. Pas de CI sur pull request (corrigé), pas de jeu de régression d'identités, `app.js`/`atlas.js` mêlent ancien et nouveau code. |

## 3. Anomalies

| # | Gravité | Fichier:ligne | Constat | Preuve | Correction |
|---|---|---|---|---|---|
| 1 | **Critique** | `ingest/lille.py:196-200` | Deux personnes de même nom complet sans ORCID sont fusionnées sans signal. | **[E]** `audit_identity.py` I1 : 2 homonymes (urologie CHU / physique Univ.) → 1 fiche, 2 structures. | Ne jamais fusionner sur le nom seul : exiger un second indice (affiliation, coauteur commun, thématique), sinon statut « ambigu ». |
| 2 | **Critique** | `lille.py:196-198` | Chaque mention à initiale seule devient une fiche (`mention:<travail>:<position>`). | **[E]** I3 : 10 travaux « J Dupont » → 10 fiches. **[M]** démo publique : 15 travaux → 20 fiches (17 avec la clé nom+initiale de la v0), 80 % de fiches à 1 travail, 50 % à nom incomplet. | Ces mentions ne sont pas des personnes : les stocker en « mentions non résolues », hors comptes et hors carte. |
| 3 | Important | `lille.py:192-205` | Un chercheur avec ORCID dans un travail et sans ORCID dans les autres est scindé. | **[E]** I2 : 2 fiches (2 + 1 travaux). Le test `test_identity` entérine ce comportement. | Rattacher le « nom seul » à l'ORCID quand un seul ORCID existe pour ce nom **et** qu'un indice indépendant concorde. |
| 4 | Important | `lille.py:225`, `:239-242` | L'ordre des auteurs est perdu (`sorted(set(...))`), ni position ni taille d'équipe conservées ; coécriture non pondérée. | **[E]** C1. Défaut hérité de ma v0. | Conserver `position`, `n_auteurs`, `correspondant` ; pondérer les liens par 1/(n−1) ; plafonner les consortiums. |
| 5 | Important | `deploy.yml` (`--strict`), `lille.py:74` | La production exclut toute affiliation classée « Lille (autre) ». | **[E]** A1 : 5 des 10 chaînes de test (CNRS seul, Centrale/CRIStAL, Université catholique, GHICL, Pasteur Institute of Lille) supprimées. Contradiction avec « toutes disciplines ». | Retirer `--strict`, garder « autre » étiqueté, évaluer le recall sur un jeu d'or. |
| 6 | Important | `lille.py:64` | Exclusion « Belgium » sur la chaîne entière : une affiliation multiple « Univ. Lille ; ULB, Belgium » est rejetée. | **[E]** A1. | **Corrigé** sur ma branche (jugement par segment) + test. |
| 7 | Important | `hal.py:30-33`, `openalex.py:26` | Identifiants persistants non exploités : premier segment de `authIdHasStructure_fs` (identifiant d'auteur HAL), `author.id` OpenAlex, ROR des institutions. | **[L]** ; **[S]** le contenu exact de ces champs est à valider sur la réponse réelle. | Les capturer comme **indices** de rapprochement, pas comme vérité. |
| 8 | Moyen | `pubmed.py:34-38` | Année absente quand seule `MedlineDate` existe (« 2025 Jan-Feb »). Défaut hérité de ma v0. | **[E]**. | **Corrigé** + test. |
| 9 | Moyen | `engine.js:69-70`, `:22` | Cas particuliers codés pour les requêtes de test (« sclérose en plaques », « toxine botulique », `nonneurogenic`). L'évaluation devient circulaire. | **[L]**. | Séparer développement et test ; remplacer par un vocabulaire contrôlé (MeSH FR). |
| 10 | Moyen | `engine.js` | Acronymes non reconnus (IA, AI, IRM), négation ignorée, radicalisation asymétrique. | **[E]** E1 : « IA imagerie médicale » et « AI medical imaging » → non trouvé ; E2 : « sans sclérose en plaques » renvoie les auteurs MS en tête ; E5 : stimulation≠stimulating, analysis≠analyses, surgery≠surgical. | Table d'acronymes, exclusion explicite, lemmatisation. |
| 11 | Moyen | `app.js:147` | « x % du meilleur score » : le premier résultat vaut toujours 100 %, même très faible. | **[E]** E4 : 1 résultat à 1 concept sur 2 → « 100 % ». | Afficher les raisons (nb de travaux, rôle d'auteur, années) et un niveau de confiance d'identité. |
| 12 | Moyen | `lille.py` (`ABSTRACT_MAX`), HTML autonome | Résumés (jusqu'à 1 400 caractères) reproduits et redistribués. | **[L]** | Conserver titre + extrait court + lien ; résumé complet seulement dans l'index non distribué. |
| 13 | Moyen | `index.html` | Pas de Content-Security-Policy. | **[L]** | `script-src 'self'` pour le site ; empreintes pour le HTML autonome. |
| 14 | Faible | `atlas.js:105-106` | Requête = prénom/nom : la liste « par nom » passe avant les résultats par sujet. | **[E]** U3 : « marine » → « Marine Dubois » en tête devant l'écologie marine. | Placer la recherche par nom après, ou la déclencher seulement sur un nom reconnu. |
| 15 | Faible | `app.js:152` | `createAtlasUI({A, S, $, $, …})` : clé `$` dupliquée, `$$` non transmis. | **[L]** | Corriger la liste. |
| 16 | Faible | `atlas.js` (carte) | 2 nœuds de la carte : nom accessible ne contient pas le texte visible (axe `label-content-name-mismatch`). | **[M]** après corrections : 0 violation sur accueil et résultats, 2 résiduelles sur la carte. | Un seul `<text>` par nœud. |
| 17 | Faible | `engine.js` (tendances) | À partir de 6 ans : comptes bruts non normalisés par la croissance du corpus, mots-clés bilingues fragmentés, année en cours partielle. | **[L]** | Parts annuelles, mots-clés contrôlés, exclusion de l'année partielle. |
| 18 | Faible | `deploy.yml` | Pas de CI sur pull request. | **[L]** | **Corrigé** (`pull_request` → tests seuls). |

## 4. Corrections de la première version à vérifier (brief §6)

| Correction annoncée | Verdict |
|---|---|
| ORCID différents jamais fusionnés | **Confirmé [E]** (I6). Effet secondaire : scission ORCID / sans ORCID (#3). |
| ORCID HAL par position supprimé | **Confirmé [L][E]** (`test_hal`). Perte : ORCID HAL non récupéré, identifiant d'auteur HAL non exploité (#7). |
| Reconnaissance géographique renforcée | **Confirmé [E]** (Lillehammer, Belgium, rue de Lille). Effets : #6 (multi-affiliations), recall (#5). |
| Pagination, complétude, plafond | **Confirmé [L][E]** sur mocks. **[S]** comportement réel des API non reproduit par moi. |
| Débit PubMed limité | **Lu [L]** (0,35 s / 0,11 s avec clé). Non mesuré. |
| Corpus non écrasé en cas d'échec | **Confirmé [E]** (`test_partial_run`). |
| Séparation résultats / déclaré | **Confirmé [L]** (deux index). |
| Liens et imports JSON | **Confirmé [L]** (liste blanche d'hôtes, schéma, tailles). Pas de CSP. |
| Index inversé | **Confirmé [L][M]** (recherche 13–54 ms à 10 000 travaux). |
| « Non trouvé » amélioré | **Partiel [E]** : bon sur hors-corpus ; faux « non trouvé » sur acronymes (#10). |
| Version autonome hors ligne | **Confirmé [M]** : ouverte en `file://`, aucune requête réseau, 0 erreur (corpus synthétique). |

Erreurs introduites ou aggravées par le premier agent : `--strict` en production (#5), fiches par mention (#2, conséquence d'une règle de prudence légitime), dictionnaire calé sur les requêtes de test (#9). Aucune régression fonctionnelle détectée par les tests existants.

## 5. Dix améliorations prioritaires

1. **Identité v2** : trois états (certain via identifiant persistant, probable via ≥2 indices indépendants, ambigu), jamais de fusion sur le nom seul, validation humaine des cas ambigus.
2. **Mentions ≠ fiches** : les mentions à initiale ou à nom incomplet ne créent pas de profil.
3. **Identifiants persistants** : ORCID, identifiant d'auteur HAL, `author.id` OpenAlex, ROR, utilisés comme indices.
4. **Métadonnées d'auteur** : position, taille d'équipe, correspondant ; pondération des scores et des liens.
5. **Affiliations par identifiants** (ROR/structures HAL) plutôt que par expressions régulières ; retirer `--strict`.
6. **Protocole d'évaluation** : jeu d'or ≥ 60 requêtes jugées par pooling, nDCG@10, P@5, MRR, exactitude du « non trouvé », séparation développement/test, comparaison automatique de versions.
7. **Recherche v2** : vocabulaire contrôlé (MeSH FR), acronymes, négation simple, puis hybride (BM25 + vecteurs multilingues pour générer des candidats), preuve textuelle obligatoire pour chaque résultat.
8. **Affichage des raisons** à la place du score relatif ; badge de confiance d'identité.
9. **Cadre RGPD et droits d'auteur** : notice d'information, opposition, rectification par ORCID, extraits courts, avis du DPO avant toute diffusion.
10. **Contrôles qualité dans la collecte** : seuils sur les indicateurs de `audit_corpus_local.py` (fiches à 1 travail, doublons probables, homonymes suspects) bloquant la publication.

## 6. Architecture cible

```
Sources (PubMed, HAL, OpenAlex, ROR, Crossref, Europe PMC, theses.fr, ANR/CORDIS, ctgov)
   │  collecte + garde-fous de complétude (existants)
   ▼
Entrepôt canonique (SQLite ou Parquet)
   works · authorships(position, n_auteurs, affiliation brute, ids sources) · orgs(ROR)
   ▼
Résolution d'identité (module séparé, testé sur jeu de régression)
   persons(id, confiance, état) · mentions non résolues · file de validation humaine
   ▼
Registre de suppression (opposition/rectification) appliqué à chaque build
   ▼
Exports : (A) site statique + index précalculé, jusqu'à ~30–50 k travaux
          (B) API légère (SQLite FTS5 ou Meilisearch/Typesense sur petit serveur) au-delà
```

**Mesures [M]** (Node, CPU de ce serveur ; un téléphone sera plus lent ; corpus synthétique de résumés de ~170 mots) :

| Travaux | Construction de l'index | Mémoire JS | Recherche (termes fréquents) |
|---|---|---|---|
| 10 000 | 1,2 s | 149 Mo | 13–54 ms |
| 50 000 | 6,4 s | 606 Mo | 55–337 ms |
| 150 000 | 21,9 s | 1 570 Mo | 163–987 ms |

Extrapolation **[S]** à partir des 7,7 Mo mesurés par le premier agent pour 9 218 travaux : ~40 Mo à 50 000, ~125 Mo à 150 000, ~420 Mo à 500 000 pour le seul fichier de données.

Recommandation : rester statique jusqu'à ~30 k travaux avec index **précalculé au build** (et non reconstruit dans le navigateur) ; au-delà, serveur de recherche léger. Éviter toute infrastructure d'entreprise : un petit serveur à quelques euros par mois suffit pour 500 k travaux.

## 7. Feuille de route (durées = estimations [S])

**V0.2 — prototype scientifique fiable (2–4 semaines, usage privé).** Identité v2 + mentions séparées + identifiants persistants ; position d'auteur ; suppression de `--strict` ; jeu d'or et protocole d'évaluation ; affichage des raisons ; CI sur PR ; corrections d'accessibilité restantes. *Critère de sortie proposé :* sur 300 fiches validées à la main, ≤ 2 % de fusions erronées ; doublons mesurés et publiés ; nDCG@10 de référence figé.

**V0.5 — bêta privée entre chercheurs (6–10 semaines).** Connexion ORCID réelle ; revendication, correction et retrait de fiche ; stockage partagé des données déclarées (accès authentifié, pas de Pages public) ; recherche hybride ; sources ROR, Crossref, Europe PMC, theses.fr ; carte avec regroupements ; avis du DPO.

**V1.0 — produit institutionnel (4–6 mois).** Corpus pluriannuel 2015–2026 ; back-office de validation ; observatoire (tendances normalisées) ; API ; audit d'accessibilité RGAA ; analyse d'impact si le DPO l'exige ; gouvernance et partenaire institutionnel.

## 8. Corrections déjà réalisées (branche `claude/audit-independant`)

1. `pubmed.py` : année lue dans `MedlineDate` (test).
2. `lille.py` : affiliations multiples jugées par segment (test).
3. Accessibilité : `aria-label` du bouton de langue, `h1` conservé en mode résultats, carte (`role="group"`, noms des nœuds) : **0 violation axe sur accueil et résultats** ; 2 résiduelles sur la carte.
4. `deploy.yml` : tests sur pull request (aucune collecte, aucun déploiement hors `main`).
5. Scripts d'audit reproductibles : `tests/audit/` (identités, moteur, interface, montée en charge, indicateurs du corpus réel).

Tests : 12 tests Python et tests moteur Node passent **[E]**.

## 9. Décisions à arbitrer par le porteur du projet

1. **Politique d'identité** : accepter ~15 % de doublons pour réduire les fusions erronées ? Afficher ou masquer les mentions non résolues ?
2. **Périmètre des affiliations** : inclure « Lille (autre) » (CNRS, Centrale, Catholique, GHICL…) et le campus de Villeneuve d'Ascq ?
3. **Diffusion** : accès privé authentifié ou public ? Qui est responsable de traitement (collectif privé, université, CHU) ? Avis du DPO avant toute mise en ligne nominative.
4. **Résumés** : conserver ou ne garder que titre + extrait + lien ?
5. **Classement de personnes** : classer, ou présenter des profils pertinents sans rang (équité, risque de classement implicite) ?
6. **Évaluation** : qui juge, combien de requêtes, quel seuil de réussite, quelles disciplines (neuro-urologie seule ou toutes) ?
7. **Hébergement et budget** : statique seul, ou petit serveur ?

## 10. Message technique pour Codex

Voir `docs/MESSAGE-POUR-CODEX.md`.

---

### Annexe — désaccord argumenté n° 1 (fiches par mention et scission ORCID)

1. **Problème.** `lille.py:196-205` : une mention à initiale seule crée une fiche ; un nom seul ne se rattache jamais à l'ORCID du même nom.
2. **Preuves.** I2 (scission 2+1), I3 (10 mentions → 10 fiches), démo publique 15 travaux → 20 fiches.
3. **Test reproductible.** `python tests/audit/audit_identity.py` ; `python tests/audit/audit_corpus_local.py <corpus>` sur le corpus réel.
4. **Solutions.**
   - (a) Statu quo : zéro fusion erronée par nom, mais comptes gonflés, carte polluée, meilleurs profils scindés.
   - (b) Clé nom + initiale (ma v0) : peu de doublons, fusions erronées fréquentes pour les noms courants.
   - (c) Résolution à indices multiples avec états (recommandée) : coût d'implémentation et de validation, mais mesurable.
5. **Avantages / risques.** (c) exige un jeu de validation manuel (~300 fiches) et expose des cas « ambigus » à l'utilisateur ; (a) est simple mais biaise les statistiques et la carte.
6. **Recommandation.** (c), avec mentions non résolues hors comptes et hors carte. Le principe de prudence du premier agent est correct : c'est son implémentation (une fiche par mention) qui produit l'effet indésirable.
