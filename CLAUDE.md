# CLAUDE.md

Browser Fingerprint Analyzer: a privacy tool that shows regular users how trackable their browser is without cookies.

**The full brief is `BUILD_SPEC.md`. Read it before doing anything.** It lists what is finished (don't rewrite it), what to build,
exact UI wording, tests and the definition of done.

Conventions:
- Python, HTML, CSS and vanilla JS only. No frameworks, bundlers or npm dependencies (`node:test` for JS tests).
- The page is ES modules and must be served over HTTP: `python3 -m http.server 8000`.
- Never use `innerHTML` or similar sinks. Use the `el()` helper and `textContent`. The page has a strict CSP: no inline scripts or styles.
- Never invent statistics or citations. Every number in the UI comes from `data/priors.json`, the page's own measurements, or the sources in BUILD_SPEC.md section 3.
- Tests: `npm test`, `python3 -m pytest -q`; e2e needs `python3 -m playwright install`.
- The backend needs `FPA_HMAC_KEY` (64 hex chars): `uvicorn backend.app:app`.
