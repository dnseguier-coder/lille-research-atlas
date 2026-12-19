"""Historique et contrôles de la construction privée."""
import json
from pathlib import Path
import tempfile
import unittest

from ingest.links import attach, full_name, signatures
from tools.edition import prepare
from tools.embeddings import digest


class LinkTests(unittest.TestCase):
    def test_signatures(self):
        self.assertEqual(full_name("P. Martin"), "")
        self.assertEqual(full_name("Alice Durand-Martin"), "alice durand martin")
        rows = list(signatures([{
            "year": 2021, "id": "pmid:1", "doi": "",
            "authors": [
                {"name": "J Martin", "affs": ["Université de Lille"]},
                {"name": "Julie Martin", "affs": ["Lille, Belgium"]},
                {"name": "Claire Martin", "affs": ["CHU de Lille"]},
            ]}], 2021))
        self.assertEqual(rows, [["pmid:1", "", [["claire martin", None]]]])

    def test_ambiguity_and_identifiers(self):
        oid = "0000-0002-1825-0097"
        people = [{"name": "Alice Martin", "id": "o"+oid, "orcid": oid},
                  {"name": "Anne Martin", "id": "anne1"},
                  {"name": "Anne Martin", "id": "anne2"},
                  {"name": "Roger Dubois", "id": "roger"}]
        data = {"researchers": people, "meta": {"years": [2025, 2025]}}
        history = {"pubmed": [[2022, "1", "A"], [2022, "2", "B"], [2022, "3", "C"]]}
        cache = [
            ["pmid:1", "", [["alice durand", oid], ["anne martin", None], ["roger dubois", None]]],
            ["pmid:2", "", [["alice martin", "0000-0001-5109-3700"]]],
            ["pmid:3", "", [["alice martin", None], ["roger dubois", None], ["roger dubois", None]]],
            ["pmid:4", "", [["roger dubois", None]]],
        ]
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            (path/"pubmed-2022.json").write_text(json.dumps(cache))
            (path/"pubmed-2025.json").write_text("[]")
            attach(data, history, path)
        self.assertEqual(data["prior"]["coverage"], {"pubmed": [2022]})
        self.assertEqual(data["prior"]["rows"], [["pubmed", 0, ["o"+oid, "roger"], ["o"+oid]]])

    def test_index_must_match_corpus(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            annual, history, vectors = path/"works.json", path/"history.json", path/"index.json"
            annual.write_text('{"works":[{}]}')
            history.write_text('{"hal":[{}]}')
            vectors.write_text('{"checksum":"unknown"}')
            with self.assertRaisesRegex(ValueError, "autre édition"):
                prepare(annual, history, path/"site", vectors)
            vectors.write_text(json.dumps({"checksum": digest(annual), "size": 384, "vectors": "AA=="}))
            with self.assertRaisesRegex(ValueError, "Taille"):
                prepare(annual, history, path/"site", vectors)
            self.assertFalse((path/"site").exists())
