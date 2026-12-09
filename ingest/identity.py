"""Schéma expérimental. Les indices ne déclenchent aucune fusion entre travaux."""
from collections import defaultdict, Counter


def provenance(work):
    authors = work["authors"]
    return {**work, "authors": [
        {**a, "_origin": {"record": work["id"], "position": a.get("position", i),
                          "team_size": a.get("team_size", len(authors)),
                          "corresponding": a.get("corresponding"),
                          "role": "official" if work["src"] == "ctgov" else "author"}}
        for i, a in enumerate(authors, 1)]}


def migrate(corpus, keys, mentions):
    people = {r["id"]: r for r in corpus["researchers"]}
    unresolved = {keys[k] for k in keys if k.startswith("mention:")}
    weights = defaultdict(Counter)
    count = 0
    for w in corpus["works"]:
        rows = mentions[w["id"]]
        for m in rows:
            rid = keys[m.pop("key")]
            m["rid"] = None if rid in unresolved else rid
            if m["rid"] is None:
                m["label"] = people[rid]["name"]
                count += 1
        w["mentions"] = rows
        w["authors"] = list(dict.fromkeys(m["rid"] for m in rows if m["rid"]))
        if w["type"] == "trial":
            continue
        teams = defaultdict(dict)
        for m in rows:
            if m["rid"]:
                teams[m["record"]][m["rid"]] = m["team_size"]
        edges = {}
        for team in teams.values():
            for a, size in team.items():
                for b in team:
                    if a != b and size > 1:
                        edges[a,b] = min(edges.get((a,b),1),1/(size-1))
        for (a,b), weight in edges.items():
            weights[a][b] += weight
    corpus["researchers"] = [r for r in people.values() if r["id"] not in unresolved]
    docs = {w["id"]:w for w in corpus["works"]}
    for r in corpus["researchers"]:
        rid = r["id"]
        co = Counter(b for k in r["works"] if docs[k]["type"] != "trial"
                     for b in docs[k]["authors"] if b != rid and b in weights[rid])
        r["identity_basis"] = "orcid" if r["orcid"] else "name_unverified"
        r["co_weighted"] = weights[rid].most_common(8)
        r["co"] = [[b,co[b]] for b,_ in r["co_weighted"]]
    corpus["meta"].update(schema=2, n_unresolved=count, n_researchers=len(corpus["researchers"]),
                          n_without_resolved_author=sum(not w["authors"] for w in docs.values()))
    return corpus
