"""Cœur du pipeline : normalisation des affiliations lilloises, fusion des auteurs,
construction du corpus (works + researchers) consommé par le site.

Principe anti-pollution : un auteur n'entre dans le corpus que si au moins une de ses
affiliations (chaîne brute) correspond à une structure lilloise connue.
Aucune donnée n'est générée : tout provient de sources publiques citées.
"""
from __future__ import annotations

import hashlib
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
        r"\bchr?u\s*(de\s+)?lille\b|\bchr?u\b(?=.{0,45}\blille\b)|centre hospitalier (regional )?(et )?universitaire( de)? lille|"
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
    """Une chaîne PubMed peut cumuler plusieurs institutions séparées par « ; » : chaque segment est jugé seul
    (sinon « Univ. Lille ; ULB, Belgium » serait exclu à cause de « Belgium »)."""
    segments = [x for x in re.split(r"[;|]", aff) if x.strip()]
    if len(segments) > 1:
        return sorted({c for x in segments for c in _lille_codes_one(x)})
    return _lille_codes_one(aff)


def _lille_codes_one(aff: str) -> list[str]:
    n = norm(aff)
    if re.search(r"\b(belgium|belgique|belgie|lillehammer)\b", n):
        return []
    city = re.search(r"\blille\b", n)
    if not city and not re.search(r"\b(huriez|oscar lambret|hopital (?:roger )?salengro|jeanne de flandre)\b", n):
        return []
    codes = [k for k, p in _PAT.items() if p.search(n)]
    if city and re.search(r"\binserm\b", n) and not re.search(r"\brue de lille\b", n):
        codes.append("inserm")
    if re.search(r"\b(?:institut )?pasteur (?:de )?lille\b|\blille pasteur institute\b", n):
        codes.append("pasteur")
    if not codes and city and not re.search(r"\brue de lille\b", n):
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


def valid_orcid(value):
    s = re.sub(r"^https?://orcid\.org/", "", (value or "").strip(), flags=re.I).upper()
    if not re.fullmatch(r"\d{4}-\d{4}-\d{4}-\d{3}[\dX]", s):
        return None
    digits = s.replace("-", "")
    total = 0
    for ch in digits[:-1]:
        total = (total + int(ch)) * 2
    check = (12 - total % 11) % 11
    return s if digits[-1] == ("X" if check == 10 else str(check)) else None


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
    """Fusionne par DOI ou identifiant de source, jamais par préfixe de titre."""
    by: dict[str, dict] = {}
    order = {"pubmed": 0, "hal": 1, "openalex": 2, "ctgov": 3}
    for w in sorted(works, key=lambda w: order.get(w["src"], 9)):
        doi = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", (w.get("doi") or "").strip().lower())
        k = "doi:" + doi if doi and w["src"] != "ctgov" else w["id"]
        if not k:
            continue
        if k in by:
            cur = by[k]
            cur["disciplines"] = sorted(set(cur.get("disciplines", [])) | set(w.get("disciplines", [])))
            cur["srcs"] = sorted(set(cur["srcs"]) | {w["src"]})
            if not cur.get("abstract") and w.get("abstract"):
                cur["abstract"] = w["abstract"]
            cur["kw"] = sorted(set(cur["kw"]) | set(w.get("kw", [])))
            cur["authors"] = cur["authors"] + w["authors"]  # fusion des auteurs faite plus bas par clé
            cur["ids"] = sorted(set(cur["ids"]) | {w["id"]})
        else:
            by[k] = {**w, "srcs": [w["src"]], "ids": [w["id"]], "kw": list(w.get("kw", []))}
    return list(by.values())


def build_corpus(raw_works: list[dict], strict: bool = False, *, identity_v2=False) -> dict:
    """raw_works : liste normalisée (voir sources/*.py). Retourne {works, researchers, meta}."""
    from .identity import provenance, migrate
    mentions = defaultdict(list)
    works = _merge_works([provenance(w) for w in raw_works] if identity_v2 else raw_works)
    res: dict[str, dict] = {}  # clé canonique -> chercheur
    out_works = []
    for w in works:
        rids = set()
        # Même travail, même nom complet, un seul ORCID attesté dans les sources.
        linked = defaultdict(set)
        for mention in w["authors"]:
            key = " ".join(_tokens(mention.get("name") or ""))
            oid = valid_orcid(mention.get("orcid"))
            if oid and len(key.split()) > 1 and len(key.split()[0]) > 1:
                linked[key].add(oid)
        for position, a in enumerate(w["authors"]):
            affs = [clean_aff(x) for x in a.get("affs", []) if x]
            codes, labs, depts = set(), set(), set()
            for x in (part.strip() for aff in affs for part in re.split(r"[;|]", aff)):
                c = lille_codes(x)
                if strict and c == ["other"]:
                    c = []
                if c:
                    codes.update(c)
                    labs.update(labs_of(x))
                    depts.update(dept_of(x))
            if not codes:
                continue  # auteur non lillois : hors corpus
            name = " ".join(_tokens(a.get("name") or ""))
            if not name:
                continue
            orcid = valid_orcid(a.get("orcid"))
            if not orcid and len(linked[name]) == 1 and len(w["srcs"]) > 1:
                orcid = next(iter(linked[name]))
            if orcid:
                canon = "orcid:" + orcid
            elif len(name.split()) < 2 or len(name.split()[0]) == 1 or (
                    a.get("last") and len((a.get("first") or "").strip()) <= 1):
                canon = f"mention:{w['id']}:{position}"
            else:
                canon = "name:" + name
            if identity_v2:
                mentions[w["id"]].append({**a["_origin"], "key": canon})
            r = res.setdefault(
                canon,
                {"id": "", "name": a.get("name", ""), "orcid": None, "structures": set(), "labs": Counter(),
                 "depts": Counter(), "works": set(), "terms": Counter(), "years": []},
            )
            r["orcid"] = orcid
            # nom d'affichage : préférer la forme la plus longue (prénom complet)
            if len(a.get("name", "")) > len(r["name"]):
                r["name"] = a["name"]
            r["structures"].update(codes)
            if canon in rids:
                continue
            r["labs"].update(labs)
            r["depts"].update(depts)
            r["works"].add(w["id"])
            r["terms"].update(terms_of(w))
            if w.get("year"):
                r["years"].append(w["year"])
            rids.add(canon)
        if rids:
            out_works.append({
                "id": w["id"], "ids": w["ids"], "disciplines": w.get("disciplines", []), "srcs": w["srcs"], "title": EMAIL.sub("", w["title"]),
                "abstract": EMAIL.sub("", w.get("abstract") or "")[:ABSTRACT_MAX], "year": w.get("year"),
                "venue": EMAIL.sub("", w.get("venue") or ""), "doi": w.get("doi"), "url": w.get("url"), "type": w.get("type", "article"),
                "kw": terms_of(w), "authors": sorted(set(rids)),
            })

    # ids stables et co-publications
    rid_of = {}
    for canon, r in res.items():
        r["id"] = r["orcid"] and f"o{r['orcid']}" or "r" + hashlib.sha256(canon.encode()).hexdigest()[:20]
        rid_of[canon] = r["id"]
    co: dict[str, Counter] = defaultdict(Counter)
    for w in out_works:
        ids = [rid_of[c] for c in w["authors"]]
        w["authors"] = ids
        if w["type"] == "trial":
            continue  # Les responsables d’un essai ne sont pas des coauteurs.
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
            "works": sorted(r["works"], key=lambda i: (-year_of.get(i, 0), i)),
            "topics": r["terms"].most_common(12),
            "co": [[b, n] for b, n in co[r["id"]].most_common(8)],
        })
    researchers.sort(key=lambda r: -r["n"])
    out_works.sort(key=lambda w: -(w["year"] or 0))
    corpus = {
        "meta": {"n_works": len(out_works), "n_researchers": len(researchers),
                 "structures": STRUCTURES, "strict": strict},
        "works": out_works,
        "researchers": researchers,
    }
    return migrate(corpus, rid_of, mentions) if identity_v2 else corpus
