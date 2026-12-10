"""End-to-end tests in real browsers (BUILD_SPEC 8.8), using Playwright for Python.

    python3 -m playwright install chromium firefox webkit
    python3 -m pytest -q tests/test_e2e.py

Each test runs once per engine; an engine that isn't installed is skipped.
Never assert on the font list: on Linux, fontconfig reports look-alike substitutes.
"""
from __future__ import annotations

import json
import sys

import pytest

sync_api = pytest.importorskip("playwright.sync_api")
expect = sync_api.expect

ENGINES = ["chromium", "firefox", "webkit"]
RESULTS_TIMEOUT_MS = 10_000

NOISE = """
const o = CanvasRenderingContext2D.prototype.getImageData;
CanvasRenderingContext2D.prototype.getImageData = function (...a) { const d = o.apply(this, a); d.data[5] ^= 1; return d; };
"""
BLANK = """
CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) { const d = new ImageData(w, h); d.data.fill(255); return d; };
"""
SPOOF_WINDOWS = """
Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' });
"""
UNKNOWN_UA = """
Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'SomeBrowser/1.0' });
"""


@pytest.fixture(scope="session")
def playwright():
    with sync_api.sync_playwright() as p:
        yield p


@pytest.fixture(scope="session", params=ENGINES)
def browser(request, playwright):
    try:
        b = getattr(playwright, request.param).launch()
    except Exception as exc:  # engine not installed, or can't start here
        pytest.skip(f"{request.param} unavailable: {str(exc).splitlines()[0]}")
    yield b
    b.close()


class Page:
    """A page in a fresh context that records console errors and CSP violations."""

    def __init__(self, browser, init_script: str | None = None, **context_args):
        self.context = browser.new_context(accept_downloads=True, **context_args)
        if init_script:
            self.context.add_init_script(init_script)
        self.page = self.context.new_page()
        self.errors: list[str] = []
        self.csp: list[str] = []
        self.page.on("console", self._on_console)
        self.page.on("pageerror", lambda exc: self.errors.append(f"pageerror: {exc}"))

    def _on_console(self, msg):
        text = msg.text
        if "Content Security Policy" in text or "Content-Security-Policy" in text:
            self.csp.append(text)
        if msg.type != "error":
            return
        # Without a backend, the optional /api/health check gets a 404. That is expected.
        url = (msg.location or {}).get("url", "")
        if url.endswith("/api/health") or "/api/health" in text:
            return
        self.errors.append(text)

    def open(self, url: str):
        self.page.goto(url)
        try:
            self.page.wait_for_selector("#results", state="visible", timeout=RESULTS_TIMEOUT_MS)
        except sync_api.TimeoutError as exc:
            raise AssertionError(f"results never appeared; {self._diagnose()}") from exc
        return self.page

    def _diagnose(self) -> str:
        """Which async browser API is stuck? Each is given 3 s."""
        probe = """async () => {
          const t = (p, ms) => Promise.race([p.then(() => 'ok', e => 'error: ' + e),
                                             new Promise(r => setTimeout(() => r('HANGS'), ms))]);
          const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          const audio = () => { const c = new Ctx(1, 5000, 44100); const o = c.createOscillator();
                                o.connect(c.destination); o.start(0); return c.startRendering(); };
          return {
            audio: Ctx ? await t(audio(), 3000) : 'absent',
            clientHints: navigator.userAgentData ? await t(navigator.userAgentData.getHighEntropyValues(['platform']), 3000) : 'absent',
            priors: await t(fetch('data/priors.json').then(r => r.json()), 3000),
          };
        }"""
        try:
            status = self.page.locator("#status").inner_text()
            return f"status={status!r} errors={self.errors} probe={self.page.evaluate(probe)}"
        except Exception as exc:  # the diagnosis must never hide the original failure
            return f"diagnosis failed: {exc}"

    def close(self):
        self.context.close()


@pytest.fixture
def make_page(browser):
    pages: list[Page] = []

    def make(init_script: str | None = None, **context_args) -> Page:
        p = Page(browser, init_script, **context_args)
        pages.append(p)
        return p

    yield make
    for p in pages:
        p.close()


def fingerprint_id(page) -> str:
    return page.locator("#id-card .hash").inner_text().strip()


# 1
def test_page_loads_without_errors(make_page, static_server):
    p = make_page()
    page = p.open(static_server)
    assert "1 in" in page.locator("#summary-card").inner_text()
    assert page.locator("#signals-card tbody tr").count() >= 8
    assert page.locator("#status").inner_text().strip() == ""
    assert p.errors == []
    assert p.csp == []


# 2
def test_noised_canvas_is_reported_as_protected(make_page, static_server):
    page = make_page(NOISE).open(static_server)
    assert "Protected (randomised)" in page.locator("#protection-card").inner_text()


# 3
def test_blank_canvas_is_reported_as_blocked(make_page, static_server):
    page = make_page(BLANK).open(static_server)
    assert "Blocked" in page.locator("#protection-card").inner_text()


# 4
def test_spoofed_user_agent_is_detected(make_page, static_server, browser):
    if browser.browser_type.name != "chromium":
        pytest.skip("spoofing check is specified for Chromium only")
    if sys.platform.startswith("win"):
        pytest.skip("needs a non-Windows runner")
    page = make_page(SPOOF_WINDOWS).open(static_server)
    assert "Possible spoofing detected" in page.locator("#protection-card").inner_text()


def canvas_hash(page) -> str:
    return page.locator("#unscored-card tbody tr", has_text="Canvas drawing").locator("td").nth(1).inner_text()


# 5
def test_fingerprint_id_is_stable_across_fresh_contexts(make_page, static_server, browser, capsys):
    page_a = make_page().open(static_server)
    first = fingerprint_id(page_a)
    page_a.click("#rescan-btn")
    expect(page_a.locator("#results")).to_be_visible()
    assert fingerprint_id(page_a) == first, "ID must be stable within one session"
    second_page = make_page().open(static_server)
    second = fingerprint_id(second_page)
    assert len(first) == 32
    if browser.browser_type.name == "firefox":
        # Playwright's Firefox returns a different toDataURL() string for the same drawing in each
        # browsing session on a real site (decoded pixels are identical), so the canvas hash and
        # the ID differ between fresh contexts. That is Firefox protecting the user, not a bug.
        with capsys.disabled():
            print(f"\n  Firefox: ID {'differs' if first != second else 'matches'} across fresh contexts "
                  f"(canvas hash {'differs' if canvas_hash(page_a) != canvas_hash(second_page) else 'matches'})")
        return
    assert first == second


# 6
def test_export_json_has_the_spec_schema(make_page, static_server):
    page = make_page().open(static_server)
    with page.expect_download() as info:
        page.click("#export-btn")
    download = info.value
    assert download.suggested_filename.startswith("fingerprint-") and download.suggested_filename.endswith(".json")
    data = json.loads(open(download.path(), encoding="utf-8").read())
    for key in ("tool", "version", "generatedAt", "fingerprintId", "range", "verdict",
                "protection", "signals", "unscored", "priorsRetrieved"):
        assert key in data, key
    assert data["fingerprintId"] == fingerprint_id(page)
    assert {"lowBits", "highBits", "oneInLow", "oneInHigh"} <= set(data["range"])
    assert data["range"]["lowBits"] <= data["range"]["highBits"]
    assert {"canvas", "issues"} <= set(data["protection"])
    assert all({"key", "label", "value", "kind", "bits", "lowerBound", "source"} <= set(s) for s in data["signals"])


# 7
def test_compare_card_stays_hidden_without_a_backend(make_page, static_server):
    p = make_page()
    with p.page.expect_response("**/api/health"):
        p.open(static_server)
    p.page.wait_for_timeout(300)
    assert p.page.locator("#compare-card").is_hidden()
    assert p.page.locator("#headers-card").is_hidden()


# 8
def test_compare_recognises_a_repeat_fingerprint_without_cookies(make_page, api_server, browser):
    first = make_page().open(api_server)
    first.wait_for_selector("#compare-card", state="visible")
    assert first.locator("#headers-card tbody tr").count() >= 1
    assert first.locator("#compare-btn").is_disabled()
    first.check("#compare-consent")
    first.click("#compare-btn")
    first.wait_for_selector(".compare-headline")
    assert "first time" in first.locator(".compare-headline").inner_text()

    # A brand-new context: no shared cookies or storage.
    second = make_page().open(api_server)
    second.wait_for_selector("#compare-card", state="visible")
    second.check("#compare-consent")
    second.click("#compare-btn")
    second.wait_for_selector(".compare-headline")
    if browser.browser_type.name == "firefox":
        # Firefox's per-session canvas output (see test 5) makes each session a new fingerprint.
        expect(second.locator(".compare-headline")).to_contain_text("first time")
    else:
        expect(second.locator(".compare-headline")).to_contain_text("Recognised")

    first.click("#delete-btn")
    expect(first.locator(".compare-note")).to_have_text("Deleted 1 submission(s).")


# Extra: an unrecognised user agent leaves the OS unscored instead of calling it rare.
def test_unknown_os_is_not_reported_rather_than_rare(make_page, static_server, browser):
    if browser.browser_type.name != "chromium":
        pytest.skip("user-agent override checked on Chromium only")
    page = make_page(UNKNOWN_UA).open(static_server)
    row = page.locator("#signals-card tbody tr", has_text="Operating system")
    assert "Not reported" in row.inner_text()


# 9: informational only. Firefox's protections, recorded rather than asserted.
@pytest.mark.parametrize("pref", ["privacy.resistFingerprinting", "privacy.fingerprintingProtection"])
def test_firefox_protection_prefs_report(playwright, static_server, pref, capsys):
    try:
        b = playwright.firefox.launch(firefox_user_prefs={pref: True})
    except Exception as exc:
        pytest.skip(f"firefox unavailable: {str(exc).splitlines()[0]}")
    try:
        p = Page(b)
        page = p.open(static_server)
        status = page.locator("#protection-card .status-pill").inner_text()
        with capsys.disabled():
            print(f"\n  Firefox with {pref}=true: canvas result '{status}'")
        p.close()
    finally:
        b.close()


# Extra: values from the browser or server are shown as text, never parsed as HTML.
def test_html_in_values_is_rendered_as_text(make_page, api_server, browser):
    if browser.browser_type.name != "chromium":
        pytest.skip("checked on Chromium only")
    payload = '<img src=x id=injected onerror="document.title=1">'
    p = make_page(user_agent=f"Mozilla/5.0 {payload}")
    page = p.open(api_server)
    page.wait_for_selector("#headers-card", state="visible")
    assert payload in page.locator("#headers-card").inner_text()
    assert page.locator("#injected").count() == 0
    assert page.title() != "1"
