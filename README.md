# FingerprintLab: Browser Fingerprint Analyzer

[![CI](https://github.com/TheSanSki/browser-fingerprint-analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/TheSanSki/browser-fingerprint-analyzer/actions/workflows/ci.yml)
![Vanilla JS](https://img.shields.io/badge/stack-vanilla%20JS-f7df1e)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

**[Live demo →](https://browser-fingerprint-analyzer-rho.vercel.app)**

Websites can recognise your browser without cookies by combining small details it exposes: user agent, screen size, timezone, how it renders graphics. FingerprintLab collects those signals in your own browser, estimates how identifying they are, and explains how to reduce them. Nothing leaves the page.

<!-- TODO(Sanjay): take a screenshot of the live demo, save it as docs/screenshot.png, and uncomment the next line. -->
<!-- ![FingerprintLab screenshot](docs/screenshot.png) -->

## Features

- Collects 7 signals with standard browser APIs, including a **canvas fingerprint** (draws hidden shapes and text, then hashes the pixels, which differ by GPU, OS and font stack).
- Scores each signal in **bits of identifying information**, using published reference values where they exist ([methodology](docs/how-it-works.md#how-this-tool-scores-you)).
- Combines everything into a 128-bit fingerprint hash (cyrb128).
- Charts, filterable signal table, per-signal mitigation advice.
- Export results as JSON or a PNG summary card.
- 100% client-side: no backend, no build step, no tracking.

## How it works

```
index.html
  └─ fingerprint.js   collect signals (navigator, screen, Intl, canvas)
       └─ entropy.js  score each signal, hash, risk level
            ├─ ui.js      render results table and verdict
            ├─ charts.js  Chart.js bar + radar charts
            └─ export.js  JSON / PNG export
```

Each module is an IIFE that exposes one namespace on `window`, so the app runs from a plain static host with no bundler.

### Scoring, honestly

A client-only tool can't know how rare *your* exact value is without a database of other people's fingerprints. So each attribute is scored with the **average entropy of that attribute in a real population**. User agent (10.0 bits), screen (4.83) and timezone (3.04) come from Eckersley's Panopticlick study (PETS 2010, 470k browsers). The others are marked as estimates in the UI. The total assumes independence, so it is an upper bound. Full details and limitations: [docs/how-it-works.md](docs/how-it-works.md).

## Run locally

No install needed:

```bash
git clone https://github.com/TheSanSki/browser-fingerprint-analyzer.git
cd browser-fingerprint-analyzer
python3 -m http.server 8000   # then open http://localhost:8000
```

## Tests

The scoring engine has unit tests using Node's built-in test runner (Node 18+, no dependencies):

```bash
node --test
```

## Security notes

- Scanned values such as the user agent are untrusted input and are rendered with `textContent`, never `innerHTML`.
- No network requests are made with your data. The only external requests are for Google Fonts and Chart.js from a CDN.

## Roadmap

- Replace the estimated reference values with figures from a larger study (for example AmIUnique).
- Add WebGL renderer, installed fonts and AudioContext signals.
- Self-host Chart.js and fonts so the page works fully offline.

## License

MIT
