"""Python mirror of scoreAgainstTable in js/score.js.

Both sides are tested against the same cases in tests/vectors.json
(tests/score.test.mjs and tests/test_scoring_vectors.py), so they cannot drift apart.
"""
from __future__ import annotations

import math


def surprisal(p: float) -> float:
    """Bits of identifying information in a value shared by a fraction p of browsers."""
    if not 0 < p <= 1:
        raise ValueError(f"probability out of range: {p}")
    return 0.0 - math.log2(p)  # not -math.log2(p), which gives -0.0 for p = 1


def score_against_table(table: dict, value: str | None) -> dict:
    """Score a value against a share table from data/priors.json.

    - Listed value: its exact share.
    - Unlisted value: the table is a top-k list, so the value cannot be more common
      than the smallest listed share, nor than the unlisted remainder. That gives a
      lower bound on its rarity: p <= min(min_p, residual).
    - Missing value: unavailable, 0 bits.
    """
    if value is None or value == "":
        return {"kind": "unavailable", "bits": 0}
    p = table["values"].get(value)
    if p is not None:
        return {"kind": "measured", "p": p, "bits": surprisal(p), "lower_bound": False}
    p_max = min(table["min_p"], table["residual"])
    return {"kind": "measured", "p": p_max, "bits": surprisal(p_max), "lower_bound": True}
