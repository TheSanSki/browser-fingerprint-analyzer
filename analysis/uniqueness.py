"""Dataset-level statistics, the way the literature reports them.

- Shannon entropy per signal, and normalised entropy H / log2(N)
  (Laperdrix et al., IEEE S&P 2016), so datasets of different sizes compare.
- Percent of fingerprints that are unique (Eckersley 2010; Gomez-Boix et al. 2018).
- Uniqueness vs. sample size: subsample the data and watch the curve. Small
  samples make almost everyone look unique (Mozilla's 2026 study needed
  millions of users before estimates settled), so plot this before claiming anything.
- Mutual information between pairs: shows which signals are redundant.

Input: rows from the backend database (one dict of signal -> value hash per
submission). Values are keyed hashes, which is all that equality counting needs.

    python3 -m analysis.uniqueness [path/to/fpa.sqlite3]
"""
from __future__ import annotations

import math
import random
import sqlite3
import sys
from collections import Counter
from itertools import combinations


def entropy(values: list[str]) -> float:
    n = len(values)
    return 0.0 - sum(c / n * math.log2(c / n) for c in Counter(values).values())


def normalised_entropy(values: list[str]) -> float:
    n = len(values)
    return entropy(values) / math.log2(n) if n > 1 else 0.0


def fingerprint(row: dict[str, str], signals: list[str]) -> tuple:
    return tuple(row.get(s) for s in signals)


def percent_unique(rows: list[dict], signals: list[str]) -> float:
    counts = Counter(fingerprint(r, signals) for r in rows)
    return 100 * sum(1 for r in rows if counts[fingerprint(r, signals)] == 1) / len(rows)


def uniqueness_curve(rows, signals, sizes, seed=0):
    rng = random.Random(seed)
    return [(n, percent_unique(rng.sample(rows, n), signals)) for n in sizes if n <= len(rows)]


def mutual_information(rows, a: str, b: str) -> float:
    """I(A;B) = H(A) + H(B) - H(A,B). High values mean the pair is largely redundant."""
    xa = [r.get(a) for r in rows]
    xb = [r.get(b) for r in rows]
    return entropy(xa) + entropy(xb) - entropy(list(zip(xa, xb)))


def report(rows: list[dict], signals: list[str]) -> None:
    print(f"N = {len(rows)}")
    for s in sorted(signals, key=lambda s: -entropy([r.get(s) for r in rows])):
        vals = [r.get(s) for r in rows]
        print(f"  {s:20s} H={entropy(vals):6.2f} bits  normalised={normalised_entropy(vals):.3f}")
    print(f"  unique fingerprints: {percent_unique(rows, signals):.1f}%")
    pairs = sorted(combinations(signals, 2), key=lambda p: -mutual_information(rows, *p))[:5]
    for a, b in pairs:
        print(f"  MI({a}, {b}) = {mutual_information(rows, a, b):.2f} bits")


def load_rows(db_path: str) -> tuple[list[dict], list[str]]:
    """Read every submission as {signal name: value hash}."""
    conn = sqlite3.connect(db_path)
    try:
        rows: dict[int, dict] = {}
        for sid, name, value in conn.execute("SELECT submission_id, name, value_hash FROM signal"):
            rows.setdefault(sid, {})[name] = value
    finally:
        conn.close()
    signals = sorted({k for r in rows.values() for k in r})
    return list(rows.values()), signals


if __name__ == "__main__":
    data, names = load_rows(sys.argv[1] if len(sys.argv) > 1 else "backend/fpa.sqlite3")
    if len(data) < 2:
        sys.exit("Need at least 2 submissions.")
    report(data, names)
    sizes = [n for n in (10, 30, 100, 300, 1000, 3000, 10000) if n <= len(data)]
    for n, pct in uniqueness_curve(data, names, sizes):
        print(f"  N={n:>6}: {pct:5.1f}% unique")
