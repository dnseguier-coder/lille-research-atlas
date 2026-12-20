# Axe : pertinence, classement, validité des évaluations

Code : `codex/atlas-recherche-transversale` @ 41648df, lu sans modification. Scripts et sorties : `/tmp/review/moteur/` (`bench_demo`, `bench_synth`, `overfit`, `stems`, `biases`, `backtest_synth`, `signals_synth`).

**Tests Node [E]** : les 4 fichiers `tests/*.cjs` passent, mais ils ne vérifient que des invariants (≤ 5 résultats, preuve signée par l'auteur, témoin « non trouvé »). Aucune assertion ne porte sur la pertinence. Q8 renvoie « non trouvé » en FR et en EN sur la démo, et les tests restent verts.

## Anomalies

| # | Gravité | Fichier:ligne | Constat | Preuve | Correction |
|---|---|---|---|---|---|
| 1 | **Critique** | `engine.js:14-63, 75-80` ; `consortium.js:25` ; `project.js:42` | **Évaluation circulaire (anomalie 9 non corrigée).** Les règles sclérose en plaques, toxine botulique, nonneurogenic, traitement du signal et hyperactivité vésicale restent codées en dur. Hors domaine des tests, le français échoue, et « non trouvé » ne signifie plus « hors corpus ». | **[M]** 34 des 196 entrées FR_EN viennent de `queries.json` ; 33 des 36 mots porteurs de q1–q9 sont couverts. **[E]** Parité FR/EN (Jaccard top-5) = 1 pour 8 requêtes de test sur 10. Sur 6 requêtes démo hors test, le FR donne « non trouvé » quand l'EN trouve, 5 fois. Corpus synthétique pluridisciplinaire : bon premier résultat 4/22 en FR, 18/22 en EN. | Jeu de requêtes gelé, écrit par des tiers. Vocabulaire contrôlé bilingue (MeSH FR, référentiel HAL) ou appariement MiniLM requête → mots-clés. Message distinct « requête non comprise ». |
| 2 | Important | `tools/backtest.cjs:53-83` ; README l.62-63 | **16,3 % contre 7,4 % ne valide pas l'usage.** La base « tri par degré » vaut à peu près le hasard. La base aléatoire est calculée (`expectedRandomHits`) mais pas publiée, et les voisins communs sont absents. Les succès sont surtout intra-labo. Homonymes fusionnés (nom seul, ORCID ignoré, l.42). Pas d'IC. Données non versionnées, donc non reproductible. La fuite d'information reste faible (clés et DOI passés exclus). | **[E]** Signatures synthétiques, 3 graines, 5 % d'homonymes : RA ≈ 28 % ; degré 8,7–9,6 % ; hasard 8,2–9,3 % ; voisins communs 19–20 %. Succès : 70–77 % intra-labo, 18–25 % via consortium seulement, 16–18 % avec homonyme. | Publier hasard, voisins communs et Adamic-Adar avec IC bootstrap. Stratifier intra/inter-structures. Exclure les articles de plus de 10 auteurs. Identité par ORCID ou idHal. |
| 3 | Important | `signals.js:31-66` | **Signaux faibles sans test.** La fonction renvoie toujours les 20 plus fortes hausses, même sans tendance. Le tri en points absolus favorise les expressions fréquentes. Plus de 1 400 comparaisons, sans correction. « long » est exclu, donc « long covid » est invisible. | **[E]** Hypothèse nulle : 20/20 faux signaux (fenêtre 3 ans ou 1 an), contre 0/1 411 avec le test proposé, qui retrouve la tendance plantée. Retard d'indexation simulé (−40 % d'articles en 2025) : « poster session » arrive en tête. | Test ci-dessous, effectif ancien minimal, stratification par `docType`, dernière année signalée. Afficher « aucune hausse significative ». |
| 4 | Important | `engine.js:170, 175-186` ; `ingest/lille.py:225` | **Biais volume, récence et consortium.** Somme des 3 meilleurs travaux, multiplicateur de récence de 0,9 à 1,4. Chaque cosignataire reçoit le score entier. L'ordre des auteurs est perdu (`sorted(set(rids))`, anomalie 4). | **[E]** 3 mentions dans le seul résumé battent un titre exact (31,4 contre 30,3). Un titre exact de 2010 perd face à une correspondance partielle de 2025. Un article de 30 auteurs occupe 9 des 10 premières places à 92 %, départagées par l'empreinte de l'identifiant. | Garder position et taille d'équipe. Pondérer en 1/log n et plafonner les consortiums. Récence en filtre. Agrégation max + bonus borné. |
| 5 | Moyen | `engine.js:7-11, 67-76` | **Négation, acronymes, racines (anomalie 10 partielle).** « sans », « without » et « non » deviennent des termes à trouver. « ai » est capturé dans « j'ai ». SEP, BPCO, TEP et HBP sont ignorés. La racinisation est asymétrique, même d'anglais à anglais. | **[E]** « vessie neurogène sans sclérose en plaques » renvoie les auteurs SEP. « j'ai besoin d'un expert du triage » renvoie l'article d'IA. randomised≠randomized, tumour≠tumor, surgery≠surgical, chronique≠chronic. | Exclusion explicite, table d'acronymes contextuelle, racinisation Snowball par langue avec normalisation UK/US. |
| 6 | Moyen | `engine.js:151` ; `app.js:147` | **Requête interdisciplinaire dégradée sans signal**, et premier résultat toujours à « 100 % » (anomalie 11). | **[E]** « climat et vessie neurogène urinaire » : 20 résultats sans climat, premier à 100 %, Jaccard FR/EN 0,11, fiche scindée (« P-L » / « Pierre-Luc Dequirez »). | Signaler le concept absent, afficher la couverture au lieu du pourcentage relatif. |
| 7 | Moyen | `project.js:51-65, 123, 140` ; `project-ui.js:149-167` | **Atelier : poids non calibrés (0,12 ; 0,08 ; 0,20 ; 0,25), score non affiché.** Un libellé de discipline exact classe par nombre de travaux. | **[E]** Cosinus 0,46 + bonus sujet bat cosinus 0,70 (0,834 contre 0,814). | Calibrer sur les avis exportés. Afficher les composantes du score. |
| 8 | Faible | `engine.js:205-231` ; `app.js:203` | Les anciennes tendances utilisent des comptes bruts, année partielle incluse (anomalie 17). | **[E]** Démo : année de référence 2026 ; 3 contre 0 donne « ×4 ». | Parts annuelles, année en cours exclue. |
| 9 | Faible | `signals.js:46` ; `compare.cjs:21` | Garde `years.length<2*width` absente : si les périodes se recouvrent, tout « monte ». `if (!ref)` laisse passer un tableau vide, et tous les recouvrements valent 0. | **[E]** 1 année → 20 signaux. Démo : 0/0 partout. | Recopier la garde ; `ref?.length`. |

**Correct [L]** :
- Les parts sont regroupées sur le bon dénominateur, et une période incomplète est rejetée (`observatory.js:40-50`).
- L'année civile en cours est refusée (`ingest/observatory.py:56`). En revanche, le cache fige le retard d'indexation de la dernière année close.
- L'atelier exige tous les concepts et dédoublonne les pistes par notice de preuve.

## Test proposé (signaux)

Pour chaque expression, on compte k_a dans la période ancienne et k_r dans la période récente ; N_a et N_r sont les volumes totaux des deux périodes.

- **Hypothèse nulle** (part constante) : k_r | (k_a + k_r) ~ Binomiale(k_a + k_r, N_r / (N_a + N_r)).
- **Test** : p unilatéral exact, puis Benjamini-Hochberg à q = 0,05 sur toutes les expressions avec k_a + k_r ≥ 12.
- **Conditions supplémentaires** : rapport de parts ≥ 1,5, présence dans au moins 2 années récentes, test par type de document.

Ce test ne protège pas des biais de couverture : il signale lui aussi « poster session » (p = 4·10⁻⁶) dans le scénario de retard d'indexation. La stratification par type reste donc nécessaire. Implémentation : `tested()` dans `signals_synth.cjs`, environ 20 lignes, à porter dans `signals.js`.

## Recommandations prioritaires

1. **Rompre la circularité.** Au moins 50 requêtes FR/EN multidisciplinaires gelées, avec jugements de pertinence ; rappel@5 et parité FR/EN suivis à chaque changement. Remplacer FR_EN et `phrases()` par un vocabulaire contrôlé ou par MiniLM, déjà présent dans la chaîne.
2. **Un classement défendable face au risque d'attribution erronée.** Position et taille d'équipe, plafond pour les consortiums, pas de multiplicateur de récence, plus de « 100 % », décomposition du score visible.
3. **Requalifier les deux chiffres du README.** Backtest : bases de comparaison fortes, IC, stratification intra/inter-labo, ORCID. Signaux : test et FDR. D'ici là, les présenter comme exploratoires.

## Note : 4/10

Points positifs : prudence affichée, dénominateurs corrects, atelier strict, preuves vérifiables.

Points négatifs : la seule mesure de pertinence porte sur des règles écrites pour elle, et le français s'effondre ailleurs (4/22 contre 18/22). Le classement favorise volume, récence et consortiums, ce qui pèse directement sur le risque d'attribution erronée. Les deux résultats mis en avant reposent sur une base de comparaison quasi aléatoire et sur 20 « signaux » produits même sous hypothèse nulle.
