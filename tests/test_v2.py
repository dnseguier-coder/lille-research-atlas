import unittest
from ingest.lille import build_corpus, lille_codes


def work(i, names):
    return dict(id=str(i), src="pubmed", title="T", authors=[
        dict(name=name, affs=["CHU Lille"]) for name in names])


class Migration(unittest.TestCase):
    def test_mentions(self):
        raw = [work(i, ["J Dupont"]) for i in range(10)]
        self.assertEqual(len(build_corpus(raw)["researchers"]), 10)
        v = build_corpus(raw, identity_v2=True)
        self.assertEqual(v["researchers"], [])
        self.assertEqual(v["meta"]["n_unresolved"], 10)
        self.assertTrue(all(not w["authors"] for w in v["works"]))

    def test_positions(self):
        w = work(1, ["Alice Martin", "Jean Durand", "Alain Dubois"])
        w["authors"][1]["affs"] = ["Paris"]
        v = build_corpus([w], identity_v2=True)
        self.assertEqual([x["position"] for x in v["works"][0]["mentions"]], [1,3])
        self.assertEqual(v["researchers"][0]["co_weighted"][0][1], .5)
        self.assertIsNone(v["works"][0]["mentions"][0]["corresponding"])

    def test_segment(self):
        w = work(1, ["Alice Martin"])
        w["authors"][0]["affs"] = ["Lille, France; Université de Bruxelles, Belgium"]
        self.assertFalse(build_corpus([w], strict=True)["researchers"])
