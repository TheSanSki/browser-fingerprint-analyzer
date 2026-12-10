"""Build data/priors.json from the CSVs and manifest in data/raw/.

    python3 pipeline/build_priors.py

To refresh the data: open each URL listed in data/raw/manifest.json, copy the
table into the matching CSV (label, percentage), update "retrieved" and the
month in "source", then re-run this script. StatCounter data is licensed
CC BY-SA 3.0 and must be credited with a link; the page footer does that.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "priors.json"
RESIDUAL_FLOOR = 0.001


def read_share_csv(path: Path) -> dict[str, float]:
    """Read a two-column CSV (label, percentage) into {label: probability}.

    Only the first two columns are used, because export headers vary.
    'Other' and 'Unknown' are buckets, not real values, so they are dropped.
    """
    shares: dict[str, float] = {}
    with path.open(newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader)  # header row
        for row in reader:
            if len(row) < 2 or not row[1].strip():
                continue
            label = row[0].strip()
            if label.lower() in {"other", "unknown"}:
                continue
            pct = float(row[1].strip().rstrip("%"))
            if pct <= 0:
                continue
            if label in shares:
                raise ValueError(f"{path.name}: duplicate row {label!r}")
            shares[label] = round(pct / 100.0, 6)
    if not shares:
        raise ValueError(f"{path.name}: no usable rows")
    return shares


def build_prior(shares: dict[str, float], meta: dict) -> dict:
    total = sum(shares.values())
    if total > 1.0 + 1e-6:
        raise ValueError(f"{meta['file']}: shares sum to {total:.4f} > 1")
    return {
        "source": meta["source"],
        "url": meta["url"],
        "values": dict(sorted(shares.items(), key=lambda kv: -kv[1])),
        # Smallest listed share: an unlisted value cannot be more common than this.
        "min_p": min(shares.values()),
        # Share left for every value the table does not list. Floored at 0.1%,
        # because published percentages are rounded and tiny rows are dropped.
        "residual": round(max(1.0 - total, RESIDUAL_FLOOR), 6),
    }


def build(manifest: dict, raw_dir: Path) -> dict:
    priors = {
        "retrieved": manifest["retrieved"],
        "share_tables": {},
        "literature": {k: v for k, v in manifest["literature_entropy"].items() if not k.startswith("_")},
        "literature_source": {
            "source": manifest["literature_entropy"]["_source"],
            "url": manifest["literature_entropy"]["_url"],
            "caveat": manifest["literature_entropy"]["_caveat"],
        },
    }
    for attr, meta in manifest["share_tables"].items():
        priors["share_tables"][attr] = build_prior(read_share_csv(raw_dir / meta["file"]), meta)
    return priors


def main() -> None:
    manifest = json.loads((RAW / "manifest.json").read_text(encoding="utf-8"))
    priors = build(manifest, RAW)
    OUT.write_text(json.dumps(priors, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(priors['share_tables'])} share tables, "
          f"{len(priors['literature'])} literature entries")


if __name__ == "__main__":
    main()
