import unittest
import xml.etree.ElementTree as ET

from ingest.lille import lille_codes
from ingest.sources import pubmed


class AuditFixes(unittest.TestCase):
    def test_pubmed_medline_date(self):
        x = ('<PubmedArticle><MedlineCitation><PMID>9</PMID><Article><Journal><JournalIssue><PubDate>'
             '<MedlineDate>2025 Jan-Feb</MedlineDate></PubDate></JournalIssue><Title>J</Title></Journal>'
             '<ArticleTitle>T.</ArticleTitle></Article></MedlineCitation></PubmedArticle>')
        self.assertEqual(pubmed.parse_article(ET.fromstring(x))["year"], 2025)

    def test_multi_affiliation_with_belgium(self):
        s = "Univ. Lille, CHU Lille, F-59000 Lille, France; Université libre de Bruxelles, Belgium"
        self.assertEqual(lille_codes(s), ["chu", "ulille"])
        self.assertEqual(lille_codes("Lille, Belgium"), [])
        self.assertEqual(lille_codes("Université de Lille; ULB, Brussels, Belgium"), ["ulille"])


if __name__ == "__main__":
    unittest.main()
