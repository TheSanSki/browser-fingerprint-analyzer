"""Python side of the shared scoring cases in tests/vectors.json (the JS side is in score.test.mjs).

Run with either:  python3 -m unittest discover -s tests   or   pytest tests
"""
from __future__ import annotations

import importlib.util
import json
import math
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Load by path so this runs without installing FastAPI (backend/__init__.py is empty,
# but importing the package by name would need the repo root on sys.path).
_spec = importlib.util.spec_from_file_location("scoring", ROOT / "backend" / "scoring.py")
scoring = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(scoring)

VECTORS = json.loads((ROOT / "tests" / "vectors.json").read_text(encoding="utf-8"))["cases"]


class ScoringVectorTests(unittest.TestCase):
    def test_vectors(self):
        self.assertGreaterEqual(len(VECTORS), 6)
        for case in VECTORS:
            with self.subTest(case=case["name"]):
                result = scoring.score_against_table(case["table"], case["value"])
                self.assertEqual(result["kind"], case["expected_kind"])
                self.assertTrue(math.isclose(result["bits"], case["expected_bits"], abs_tol=1e-12))
                if "expected_lower_bound" in case:
                    self.assertEqual(result["lower_bound"], case["expected_lower_bound"])

    def test_surprisal_range(self):
        self.assertEqual(scoring.surprisal(1), 0.0)
        self.assertFalse(math.copysign(1, scoring.surprisal(1)) < 0)  # no -0.0
        for bad in (0, -0.1, 1.5, float("nan")):
            with self.subTest(p=bad), self.assertRaises(ValueError):
                scoring.surprisal(bad)


if __name__ == "__main__":
    unittest.main()
