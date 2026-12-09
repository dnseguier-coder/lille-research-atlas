"""Cœur du pipeline : normalisation des affiliations lilloises, fusion des auteurs,
construction du corpus (works + researchers) consommé par le site.

Principe anti-pollution : un auteur n'entre dans le corpus que si au moins une de ses
affiliations (chaîne brute) correspond à une structure lilloise connue.
Aucune donnée n'est générée : tout provient de sources publiques citées.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter, defaultdict

# ---------------------------------------------------------------- affiliations

STRUCTURES = {
    "chu": "CHU de Lille",
    "ulille": "Université de Lille",
    "inserm": "Inserm (Lille)",
    "pasteur": "Institut Pasteur de Lille",
    "ol": "Centre Oscar Lambret",
    "other": "Lille (autre structure)",
}

_PAT = {
    "chu": re.compile(
        r"chu\s*(de\s+)?lille|chru|centre hospitalier (regional )?(et )?universitaire( de)? lille|"
        r"lille (university )?hospital|huriez|salengro|jeanne de flandre|hopital (calmette|swynghedauw)"
    ),
    "ulille": re.compile(
        r"univ\w*\.?\s*(of\s+|de\s+)?lille|lille\s*[123]?\s*univ|\bu\.?\s?lille\b|universite lille"
    ),
    "ol": re.compile(r"oscar lambret"),
}

KNOWN_LABS = re.compile(
    r"\b(CANTHER|ONCOLille|LilNCog|LIRIC|CIIL|CRIStAL|EGID|Lille Neuroscience(?: (?:&|and) Cognition)?)\b"
)
LAB_CODE = re.compile(r"\b(UMR[-\s]?S|UMR|UMRS|EA|UAR|UMS|ULR|U)\s?-?\s?(\d{3,4})\b")
DEPT = re.compile(
    r"(?:department|dept\.?|service|departement|d[ée]partement)\s+(?:of\s+|de\s+|d['’]\s?)?"
    r"([A-Za-zÀ-ÿ&'’ \-]{3,60}?)(?=[,.;(]|$)",
    re.I,
)
EMAIL = re.compile(r"\s*Electronic address:?\s*\S+@\S+|\S+@\S+\.\S+", re.I)


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", strip_accents(s).lower()).strip()


def clean_aff(s: str) -> str:
    """Retire e-mails et mentions 'Electronic address' (données personnelles inutiles)."""
    return re.sub(r"\s+", " ", EMAIL.sub("", s)).strip(" .;,")


def lille_codes(aff: str) -> list[str]:
    n = norm(aff)
    if "lille" not in n and "huriez" not in n and "oscar lambret" not in n and "chru" not in n:
        return []
    codes = [k for k, p in _PAT.items() if p.search(n)]
    if "inserm" in n and "lille" in n:
        codes.append("inserm")
    if "pasteur" in n and "lille" in n:
        codes.append("pasteur")
    if not codes and "lille" in n:
        codes.append("other")
    return sorted(set(codes))


LAB_ALIAS = {"lille neuroscience and cognition": "LilNCog", "lille neuroscience & cognition": "LilNCog",
             "lille neuroscience": "LilNCog"}
DEPT_ALIAS = {"urologie": "Urology", "urology": "Urology", "chirurgie": "Surgery"}


def labs_of(aff: str) -> list[str]:
    out = [LAB_ALIAS.get(m.group(0).lower(), m.group(0)) for m in KNOWN_LABS.finditer(aff)]
    for m in LAB_CODE.finditer(aff):
        out.append(f"{m.group(1).replace(' ', '').replace('UMRS', 'UMR-S')} {m.group(2)}")
    return sorted(set(out))


def dept_of(aff: str) -> list[str]:
    out = []
    for m in DEPT.finditer(aff):
        d = m.group(1).strip(" -")
        if 3 <= len(d) <= 50:
            out.append(DEPT_ALIAS.get(d.lower(), d[0].upper() + d[1:]))
    return out


# ---------------------------------------------------------------- noms

def _tokens(name: str) -> list[str]:
    return [t for t in re.split(r"[\s\-]+", norm(name).replace(".", " ").replace(",", " ")) if t]


def key_from_last_initial(last: str, first_or_initial: str) -> str:
    l = "".join(_tokens(last))
    f = _tokens(first_or_initial)
    return f"{l}|{f[0][0] if f else ''}"


def key_variants_from_fullname(full: str) -> list[str]:
    """'Louise Olivier' / 'Alexandre de la Taille' -> variantes (dernier token, 2 derniers, 3 derniers)."""
    t = _tokens(full)
    if len(t) < 2:
        return [f"{''.join(t)}|"] if t else []
    first = t[0][0]
    return [f"{''.join(t[-k:])}|{first}" for k in (1, 2, 3) if len(t) - k >= 1]


GENERIC_TERMS = {
    "humans", "human", "female", "male", "adult", "aged", "middle aged", "aged, 80 and over", "adolescent",
    "young adult", "child", "retrospective studies", "prospective studies", "treatment outcome", "animals",
    "cohort studies", "follow-up studies", "risk factors", "multicenter study", "retrospective study",
    "prospective study", "france", "quality of life", "incidence", "prognosis", "survival rate",
    "time factors", "reproducibility of results", "predictive value of tests", "sensitivity and specificity",
    "magnetic resonance imaging", "treatment", "surveys and questionnaires", "case-control studies",
    "cross-sectional studies", "randomized controlled trials as topic", "retrospective", "prospective",
}


def terms_of(work: dict) -> list[str]:
    return sorted({t.strip().lower() for t in work.get("kw", []) if t and t.strip().lower() not in GENERIC_TERMS})


# ---------------------------------------------------------------- build

ABSTRACT_MAX = 1400


def _merge_works(works: list[dict]) -> list[dict]:
    """Dédoublonne par DOI (sinon par titre normalisé) ; fusionne les sources."""
    by: dict[str, dict] = {}
    order = {"pubmed": 0, "hal": 1, "openalex": 2, "ctgov": 3}
    for w in sorted(works, key=lambda w: order.get(w["src"], 9)):
        k = (w.get("doi") or "").lower() or norm(w["title"])[:120]
        if not k:
            continue
        if k in by:
            cur = by[k]
            cur["srcs"] = sorted(set(cur["srcs"]) | {w["src"]})
            if not cur.get("abstract") and w.get("abstract"):
                cur["abstract"] = w["abstract"]
            cur["kw"] = sorted(set(cur["kw"]) | set(w.get("kw", [])))
            cur["authors"] = cur["authors"] + w["authors"]  # fusion des auteurs faite plus bas par clé
            cur["ids"] = sorted(set(cur["ids"]) | {w["id"]})
        else:
            by[k] = {**w, "srcs": [w["src"]], "ids": [w["id"]], "kw": list(w.get("kw", []))}
    return list(by.values())


def build_corpus(raw_works: list[dict], strict: bool = False) -> dict:
    """raw_works : liste normalisée (voir sources/*.py). Retourne {works, researchers, meta}."""
    works = _merge_works(raw_works)
    res: dict[str, dict] = {}  # clé canonique -> chercheur
    key_index: dict[str, str] = {}  # variante de clé -> clé canonique
    orcid_index: dict[str, str] = {}

    def resolve(author: dict) -> str | None:
        orcid = (author.get("orcid") or "").replace("https://orcid.org/", "").strip() or None
        if author.get("last"):
            variants = [key_from_last_initial(author["last"], author.get("first", ""))]
        else:
            variants = key_variants_from_fullname(author.get("name", ""))
        if not variants:
            return None
        if orcid and orcid in orcid_index:
            canon = orcid_index[orcid]
        else:
            canon = next((key_index[v] for v in variants if v in key_index), None)
            if canon is None:
                canon = orcid and f"orcid:{orcid}" or variants[0]
            if orcid:
                orcid_index[orcid] = canon
        for v in variants:
            key_index.setdefault(v, canon)
        return canon

    out_works = []
    for w in works:
        rids = []
        for a in w["authors"]:
            affs = [clean_aff(x) for x in a.get("affs", []) if x]
            codes, labs, depts = set(), set(), set()
            for x in affs:
                c = lille_codes(x)
                if strict and c == ["other"]:
                    c = []
                if c:
                    codes.update(c)
                    labs.update(labs_of(x))
                    depts.update(dept_of(x))
            if not codes:
                continue  # auteur non lillois : hors corpus
            canon = resolve(a)
            if not canon:
                continue
            r = res.setdefault(
                canon,
                {"id": "", "name": a.get("name", ""), "orcid": None, "structures": set(), "labs": Counter(),
                 "depts": Counter(), "works": set(), "terms": Counter(), "years": []},
            )
            if a.get("orcid"):
                r["orcid"] = a["orcid"].replace("https://orcid.org/", "")
            # nom d'affichage : préférer la forme la plus longue (prénom complet)
            if len(a.get("name", "")) > len(r["name"]):
                r["name"] = a["name"]
            r["structures"].update(codes)
            r["labs"].update(labs)
            r["depts"].update(depts)
            r["works"].add(w["ids"][0])
            r["terms"].update(terms_of(w))
            if w.get("year"):
                r["years"].append(w["year"])
            rids.append(canon)
        if rids:
            out_works.append({
                "id": w["ids"][0], "srcs": w["srcs"], "title": w["title"],
                "abstract": (w.get("abstract") or "")[:ABSTRACT_MAX], "year": w.get("year"),
                "venue": w.get("venue"), "doi": w.get("doi"), "url": w.get("url"), "type": w.get("type", "article"),
                "kw": terms_of(w), "authors": sorted(set(rids)),
            })

    # ids stables et co-publications
    rid_of = {}
    for i, (canon, r) in enumerate(sorted(res.items(), key=lambda kv: -len(kv[1]["works"]))):
        r["id"] = r["orcid"] and f"o{r['orcid']}" or f"r{i:05d}"
        rid_of[canon] = r["id"]
    co: dict[str, Counter] = defaultdict(Counter)
    for w in out_works:
        ids = [rid_of[c] for c in w["authors"]]
        w["authors"] = ids
        for a in ids:
            for b in ids:
                if a != b:
                    co[a][b] += 1
    year_of = {w["id"]: w["year"] or 0 for w in out_works}
    researchers = []
    for r in res.values():
        ys = [y for y in r["years"] if y]
        researchers.append({
            "id": r["id"], "name": r["name"], "orcid": r["orcid"],
            "structures": sorted(r["structures"]),
            "labs": [k for k, _ in r["labs"].most_common(4)],
            "depts": [k for k, _ in r["depts"].most_common(3)],
            "n": len(r["works"]),
            "years": [min(ys), max(ys)] if ys else None,
            "works": sorted(r["works"], key=lambda i: -year_of.get(i, 0)),
            "topics": r["terms"].most_common(12),
            "co": [[b, n] for b, n in co[r["id"]].most_common(8)],
        })
    researchers.sort(key=lambda r: -r["n"])
    out_works.sort(key=lambda w: -(w["year"] or 0))
    return {
        "meta": {"n_works": len(out_works), "n_researchers": len(researchers),
                 "structures": STRUCTURES, "strict": strict},
        "works": out_works,
        "researchers": researchers,
    }
