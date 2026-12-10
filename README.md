# Browser Fingerprint Analyzer

[![CI](https://github.com/TheSanSki/browser-fingerprint-analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/TheSanSki/browser-fingerprint-analyzer/actions/workflows/ci.yml)

A privacy check that shows regular users how easily websites can recognise their browser without cookies, using real population data instead of made-up scores.

---

## What it does

The page answers three questions:

1. **How unique is my browser?** Each detail your browser exposes is compared with worldwide usage data, and the result is an honest range: "Between 1 in 22 and 1 in 21.6 million browsers share your setup."
2. **Would a site recognise me again?** A private-window test you can do yourself, plus an optional, opt-in comparison server that recognises a repeat fingerprint without cookies.
3. **Is my browser protecting me?** A canvas protection test, checks for the mismatches that spoofing tools leave behind, and advice for your browser.

By default everything runs on your device and nothing is sent anywhere. The server is only used after you tick a consent box, and it stores keyed hashes only.

## How it works

A value shared by a fraction *p* of browsers carries **−log₂(p) bits** of identifying information ("surprisal"). Every extra bit halves the crowd you hide in; about 33 bits singles out one person among everyone alive ([EFF, 2010](https://www.eff.org/deeplinks/2010/01/primer-information-theory-and-privacy)).

Signals are scored in two tiers:

| Tier | Signals | How |
| --- | --- | --- |
| **Public data** | Browser, operating system, screen size | Your exact value is looked up in StatCounter's worldwide tables (desktop or mobile). A value outside the top 6 is reported as a lower bound: "Rarer than 1 in 27". |
| **Typical values** | GPU, CPU threads, time zone, languages, memory, touch points, colour depth | No public per-value data exists, so the page shows each signal's *average* entropy from Berke et al. (2025), labelled as an average, never as your own rarity. |
| Not scored | Canvas, audio, fonts, usable screen area, pixel ratio, GPU vendor, light/dark mode | Collected, shown and included in your fingerprint ID. The opt-in server can build data for these. |

The headline is a **range**, not one number:

- **Low end:** your single rarest measured value. Always valid, because a combination is at least as rare as its rarest part.
- **High end:** every measured and typical bit added up. Signals are correlated, so this overstates uniqueness ([Bacis et al., 2024](https://arxiv.org/html/2403.15607v1)). Both ends are capped at log₂(6 billion) ≈ 32.5 bits.

The full explanation, with a worked example, is in [docs/how-it-works.md](docs/how-it-works.md).

## Run it

**Static (no comparison).** The page uses ES modules and loads `data/priors.json`, so it must be served over HTTP; opening `index.html` from disk won't work.

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. On GitHub Pages it works as is from the repo root; the comparison cards stay hidden because there is no server.

**With the opt-in comparison server** (FastAPI, which also serves the page):

```bash
python3 -m venv .venv && source .venv/bin/activate
```

```bash
pip install -r requirements.txt
```

```bash
export FPA_HMAC_KEY=$(python3 -c "import secrets; print(secrets.token_hex(32))")
```

```bash
uvicorn backend.app:app
```

Then open <http://localhost:8000>. `FPA_DB` optionally sets the SQLite path (default `backend/fpa.sqlite3`). Keep `FPA_HMAC_KEY` secret and stable: changing it means old hashes no longer match.

## Tests

```bash
npm test
```

```bash
python3 -m pytest -q
```

- `npm test` runs the JavaScript unit tests with Node's built-in runner (Node 20+, no dependencies).
- `pytest` runs the pipeline, shared scoring vectors, backend and end-to-end tests. `tests/vectors.json` is checked by both the JS and Python scorers so they cannot drift apart.
- The end-to-end tests drive Chromium, Firefox and WebKit with Playwright. Install the browsers once with `python3 -m playwright install chromium firefox webkit`; an engine that isn't installed is skipped.

## Refreshing the data

Every number comes from `data/raw/`. To refresh:

1. Open each URL listed in `data/raw/manifest.json` and copy the table into the matching CSV (label, percentage).
2. Update `retrieved` and the month in each `source`.
3. Rebuild:

```bash
python3 pipeline/build_priors.py
```

CI fails if `data/priors.json` is out of date with `data/raw/`. StatCounter data is CC BY-SA 3.0 and must be credited with a link; the page footer does that.

## Privacy and data handling

- **By default nothing leaves the browser.** No cookies, no analytics, no third-party scripts, and a strict Content Security Policy.
- **Only after explicit opt-in** does the page send the 19 listed signals to this site's server. The server stores:
  - one keyed hash (HMAC-SHA256) per signal, so equal values can be counted;
  - one keyed hash of the whole fingerprint, so a repeat can be recognised;
  - a SHA-256 of a random deletion token, and a timestamp.
- **Not stored:** raw values and IP addresses. The rate limiter keeps client addresses in memory only.
- **Retention:** rows older than 90 days are deleted.
- **Deletion:** the page keeps your deletion tokens in `localStorage`; "Delete my submissions" removes your rows.
- **Keyed hashes are pseudonymisation, not anonymisation.** Whoever holds the key can test guesses, so treat the database as personal data.
- **Consent:** in the EU, fingerprinting falls under the ePrivacy Directive's Art. 5(3) consent rules (EDPB Guidelines 2/2023), which is why the server is strictly opt-in. Before a public launch, also check India's Digital Personal Data Protection (DPDP) Act.

## Results in real browsers

Filled in from automated runs so far; the real-browser rows still need checking by hand on a Mac (open the page, note the canvas result and range, then repeat in a private window and compare IDs).

| Browser / mode | Expected canvas result | Observed | Range shown | Same ID in a private window? |
| --- | --- | --- | --- | --- |
| Chrome (default) | unmodified | | | |
| Brave (Shields on) | noised | | | |
| Firefox (Standard) | unmodified | | | |
| Firefox (Strict ETP or Private Browsing) | noised | | | |
| Safari 26 | possibly noised | | | |
| Tor Browser (optional) | blank until canvas is allowed | | | |

Automated runs (Playwright's browser builds, headless, macOS, 10 Dec 2026):

| Engine | Canvas result | Range shown | Same ID in a fresh context? |
| --- | --- | --- | --- |
| Chromium 159 | Not protected | 1 in 22 to 1 in 21.6 million | Yes |
| Firefox 159 | Not protected | 1 in 16 to 1 in 48 million | No: `toDataURL()` output differs per session (pixels identical) |
| Firefox 159, `privacy.resistFingerprinting` | Protected (randomised) | | |
| Firefox 159, `privacy.fingerprintingProtection` | Not protected | | |
| WebKit 27.2 | Not protected | 1 in 22 to 1 in 57.2 million | Yes |

## Limitations

- StatCounter lists only the top 6 values per table, so many real values are scored as lower bounds.
- Desktop browser shares are from Sep 2026; the other tables are from Nov 2026.
- Typical values come from a US-only sample (8,400 adults, 2023) and describe the signal, not the user.
- The range's high end assumes independence, so it overstates uniqueness.
- An opt-in dataset is self-selected (privacy-curious visitors), and uniqueness estimates need very large samples to stabilise.
- Font probing reports look-alike substitutes on Linux.
- The canvas check uses a simple pattern; a browser could leave simple drawings untouched while altering complex ones. Playwright's Firefox does exactly that: the test pattern comes back unchanged, but the encoded canvas differs per session.
- Python's `http.server` has a small connection backlog; very occasionally a module script fails to load and the page stays on its loading line. Reload, or use the FastAPI server.
- Keyed hashes in the database are pseudonymous, not anonymous.
- **Future work:** a Chow-Liu dependency model (Bacis et al., 2024) for a better joint estimate, and per-OS segmentation of the opt-in comparisons once there is enough data.

## Project structure

```
index.html              page markup (strict CSP, no inline scripts or styles)
css/styles.css          all styles
js/                     hash, collect, score, detect, advice, ui, compare, main (ES modules)
data/raw/               StatCounter CSVs and manifest.json (sources, months, literature values)
data/priors.json        generated by pipeline/build_priors.py
backend/                FastAPI opt-in server (app.py) and Python mirror of the scorer (scoring.py)
analysis/uniqueness.py  dataset statistics: entropy, % unique, uniqueness curve, mutual information
tests/                  JS unit tests, vectors.json, pipeline, backend and Playwright end-to-end tests
docs/how-it-works.md    plain-English explainer
.github/workflows/      CI
```

## Licence

MIT, see [LICENSE](LICENSE). The StatCounter data in `data/` is CC BY-SA 3.0.

## References

- EFF, "A Primer on Information Theory and Privacy" (2010). <https://www.eff.org/deeplinks/2010/01/primer-information-theory-and-privacy>
- Eckersley, "How Unique Is Your Web Browser?", PETS 2010.
- Laperdrix, Rudametkin, Baudry, "Beauty and the Beast: Diverting modern web browsers to build unique browser fingerprints", IEEE S&P 2016. <https://hal.archives-ouvertes.fr/hal-01285470>
- Gómez-Boix, Laperdrix, Baudry, "Hiding in the Crowd", WWW 2018. <https://hal.archives-ouvertes.fr/hal-01718234v1>
- Vastel et al., "FP-STALKER", IEEE S&P 2018.
- Vastel et al., "FP-Scanner", USENIX Security 2018. <https://www.usenix.org/conference/usenixsecurity18/presentation/vastel>
- Englehardt & Narayanan, "Online Tracking: A 1-million-site Measurement and Analysis", CCS 2016.
- Bacis et al., "Assessing Web Fingerprinting Risk", WWW 2024. <https://arxiv.org/html/2403.15607v1>
- Berke et al., "How Unique is Whose Web Browser?", PoPETs 2025. <https://arxiv.org/html/2410.06954v3>
- Ritter et al. (Mozilla), CCS 2026; Mozilla Security Blog, 10 Nov 2026.
- Brave, "Fingerprinting defenses 2.0". <https://brave.com/privacy-updates/4-fingerprinting-defenses-2.0/>
- Mozilla, Fingerprinting wiki. <https://wiki.mozilla.org/Fingerprinting>
- Safari 26 Advanced Fingerprinting Protection. <https://9to5mac.com/2025/07/29/with-ios-26-safari-will-counter-one-of-the-webs-most-invasive-tracking-methods/>
- Tor Browser canvas behaviour, Mozilla bug 967895. <https://bugzilla.mozilla.org/show_bug.cgi?id=967895>
- UK ICO on Google's fingerprinting policy change (Dec 2024). <https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/12/our-response-to-google-s-policy-change-on-fingerprinting>
- EDPB Guidelines 2/2023 on the technical scope of Art. 5(3) of the ePrivacy Directive.
- StatCounter Global Stats FAQ (licence). <https://gs.statcounter.com/faq>
