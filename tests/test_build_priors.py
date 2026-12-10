"""Tests for pipeline/build_priors.py.

Run with either:  python3 -m unittest discover -s tests   or   pytest tests
"""
from __future__ import annotations

import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("build_priors", ROOT / "pipeline" / "build_priors.py")
bp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bp)


class CsvTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def write(self, text: str, name: str = "t.csv") -> Path:
        path = self.dir / name
        path.write_text(text, encoding="utf-8")
        return path

    def test_parses_percentages_and_skips_header(self):
        shares = bp.read_share_csv(self.write("Browser,Share,Extra\nChrome,65.09,x\nEdge,14.64%,y\n"))
        self.assertEqual(shares, {"Chrome": 0.6509, "Edge": 0.1464})

    def test_drops_other_unknown_zero_and_blank_rows(self):
        shares = bp.read_share_csv(self.write("OS,Share\nWindows,76\nOther,3\nunknown,2\nBeOS,0\nHaiku,\n\n"))
        self.assertEqual(shares, {"Windows": 0.76})

    def test_rejects_duplicate_rows(self):
        with self.assertRaises(ValueError):
            bp.read_share_csv(self.write("OS,Share\nWindows,50\nWindows,20\n"))

    def test_rejects_empty_table(self):
        with self.assertRaises(ValueError):
            bp.read_share_csv(self.write("OS,Share\nOther,100\n"))


class PriorTests(unittest.TestCase):
    META = {"file": "t.csv", "source": "S", "url": "U"}

    def test_min_p_and_residual(self):
        prior = bp.build_prior({"A": 0.5, "B": 0.3}, self.META)
        self.assertEqual(list(prior["values"]), ["A", "B"])
        self.assertEqual(prior["min_p"], 0.3)
        self.assertAlmostEqual(prior["residual"], 0.2)

    def test_residual_floor(self):
        prior = bp.build_prior({"A": 0.7206, "B": 0.2794}, self.META)
        self.assertEqual(prior["residual"], bp.RESIDUAL_FLOOR)

    def test_rejects_shares_over_one(self):
        with self.assertRaises(ValueError):
            bp.build_prior({"A": 0.8, "B": 0.3}, self.META)


class RealManifestTests(unittest.TestCase):
    TABLES = {"screenDesktop", "screenMobile", "osDesktop", "osMobile", "browserDesktop", "browserMobile"}

    def test_build_on_real_manifest(self):
        manifest = json.loads((bp.RAW / "manifest.json").read_text(encoding="utf-8"))
        built = bp.build(manifest, bp.RAW)
        self.assertEqual(set(built["share_tables"]), self.TABLES)
        for name, table in built["share_tables"].items():
            with self.subTest(table=name):
                self.assertLessEqual(table["min_p"], max(table["values"].values()))
                self.assertLessEqual(sum(table["values"].values()), 1.0 + 1e-6)
                self.assertGreaterEqual(table["residual"], bp.RESIDUAL_FLOOR)
                self.assertTrue(table["source"] and table["url"].startswith("https://"))
        self.assertTrue(built["literature"])
        self.assertTrue(built["literature_source"]["url"].startswith("https://"))


class CommittedDataTests(unittest.TestCase):
    def test_priors_json_is_up_to_date(self):
        """data/priors.json must match what the pipeline builds from data/raw/."""
        manifest = json.loads((bp.RAW / "manifest.json").read_text(encoding="utf-8"))
        built = bp.build(manifest, bp.RAW)
        committed = json.loads(bp.OUT.read_text(encoding="utf-8"))
        self.assertEqual(built, committed, "re-run: python3 pipeline/build_priors.py")

    def test_every_table_is_a_valid_distribution(self):
        committed = json.loads(bp.OUT.read_text(encoding="utf-8"))
        for name, table in committed["share_tables"].items():
            with self.subTest(table=name):
                self.assertLessEqual(sum(table["values"].values()), 1.0 + 1e-6)
                self.assertGreater(table["residual"], 0)
                self.assertEqual(table["min_p"], min(table["values"].values()))


if __name__ == "__main__":
    unittest.main()
