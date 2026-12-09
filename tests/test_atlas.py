import datetime as dt
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError

from ingest import netget, run
from ingest.lille import build_corpus, lille_codes
from ingest.sources import ctgov, hal, openalex, pubmed


def work(uid, name, orcid=None):
    return dict(id=uid, src="pubmed", title="Même titre", year=2025,
                authors=[dict(name=name, orcid=orcid, affs=["CHU de Lille"])])


class AtlasTests(unittest.TestCase):
    def test_places(self):
        for label in ["Lille, Belgium", "Lillehammer", "CHRU Nancy", "Institut Pasteur, rue de Lille"]:
            self.assertEqual(lille_codes(label), [])
        for label in ["CHRU de Lille", "CHU Lille", "Hôpital Roger Salengro"]:
            self.assertIn("chu", lille_codes(label))
        self.assertIn("pasteur", lille_codes("Institut Pasteur de Lille"))
        self.assertIn("inserm", lille_codes("Inserm, Lille, France"))

    def test_identity(self):
        a = work("a", "Alice Martin", "0000-0002-1825-0097")
        b = work("b", "Alice Martin", "0000-0001-5109-3700")
        c = work("c", "Alice Martin")
        d = work("d", "Anne Martin")
        people = build_corpus([a, b, c, d])["researchers"]
        self.assertEqual(len(people), 4)
        self.assertEqual({p["id"] for p in people},
                         {p["id"] for p in build_corpus([d, b, a, c])["researchers"]})
        self.assertEqual(len(build_corpus([c, work("e", "Alice de Martin")])["researchers"]), 2)

    def test_doi(self):
        a = dict(work("a", "Alice Martin"), doi="10.1/ABC", kw=["test"])
        b = dict(work("b", "Alice Martin"), doi="https://doi.org/10.1/abc", kw=["test"], src="hal")
        corpus = build_corpus([a, b])
        self.assertEqual(corpus["works"][0]["ids"], ["a", "b"])
        self.assertEqual(corpus["researchers"][0]["topics"], [("test", 1)])

    def test_hal(self):
        record = dict(title_s=["Title"], halId_s="hal-1", domain_s=["0.shs"],
                      authFullName_s=["Alice Martin", "Bob Martin"], authORCIDIdExt_s=["identifier"],
                      authIdHasStructure_fs=["1_FacetSep_Bob Martin_JoinSep_4_FacetSep_CHU Lille"])
        parsed = hal.parse(record)
        self.assertIsNone(parsed["authors"][0]["orcid"])
        self.assertEqual(parsed["authors"][1]["affs"], ["CHU Lille"])
        self.assertIn("Sciences de l’Homme et Société", parsed["disciplines"])

    def test_ctgov(self):
        loc = dict(city="Lille", country="Belgium")
        trial = dict(protocolSection=dict(identificationModule=dict(nctId="NCT1", briefTitle="Title"),
                     contactsLocationsModule=dict(locations=[loc]), statusModule=dict(startDateStruct=dict(date="2025-03"))))
        self.assertIsNone(ctgov.parse(trial))
        loc["country"] = "France"
        with patch.object(ctgov, "get", side_effect=[dict(studies=[trial], totalCount=2, nextPageToken="x"),
                                                     dict(studies=[trial])]) as get:
            self.assertEqual(len(ctgov.fetch()), 2)
            self.assertEqual(get.call_args.args[1]["pageToken"], "x")
        self.assertFalse(build_corpus([ctgov.parse(trial)])["researchers"])

    def test_pubmed_split(self):
        start, end = dt.date(2025, 1, 1), dt.date(2025, 1, 2)
        def page(count, ids):
            return dict(esearchresult=dict(count=str(count), idlist=ids))
        ids = list(map(str, range(10001)))
        with patch.object(pubmed, "get", side_effect=[page(10001, ids[:9999]), page(5001, ids[:5001]),
                                                     page(5001, ids[5000:])]):
            self.assertEqual(pubmed._ids(start, end), ids)

    def test_incomplete_efetch(self):
        with patch.object(pubmed, "_ids", return_value=["1"]), patch.object(pubmed, "get", return_value=b"<empty/>"):
            with self.assertRaises(RuntimeError):
                pubmed.fetch()

    def test_openalex_cursor(self):
        page = dict(results=[dict(id="https://openalex.org/W1", title="Test")], meta=dict(next_cursor="*", count=2))
        with patch.dict(os.environ, OPENALEX_API_KEY="test"), patch.object(openalex, "get", return_value=page):
            with self.assertRaisesRegex(RuntimeError, "curseur"):
                openalex.fetch()

    def test_no_secrets(self):
        with patch.object(netget.urllib.request, "urlopen", side_effect=URLError("test")):
            with self.assertRaises(RuntimeError) as err:
                netget.get("https://example.org", dict(api_key="secret", email="mail"), retries=1)
            self.assertNotIn("secret", str(err.exception))
            self.assertNotIn("mail", str(err.exception))

    def test_partial_run(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(run, "OUT", Path(tmp) / "corpus.json"):
            run.OUT.write_text("unchanged")
            with patch("sys.argv", ["run", "--sources", "pubmed,hal"]), \
                 patch.object(pubmed, "fetch", return_value=[work("a", "Alice Martin")]), \
                 patch.object(hal, "fetch", side_effect=RuntimeError("test")), self.assertRaises(SystemExit):
                run.main()
            self.assertEqual(run.OUT.read_text(), "unchanged")
