"""Shared fixtures: real servers on free ports, started from the repo root.

Standard library only, so the unit tests still run without Playwright installed.
"""
from __future__ import annotations

import os
import secrets
import socket
import subprocess
import sys
import time
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _wait_for_port(port: int, proc: subprocess.Popen, timeout: float = 15.0) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(f"server exited early with code {proc.returncode}")
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.2):
                return
        except OSError:
            time.sleep(0.1)
    raise RuntimeError(f"server did not start on port {port}")


def _start(cmd: list[str], port: int, env: dict | None = None):
    proc = subprocess.Popen(cmd, cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        _wait_for_port(port, proc)
    except Exception:
        proc.kill()
        raise
    return proc


def _stop(proc: subprocess.Popen) -> None:
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()


# Same as `python3 -m http.server`, but with a bigger listen backlog. The default (5) makes
# Chromium's burst of parallel module requests occasionally fail with ERR_CONNECTION_RESET,
# which leaves the page stuck on its loading line and makes these tests flaky.
STATIC_SERVER = """
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
class Server(ThreadingHTTPServer):
    request_queue_size = 128
Server(("127.0.0.1", int(sys.argv[1])), partial(SimpleHTTPRequestHandler, directory=".")).serve_forever()
"""


@pytest.fixture(scope="session")
def static_server():
    """A static file server from the repo root: the page with no backend, as on GitHub Pages."""
    port = _free_port()
    proc = _start([sys.executable, "-c", STATIC_SERVER, str(port)], port)
    yield f"http://127.0.0.1:{port}"
    _stop(proc)


@pytest.fixture
def api_server(tmp_path):
    """The FastAPI backend with a random key and a fresh database for each test."""
    pytest.importorskip("uvicorn")
    pytest.importorskip("fastapi")
    port = _free_port()
    env = {**os.environ, "FPA_HMAC_KEY": secrets.token_hex(32), "FPA_DB": str(tmp_path / "e2e.sqlite3")}
    proc = _start([sys.executable, "-m", "uvicorn", "backend.app:app", "--host", "127.0.0.1", "--port", str(port)], port, env)
    yield f"http://127.0.0.1:{port}"
    _stop(proc)
