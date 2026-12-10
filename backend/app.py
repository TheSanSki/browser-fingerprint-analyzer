"""Opt-in comparison server. Also serves the static site, so the page and the
API share one origin (the page's CSP allows connect-src 'self' only).

Nothing is stored unless the request carries consent: true. What is stored:
  - one keyed hash (HMAC-SHA256) per signal, so equal values can be counted;
  - one keyed hash of the whole fingerprint, so revisits can be recognised;
  - a SHA-256 of a random deletion token, and a timestamp.
No IP addresses and no raw values are stored. Rows older than RETENTION_DAYS are purged.
Keyed hashes are pseudonymisation, not anonymisation: whoever holds the key can
test guesses. Treat the database as personal data.

Run from the repo root:
    export FPA_HMAC_KEY=$(python3 -c "import secrets; print(secrets.token_hex(32))")
    uvicorn backend.app:app --reload
"""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from collections import defaultdict, deque
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = os.environ.get("FPA_DB", str(ROOT / "backend" / "fpa.sqlite3"))
RETENTION_DAYS = 90
MIN_SAMPLE = 1000          # below this, per-signal shares are not shown
RATE_LIMIT = 10            # submissions per client per window
RATE_WINDOW_S = 60

# Only these keys are accepted. Must match SUBMIT_KEYS in js/compare.js.
ALLOWED_SIGNALS = {
    "browser", "browserVersion", "os", "device", "screen", "webglRenderer", "webglVendor",
    "hardwareConcurrency", "timezone", "languages", "deviceMemory", "maxTouchPoints",
    "colorDepth", "canvasHash", "audio", "fonts", "availScreen", "pixelRatio", "colorScheme",
}

app = FastAPI(title="Browser Fingerprint Analyzer API", docs_url=None, redoc_url=None)

# In-memory only: client address -> recent submission times. Never written to disk.
_recent: dict[str, deque] = defaultdict(deque)


def _key() -> bytes:
    key = os.environ.get("FPA_HMAC_KEY")
    if not key:
        raise RuntimeError("Set FPA_HMAC_KEY (64 hex characters) before starting the server.")
    return bytes.fromhex(key)


def _h(text: str) -> str:
    return hmac.new(_key(), text.encode(), hashlib.sha256).hexdigest()


def db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS submission (
            id INTEGER PRIMARY KEY,
            created_at REAL NOT NULL,
            fp_hash TEXT NOT NULL,
            delete_hash TEXT NOT NULL UNIQUE
        );
        CREATE TABLE IF NOT EXISTS signal (
            submission_id INTEGER NOT NULL REFERENCES submission(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            value_hash TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_signal ON signal(name, value_hash);
        CREATE INDEX IF NOT EXISTS idx_fp ON submission(fp_hash);
        """
    )
    cutoff = time.time() - RETENTION_DAYS * 86400
    conn.execute("DELETE FROM submission WHERE created_at < ?", (cutoff,))
    conn.commit()
    return conn


def _rate_limited(client: str) -> bool:
    now = time.monotonic()
    q = _recent[client]
    while q and now - q[0] > RATE_WINDOW_S:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        return True
    q.append(now)
    return False


class Submission(BaseModel):
    consent: bool
    signals: dict[str, str] = Field(max_length=len(ALLOWED_SIGNALS))

    @field_validator("signals")
    @classmethod
    def only_known_signals(cls, v: dict[str, str]) -> dict[str, str]:
        unknown = set(v) - ALLOWED_SIGNALS
        if unknown:
            raise ValueError(f"unknown signals: {sorted(unknown)}")
        if any(len(val) > 2000 for val in v.values()):
            raise ValueError("signal value too long")
        return v


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.post("/api/submit")
def submit(sub: Submission, request: Request) -> dict:
    if not sub.consent:
        raise HTTPException(400, "Consent is required before anything is stored.")
    if _rate_limited(request.client.host if request.client else "unknown"):
        raise HTTPException(429, "Too many submissions. Try again in a minute.")

    fp_hash = _h("|".join(f"{k}={sub.signals[k]}" for k in sorted(sub.signals)))
    token = secrets.token_urlsafe(24)

    with closing(db()) as conn, conn:
        prev_count, first_seen = conn.execute(
            "SELECT COUNT(*), MIN(created_at) FROM submission WHERE fp_hash = ?", (fp_hash,)
        ).fetchone()
        sid = conn.execute(
            "INSERT INTO submission (created_at, fp_hash, delete_hash) VALUES (?, ?, ?)",
            (time.time(), fp_hash, hashlib.sha256(token.encode()).hexdigest()),
        ).lastrowid
        conn.executemany(
            "INSERT INTO signal (submission_id, name, value_hash) VALUES (?, ?, ?)",
            [(sid, k, _h(f"{k}={v}")) for k, v in sub.signals.items()],
        )
        total = conn.execute("SELECT COUNT(*) FROM submission").fetchone()[0]
        same_fp = conn.execute(
            "SELECT COUNT(*) FROM submission WHERE fp_hash = ?", (fp_hash,)
        ).fetchone()[0]
        per_signal = {}
        if total >= MIN_SAMPLE:
            for k, v in sub.signals.items():
                count = conn.execute(
                    "SELECT COUNT(*) FROM signal WHERE name = ? AND value_hash = ?",
                    (k, _h(f"{k}={v}")),
                ).fetchone()[0]
                per_signal[k] = {"count": count, "share": count / total}

    return {
        "total": total,
        "enough_data": total >= MIN_SAMPLE,
        "min_sample": MIN_SAMPLE,
        "anonymity_set": same_fp,          # submissions with exactly this fingerprint, incl. this one
        "seen_before": prev_count,         # earlier submissions with this fingerprint
        "first_seen": first_seen,          # unix seconds, or null
        "per_signal": per_signal,          # empty until MIN_SAMPLE submissions
        "delete_token": token,             # returned once; the client keeps it to delete later
    }


@app.delete("/api/submission/{token}")
def delete(token: str) -> dict:
    with closing(db()) as conn, conn:
        n = conn.execute(
            "DELETE FROM submission WHERE delete_hash = ?",
            (hashlib.sha256(token.encode()).hexdigest(),),
        ).rowcount
    if n == 0:
        raise HTTPException(404, "No submission for that token.")
    return {"deleted": n}


@app.get("/api/headers")
def headers(request: Request) -> dict:
    """Echo the headers every site receives before any JavaScript runs. Not stored."""
    keep = ("user-agent", "accept", "accept-language", "accept-encoding",
            "sec-ch-ua", "sec-ch-ua-mobile", "sec-ch-ua-platform", "dnt", "sec-gpc")
    return {h: request.headers[h] for h in keep if h in request.headers}


# Static site. Only public folders are mounted: never the repo root, which
# would expose .git, backend/ and the database.
for folder in ("js", "css", "data"):
    if (ROOT / folder).is_dir():
        app.mount(f"/{folder}", StaticFiles(directory=ROOT / folder), name=folder)


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(ROOT / "index.html")
