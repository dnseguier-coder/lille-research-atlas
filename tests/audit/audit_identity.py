"""Audit indépendant (Claude) : identités et affiliations. Données SYNTHÉTIQUES, aucune donnée réelle.
Chaque cas affiche ce qui se passe réellement ; « ATTENDU » = comportement scientifiquement souhaitable.
Usage : python tests/audit/audit_identity.py"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))
from ingest.lille import build_corpus, lille_codes

def w(uid, name, affs=("CHU de Lille",), orcid=None, src="pubmed", doi=None, last=None, first=None, disc=()):
    a = dict(name=name, orcid=orcid, affs=list(affs))
    if last: a.update(last=last, first=first)
    return dict(id=uid, src=src, title=f"Titre {uid}", year=2025, doi=doi or "", kw=[], disciplines=list(disc), authors=[a])

def fiches(works): return build_corpus(works)["researchers"]

print("== I1 homonymes sans ORCID (deux personnes distinctes, deux disciplines, même nom complet)")
r = fiches([w("a", "Thomas Martin", ("Department of Urology, CHU Lille",), disc=["Médecine"]),
            w("b", "Thomas Martin", ("Laboratoire de physique, Université de Lille",), disc=["Physique"])])
print("  fiches:", len(r), "| structures:", r[0]["structures"], "| services:", r[0]["depts"], "| travaux:", r[0]["n"])
print("  ATTENDU : 2 fiches (ou 1 fiche marquée « ambiguë ») ; OBSERVÉ : fusion silencieuse =", len(r) == 1)

print("== I2 même personne, ORCID dans un travail seulement")
r = fiches([w("a", "Alice Martin", orcid="0000-0002-1825-0097"), w("b", "Alice Martin"), w("c", "Alice Martin")])
print("  fiches:", len(r), [(x["orcid"], x["n"]) for x in r])
print("  ATTENDU : 1 fiche ; OBSERVÉ : la personne la mieux documentée est scindée =", len(r) == 2)

print("== I3 mentions à initiale seule (PubMed ancien format) : 10 travaux, même auteur « J Dupont »")
r = fiches([w(f"w{i}", "J Dupont", last="Dupont", first="J") for i in range(10)])
print("  fiches:", len(r), "| n par fiche:", sorted({x["n"] for x in r}))
print("  ATTENDU : jamais plus de fiches que de personnes ; OBSERVÉ : 1 fiche par mention =", len(r))

print("== I4 ordre Nom Prénom / Prénom Nom (HAL vs PubMed)")
r = fiches([w("a", "Jean Dupont"), w("b", "Dupont Jean")])
print("  fiches:", len(r), "(ATTENDU 1 si même personne)")

print("== I5 deuxième prénom / forme courte")
r = fiches([w("a", "Marie Louise Dupont"), w("b", "Marie Dupont")]); print("  fiches:", len(r), "(doublon, accepté par conception)")
r = fiches([w("a", "Jean-Pierre Dupont"), w("b", "Jean Pierre Dupont")]); print("  tiret/espace fusionnés:", len(r) == 1)
r = fiches([w("a", "Élodie Béranger"), w("b", "Elodie Beranger")]); print("  accents fusionnés:", len(r) == 1)

print("== I6 ORCID contradictoires dans une même source pour un même nom")
r = fiches([w("a", "Alice Martin", orcid="0000-0002-1825-0097"), w("b", "Alice Martin", orcid="0000-0001-5109-3700")])
print("  fiches:", len(r), "(ATTENDU 2)")

print("== A1 affiliations : recall/precision")
cases = {
 "Univ. Lille, CHU Lille, F-59000 Lille, France; Université libre de Bruxelles, Belgium": "ATTENDU lillois (multi-affiliation)",
 "CNRS, UMR 8523 PhLAM, Lille, France": "ATTENDU lillois (CNRS seul)",
 "Centrale Lille, CNRS, UMR 9189 CRIStAL, Villeneuve d'Ascq": "ATTENDU lillois",
 "IEMN, UMR 8520, Villeneuve d'Ascq, France": "ATTENDU lillois (campus, sans le mot Lille)",
 "Université catholique de Lille, France": "ATTENDU lillois",
 "Pasteur Institute of Lille, France": "ATTENDU pasteur",
 "Inserm U1172, Lille Neuroscience & Cognition": "ATTENDU inserm",
 "Hôpital Saint Vincent de Paul, GHICL, Lille": "ATTENDU lillois",
 "Institut Pasteur, 25 rue du Docteur Roux, Paris": "ATTENDU non",
 "Lille, Belgium": "ATTENDU non",
}
for s, note in cases.items(): print(f"  {lille_codes(s)!s:30} {note} <- {s[:70]}")
strict_lost = [s for s in cases if lille_codes(s) == ["other"]]
print("  Chaînes classées « other » donc supprimées par --strict (utilisé dans deploy.yml):", len(strict_lost))

print("== C1 position et taille d'équipe conservées ?")
out = build_corpus([dict(id="x", src="pubmed", title="T", year=2025, doi="", kw=[], authors=[
   dict(name=f"Auteur{i} Nom{i}", affs=["CHU Lille"]) for i in range(5)])])
print("  clés d'un travail:", sorted(out["works"][0].keys()))
print("  ordre des auteurs conservé:", out["works"][0]["authors"] == sorted(out["works"][0]["authors"]), "(triés par identifiant : ordre perdu)")
