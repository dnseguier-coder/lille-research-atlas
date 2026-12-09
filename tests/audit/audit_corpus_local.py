"""Audit indépendant (Claude) : indicateurs de qualité du corpus, À EXÉCUTER LOCALEMENT sur le corpus réel.
Ne produit QUE des agrégats (aucun nom, aucun identifiant) : le résultat peut être partagé sans exposer de données nominatives.
Usage : python tests/audit/audit_corpus_local.py chemin/vers/corpus.json > bilan.json"""
import json, re, sys, unicodedata, statistics as st
from collections import Counter, defaultdict

def norm(s): return re.sub(r"[^a-z0-9 ]+", " ", "".join(c for c in unicodedata.normalize("NFKD", s.lower()) if not unicodedata.combining(c))).split()
def pct(a, b): return round(100 * a / b, 1) if b else None

c = json.load(open(sys.argv[1], encoding="utf-8")); R, W = c["researchers"], c["works"]
byid = {r["id"]: r for r in R}
out = {"n_works": len(W), "n_researchers": len(R)}

out["fiches_avec_orcid_pct"] = pct(sum(1 for r in R if r["orcid"]), len(R))
out["fiches_n1_pct"] = pct(sum(1 for r in R if r["n"] == 1), len(R))
tok = [norm(r["name"]) for r in R]
out["fiches_nom_initiale_ou_mono_token_pct"] = pct(sum(1 for t in tok if len(t) < 2 or len(t[0]) == 1), len(R))

# doublons probables : même (dernier token, initiale du premier token), hors ORCID distincts
cl = defaultdict(list)
for r, t in zip(R, tok):
    if len(t) >= 2: cl[(t[-1], t[0][0])].append(r)
dup = 0; dup_orcid_split = 0
for g in cl.values():
    if len(g) > 1:
        dup += len(g) - 1
        if any(x["orcid"] for x in g) and any(not x["orcid"] for x in g): dup_orcid_split += 1
out["doublons_probables_lastname_initiale"] = dup
out["groupes_orcid_et_sans_orcid_meme_cle"] = dup_orcid_split

# homonymes suspects : fiche sans ORCID, >=2 travaux, aucun coauteur commun entre travaux ET disciplines disjointes
wm = {w["id"]: w for w in W}; susp = 0; cand = 0
for r in R:
    if r["orcid"] or r["n"] < 2: continue
    ws = [wm[i] for i in r["works"] if i in wm]
    if len(ws) < 2: continue
    cand += 1
    co = [set(a for a in w["authors"] if a != r["id"]) for w in ws]
    dis = [set(w.get("disciplines") or []) for w in ws]
    disjoint_co = all(not (co[i] & co[j]) for i in range(len(ws)) for j in range(i + 1, len(ws)))
    disjoint_dis = all(dis[i] and dis[j] and not (dis[i] & dis[j]) for i in range(len(ws)) for j in range(i + 1, len(ws)))
    if disjoint_co and disjoint_dis: susp += 1
out["fiches_sans_orcid_n>=2"] = cand
out["homonymes_suspects_disciplines_et_coauteurs_disjoints"] = susp

# équipes et consortiums
sizes = [len(w["authors"]) for w in W]
out["auteurs_lillois_par_travail"] = {"mediane": st.median(sizes), "p90": sorted(sizes)[int(.9 * len(sizes))], "max": max(sizes)}
big = [w for w in W if len(w["authors"]) >= 30]
out["travaux_>=30_auteurs_lillois"] = len(big)
links = sum(len(w["authors"]) * (len(w["authors"]) - 1) for w in W)
out["part_des_liens_de_coecriture_venant_de_travaux_>=30_auteurs_pct"] = pct(sum(len(w["authors"]) * (len(w["authors"]) - 1) for w in big), links)

# doublons de travaux non fusionnés (titre normalisé + année)
g = defaultdict(list)
for w in W: g[(" ".join(norm(w["title"]))[:140], w.get("year"))].append(w)
out["travaux_doublons_titre_annee_non_fusionnes"] = sum(len(v) - 1 for v in g.values() if len(v) > 1)
out["part_travaux_multi_sources_pct"] = pct(sum(1 for w in W if len(w["srcs"]) > 1), len(W))
out["travaux_sans_annee_pct"] = pct(sum(1 for w in W if not w.get("year")), len(W))
out["travaux_sans_resume_pct"] = pct(sum(1 for w in W if not w.get("abstract")), len(W))
out["travaux_sans_discipline_pct"] = pct(sum(1 for w in W if not w.get("disciplines")), len(W))
out["structures_repartition_fiches"] = Counter(s for r in R for s in r["structures"])
out["fiches_structure_other_seulement_pct"] = pct(sum(1 for r in R if r["structures"] == ["other"]), len(R))
print(json.dumps(out, ensure_ascii=False, indent=1, default=dict))
