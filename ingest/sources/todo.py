"""Sources prévues, non implémentées dans l'alpha v0 (voir README, feuille de route).

- theses.fr          : thèses soutenues à Lille (API theses.fr / data.gouv), directeurs et jurys
- Pépite (Univ. Lille): thèses d'exercice et mémoires, dépôt local
- ANR                : projets financés (jeu de données ouvert sur data.gouv.fr), porteurs affiliés Lille
- CORDIS             : projets européens (jeu ouvert data.europa.eu), participants à Lille
- Brevets            : EPO OPS / INPI, déposants et inventeurs affiliés Lille
- Annuaires de labos : pages d'équipes Inserm/CNRS/Univ. Lille (scraping respectueux, liste d'URL à valider)

Chaque source doit exposer fetch(**kw) -> list[dict] au format normalisé (voir pubmed.parse_article).
"""
