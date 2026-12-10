import importlib
import math

import pytest
from fastapi.testclient import TestClient

from analysis.uniqueness import entropy, load_rows, mutual_information, percent_unique, uniqueness_curve

SIG = {"browser": "Chrome", "os": "Windows", "screen": "1920x1080", "timezone": "Asia/Kolkata"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("FPA_DB", str(tmp_path / "t.sqlite3"))
    monkeypatch.setenv("FPA_HMAC_KEY", "00" * 32)
    import backend.app as appmod
    appmod = importlib.reload(appmod)
    return TestClient(appmod.app), appmod, tmp_path


def post(c, consent=True, signals=SIG):
    return c.post("/api/submit", json={"consent": consent, "signals": signals})


def test_health(client):
    c, *_ = client
    assert c.get("/api/health").json() == {"ok": True}


def test_no_consent_stores_nothing(client):
    c, _, tmp = client
    assert post(c, consent=False).status_code == 400
    assert not (tmp / "t.sqlite3").exists()


def test_unknown_signal_rejected(client):
    c, *_ = client
    assert post(c, signals={"ip": "1.2.3.4"}).status_code == 422


def test_revisit_recognised_and_deletable(client):
    c, *_ = client
    first = post(c).json()
    assert first["seen_before"] == 0 and first["anonymity_set"] == 1 and first["per_signal"] == {}
    second = post(c).json()
    assert second["seen_before"] == 1 and second["anonymity_set"] == 2 and second["first_seen"]
    assert c.delete(f"/api/submission/{first['delete_token']}").json() == {"deleted": 1}
    assert c.delete(f"/api/submission/{first['delete_token']}").status_code == 404
    assert post(c).json()["total"] == 2


def test_per_signal_shares_only_with_enough_data(client, monkeypatch):
    c, appmod, _ = client
    monkeypatch.setattr(appmod, "MIN_SAMPLE", 2)
    post(c)
    r = post(c).json()
    assert r["enough_data"] and r["per_signal"]["screen"] == {"count": 2, "share": 1.0}


def test_raw_values_never_hit_the_database(client):
    c, _, tmp = client
    post(c)
    raw = (tmp / "t.sqlite3").read_bytes()
    assert b"Asia/Kolkata" not in raw and b"1920x1080" not in raw


def test_rate_limit(client, monkeypatch):
    c, appmod, _ = client
    monkeypatch.setattr(appmod, "RATE_LIMIT", 2)
    assert [post(c).status_code for _ in range(3)] == [200, 200, 429]


def test_private_files_not_served(client):
    c, *_ = client
    for path in ("/.git/HEAD", "/backend/app.py", "/backend/fpa.sqlite3", "/HANDOFF.md"):
        assert c.get(path).status_code == 404, path
    assert c.get("/js/score.js").status_code == 200
    assert c.get("/data/priors.json").status_code == 200


def test_entropy_and_uniqueness():
    assert entropy(["a", "b", "c", "d"]) == 2.0
    rows = [{"x": "a", "y": "a"}, {"x": "a", "y": "b"}, {"x": "b", "y": "c"}, {"x": "b", "y": "c"}]
    assert percent_unique(rows, ["x", "y"]) == 50.0
    assert math.isclose(mutual_information(rows, "x", "y"), entropy([r["x"] for r in rows]))
    assert uniqueness_curve(rows, ["x", "y"], [4, 10]) == [(4, 50.0)]


def test_analysis_reads_database(client):
    c, _, tmp = client
    post(c)
    post(c, signals={**SIG, "screen": "1366x768"})
    rows, names = load_rows(str(tmp / "t.sqlite3"))
    assert len(rows) == 2 and names == sorted(SIG)
    assert percent_unique(rows, names) == 100.0
