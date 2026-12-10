# BUILD_SPEC: Browser Fingerprint Analyzer v2

This file is the complete brief for finishing the project in one pass. It holds the goal, the research,
every decision already made, the exact behaviour and wording of every remaining file, the tests and a
definition of done. It supersedes `HANDOFF.md`.

Human-readable plan with diagrams: https://claude.ai/artifact/QQX8gknwX9CUK2B3urUMMU

---

## 0. How to work through this file (instructions for Claude Code)

1. Read the whole file before writing code.
2. **Do not rewrite the finished modules** (section 5). They are tested or smoke-tested. Change them only if a
   test you write exposes a real bug, and say so in your summary.
3. Work through section 8 in order, running the checks listed after each step.
4. Stay within **Python, HTML, CSS and vanilla JS**: no frameworks, no bundler, no build step, no npm
   dependencies (Node's built-in `node:test` only), and no third-party scripts in the page.
5. Commit at each checkpoint (end of 8.4, 8.6, 8.8 and 8.10) with a clear message. Do not push.
6. Finish by running everything in section 10 and reporting results, including anything you could not verify.
7. If something here is wrong or impossible, choose the most conservative option, note it in
   `docs/how-it-works.md` under "Known limitations", and mention it in your final summary. Never invent data,
   statistics or citations.

---

## 1. Context and goal

- **Owner:** a final-year Computer Science and Bioinformatics student, building this as a resume and portfolio
  project for software engineering roles. It must hold up to a technical interviewer.
- **Audience:** regular, non-technical users who want to understand how easily they can be tracked without cookies.
- **The tool answers three questions:**
  1. **How unique is my browser?** Per-signal rarity from real population data, combined into an honest range.
  2. **Would a site recognise me again?** A manual private-window test (always), plus an opt-in server comparison
     that recognises a repeat fingerprint without cookies.
  3. **Is my browser protecting me?** A canvas protection check, consistency (spoofing) checks and tailored advice.
- **Privacy promise:** by default, everything runs in the browser and nothing is sent anywhere. The server is
  used only after explicit opt-in, and stores keyed hashes only.

---

## 2. What was wrong with v1 (the reasons behind this rewrite)

The old `index.html` (still in the repo; it will be replaced) had these problems:

| Problem | Detail |
| --- | --- |
| **"Entropy" was not entropy** | `pseudoEntropy()` = `log2(uniqueChars+1) * log2(length+1)`, scaled and capped. It measured string length and character variety, not rarity. `1920x1080x24`, the world's most common screen, scored ~5.5/6 bits; `en-US` and `en-GB` scored the same; canvas data URLs and user agents always hit the caps. A typical Mac with Chrome scored ~35/40.8, so nearly everyone was rated "Critical". |
| Bits were summed | This assumes the signals are independent, and they are strongly correlated. |
| Made-up metrics | "Anonymity Index" = `1 - total/40.8`, where 40.8 is just the sum of hand-picked caps. The "Freq %" column was derived from the fake bits. **Remove both.** |
| User agent treated as rich | Chrome now reports minor versions as `.0.0.0` (from v101) and a frozen desktop OS (from v107) and Android version/model (from v110). |
| Wrong advice | It said maximising the window affects the fingerprint (`screen.width` is the display size, so it doesn't). The docs said Tor adds canvas noise (Tor returns a blank image until the user allows canvas; Brave, Firefox and Safari are the ones that randomise). |
| `innerHTML` with collected values | Self-XSS risk and bad practice. Use `textContent` only. |
| Missing strong signals | GPU renderer, fonts, audio, available screen area. |
| Unused dependency, fake delays | Chart.js is not needed for simple bars; the loading animation used fixed `setTimeout` delays. |

---

## 3. Research basis (use for UI wording, README and interviews)

Cite these where relevant in the README and `docs/how-it-works.md`. Do not add figures that are not listed here.

| Finding | Source |
| --- | --- |
| Identifying information is measured as surprisal, -log2(p), in bits. ~33 bits singles out one person among all humans. | EFF, "A Primer on Information Theory and Privacy" (2010) https://www.eff.org/deeplinks/2010/01/primer-information-theory-and-privacy |
| Panopticlick: 470,161 browsers; 83.6% unique (94.2% with Flash/Java); at least 18.1 bits. | Eckersley, "How Unique Is Your Web Browser?", PETS 2010 |
| AmIUnique: 89.4% unique; canvas among the most revealing attributes. | Laperdrix, Rudametkin, Baudry, IEEE S&P 2016 https://hal.archives-ouvertes.fr/hal-01285470 |
| On a general-audience French news site, only 33.6% of 2,067,942 fingerprints were unique, versus 80%+ on the earlier, tech-heavy opt-in sites, so **self-selected samples overstate uniqueness**. | Gómez-Boix, Laperdrix, Baudry, WWW 2018 https://hal.archives-ouvertes.fr/hal-01718234v1 |
| Fingerprints change every few hours to days, yet were linked for 54.48 days on average; 26% of browsers for over 100 days. | Vastel et al., "FP-STALKER", IEEE S&P 2018 |
| Countermeasures that alter values leave detectable inconsistencies, and can reveal the original values. | Vastel et al., "FP-Scanner", USENIX Security 2018 https://www.usenix.org/conference/usenixsecurity18/presentation/vastel |
| Canvas fingerprinting found on 14,371 of the top 1M sites (1.6%); audio fingerprinting first measured in the wild. | Englehardt & Narayanan, CCS 2016 |
| Signals are correlated (e.g. language, pixel ratio and screen size cluster), so the sum of marginal entropies overstates joint entropy. | Bacis et al. (Google), "Assessing Web Fingerprinting Risk", WWW 2024 https://arxiv.org/html/2403.15607v1 |
| 8,400 US adults (Dec 2023): 60.2% unique. Per-attribute entropy (bits): WebGL unmasked renderer 6.833, screen resolution 5.51, user agent 4.613, hardware concurrency 2.34, timezone 2.064, languages 1.73, device memory 1.611, touch points 1.463, colour depth 0.616. | Berke et al., PoPETs 2025 https://arxiv.org/html/2410.06954v3 |
| ~25M Firefox users: 75.7% unique to a Fingerprint Pro-style script before protections, ~46% after Firefox's data-driven protections. Uniqueness differs by ≥23 points across OSes; estimates need millions of users to stabilise. Firefox now hides taskbar/dock size by default. | Ritter et al. (Mozilla), CCS 2026; Mozilla Security Blog, 10 Nov 2026 |
| Brave "farbling": small, deterministic per-site, per-session randomisation of canvas, WebGL, audio and more. | https://brave.com/privacy-updates/4-fingerprinting-defenses-2.0/ |
| Firefox Fingerprinting Protection (canvas randomisation) is on in Private Browsing and ETP Strict. | https://wiki.mozilla.org/Fingerprinting |
| Safari 26 (iOS/macOS 26) enables Advanced Fingerprinting Protection for all browsing by default. | https://9to5mac.com/2025/07/29/with-ios-26-safari-will-counter-one-of-the-webs-most-invasive-tracking-methods/ |
| Tor Browser returns white image data until the user allows canvas extraction for a site. | Mozilla bug 967895 https://bugzilla.mozilla.org/show_bug.cgi?id=967895 |
| Google allowed fingerprinting in its ad products from 16 Feb 2025; the UK ICO called it irresponsible. | https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/12/our-response-to-google-s-policy-change-on-fingerprinting |
| EU: fingerprinting falls under ePrivacy Art. 5(3) consent rules. | EDPB Guidelines 2/2023 |
| StatCounter Global Stats is CC BY-SA 3.0 and must be credited with a link. | https://gs.statcounter.com/faq |

---

## 4. Methodology (implemented in `js/score.js`; explain it in the docs)

- **Surprisal:** a value shared by a fraction p of browsers carries `-log2(p)` bits; "1 in N" = `1/p`.
- **Tier 1: public priors** (`data/priors.json`, built from StatCounter tables, chosen by `device` = mobile/desktop):
  - Browser family, OS and screen size are scored against real shares → kind `measured`.
  - Each table lists only the top 6 values. An unlisted value cannot be more common than the smallest listed share
    or the unlisted remainder, so it gets a **lower bound**: `p ≤ min(min_p, residual)`, shown as "rarer than 1 in N"
    (`lowerBound: true`). The residual is floored at 0.1%, because published percentages are rounded.
- **Literature averages:** GPU renderer, CPU threads, time zone, languages, memory, touch points and colour depth have
  no public per-value tables. Show the study's **average** entropy (Berke et al.) as kind `typical`, labelled clearly as
  "typical for this signal (US study, 2023)", **never** as the user's own rarity.
- **Unscored:** canvas, audio, fonts, usable screen area, pixel ratio, GPU vendor and light/dark mode are collected and
  shown, but not scored, because there is no data yet (the opt-in server can collect it).
- **Combining as a range:**
  - `low` = the rarest single `measured` value. This always holds, because p(a and b) ≤ p(a).
  - `high` = the sum of `measured` + `typical` bits. This is optimistic, because it assumes independence.
  - Both are capped at log2(6e9) ≈ 32.5 bits.
  - Headline: "Between 1 in {oneIn(low)} and 1 in {oneIn(high)} browsers share your setup."
- **Verdict** (from `high`): ≥ 32 bits → "could be one of a kind"; ≥ 20 → "likely stands out"; else "blends in fairly well".
- **Tier 2: opt-in server:** exact counts ("k of N submissions share your exact fingerprint"). Per-signal shares are
  shown only once there are ≥ 1,000 submissions. Always disclose self-selection bias.

---

## 5. Current state of the repo

### Finished: do not rewrite

| Path | Status | Contents / API |
| --- | --- | --- |
| `data/raw/*.csv`, `data/raw/manifest.json` | done | StatCounter top-6 tables (Nov 2026; desktop browsers Sep 2026) with URLs and notes; Berke et al. literature values. |
| `pipeline/build_priors.py` | done, ran | `read_share_csv(path)`, `build_prior(shares, meta)`, `build(manifest, raw_dir)`, `main()`. Writes `data/priors.json`. `RESIDUAL_FLOOR = 0.001`. |
| `data/priors.json` | generated | `{ retrieved, share_tables: { screenDesktop, screenMobile, osDesktop, osMobile, browserDesktop, browserMobile: { source, url, values, min_p, residual } }, literature: { key: bits }, literature_source: { source, url, caveat } }` |
| `js/hash.js` | done | `hashStr(str) → 32-hex string` (cyrb128) |
| `js/collect.js` | done, smoke-tested | `parseUA(ua, maxTouchPoints) → { family, version, os, mobile }`; `normaliseScreen(w, h, mobile)`; `async collectSignals()` → object with keys: `browser, browserVersion, os, device, screen, webglRenderer, hardwareConcurrency, timezone, languages, deviceMemory, maxTouchPoints, colorDepth, canvasHash, audio, fonts, webglVendor, availScreen, pixelRatio, colorScheme, userAgent, platform, uaChPlatform`. Missing values are `null`. |
| `js/score.js` | done, smoke-tested | `INTERNET_USERS`, `MAX_BITS`, `surprisal(p)`, `scoreAgainstTable(table, value)`, `SIGNALS` (10 specs: `key, label, reveals, table?` or `literature: true`), `UNSCORED` (7 specs: `key, label, reveals`), `scoreSignals(signals, priors) → rows [{ key, label, value, reveals, kind: 'measured' \| 'typical' \| 'unavailable' \| 'unscored', bits, p?, lowerBound?, source?, url? }]`, `summarize(rows) → { low, high, measuredCount, typicalCount }`, `oneIn(bits)`, `verdict(summary) → { level: 'high' \| 'medium' \| 'low', title, text }` |
| `js/detect.js` | done, browser-tested | `paintTestPattern(ctx)`, `classifyPixels(data) → 'unmodified' \| 'noised' \| 'blank'`, `canvasProtection() → also 'blocked' \| 'unsupported'`, `inconsistencies(signals) → string[]` |
| `js/advice.js` | done, smoke-tested | `advice({ browser, canvas, issues }) → [{ title, text }]` |
| `backend/app.py` | done, 10 tests pass | FastAPI. `GET /api/health`, `POST /api/submit`, `DELETE /api/submission/{token}`, `GET /api/headers`. Serves `/` (index.html), `/js`, `/css`, `/data` only. Needs env `FPA_HMAC_KEY` (64 hex chars); `FPA_DB` is optional. `ALLOWED_SIGNALS` must match `SUBMIT_KEYS` in `js/compare.js`. Rate limit 10/min per client (memory only). |
| `backend/scoring.py` | done | Python mirror of the old scoring API (`surprisal`, `score_value`). Update it to mirror `scoreAgainstTable` (8.8). |
| `analysis/uniqueness.py` | done, tested | `entropy`, `normalised_entropy`, `percent_unique`, `uniqueness_curve`, `mutual_information`, `report`, `load_rows(db)`; CLI `python3 -m analysis.uniqueness [db]` |
| `tests/test_backend.py` | done | 10 tests: health, consent, allowlist, revisit + delete, per-signal threshold, no raw values on disk, rate limit, private files not served, analysis maths, analysis reads DB |
| `requirements.txt`, `package.json` | done | `package.json`: `"type": "module"`, `npm test` → `node --test` |

### To build (section 8)

`index.html` (replace), `css/styles.css`, `js/ui.js`, `js/main.js`, `js/compare.js`, the JS tests, `tests/test_build_priors.py`,
`tests/test_e2e.py`, `tests/vectors.json`, the `backend/scoring.py` update, `.gitignore`, the README, `docs/how-it-works.md`,
`.github/workflows/ci.yml`, and the manual browser verification.

### Target tree

```
browser-fingerprint-analyzer/
├── index.html
├── css/styles.css
├── js/  hash.js collect.js score.js detect.js advice.js ui.js compare.js main.js
├── data/priors.json, data/raw/ (CSVs + manifest.json)
├── pipeline/build_priors.py
├── backend/  __init__.py app.py scoring.py
├── analysis/ __init__.py uniqueness.py
├── tests/    *.test.mjs  vectors.json  test_backend.py  test_build_priors.py  test_e2e.py  conftest.py
├── docs/how-it-works.md
├── .github/workflows/ci.yml
├── BUILD_SPEC.md  README.md  requirements.txt  package.json  .gitignore
```

---

## 6. Conventions and constraints

- **Security**
  - Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write` with any value. Build DOM nodes with the
    `el()` helper and `textContent`.
  - Add a CSP meta tag as the first child of `<head>`, exactly:
    `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">`
  - No inline `<script>`, `<style>` or `style=""` attributes (CSP blocks them). Setting `element.style.width` from JS is fine.
- **Modules:** `<script type="module" src="js/main.js">`. The page must be served over HTTP; it will not run from `file://`.
  Show a clear error if `fetch('data/priors.json')` fails.
- **Storage:** `localStorage` only for opt-in deletion tokens, wrapped in try/catch (it can throw or be empty). Nothing else persists.
- **Accessibility:** semantic HTML (`header`, `main`, `section` with headings, `table` with `th scope`), visible focus styles,
  `aria-live="polite"` on the status region, colour never the only cue (show text labels), contrast ≥ 4.5:1, works at 360 px wide,
  and respects `prefers-reduced-motion`.
- **Wording:** plain English for non-technical users; short sentences; numbers formatted with `toLocaleString()`.
  Use British spelling consistently ("colour", "randomise"), matching the existing modules.
- **No invented facts:** every claim in the UI or docs must be backed by section 3, or by something measured on the page.

---

## 7. Page behaviour (end to end)

1. On load: show the hero and a status line, "Reading your browser's signals…", with a spinner. No artificial delays.
2. `main.js`: `fetch('data/priors.json')` and `collectSignals()` in parallel, then `canvasProtection()`, `inconsistencies(signals)`,
   `scoreSignals`, `summarize`, `verdict` and `advice`, then render all cards.
3. If the priors fetch fails: show an error card: "Couldn't load the population data. If you opened this file directly,
   serve the folder instead: `python3 -m http.server 8000`, then visit http://localhost:8000." Still render the protection card
   and the unscored signals, without the range.
4. Opt-in section: call `GET /api/health` with a 2-second timeout. If it fails (e.g. on GitHub Pages), hide the whole section.
5. "Scan again" re-runs steps 2 and 3 without reloading. "Download results" exports JSON (8.3).

---

## 8. Remaining work, in order

### 8.1 `index.html` (replace the old file completely)

Structure (IDs are used by `main.js` and the e2e tests; keep them exactly):

```
<head> CSP meta, charset, viewport, <title>How trackable is your browser? · FingerprintLab</title>,
       meta description, <link rel="stylesheet" href="css/styles.css">, <script type="module" src="js/main.js">
<header>  brand "⬡ FingerprintLab" + link "GitHub" → https://github.com/TheSanSki/browser-fingerprint-analyzer (rel="noopener")
<section class="hero">
   label "Browser privacy check"
   h1 "How unique is your browser?"
   p  "Websites can recognise your browser without cookies by reading dozens of small details about it.
       This page reads the same details, works out how rare your combination is, and checks whether your browser is protecting you.
       Everything runs on your device. Nothing is sent anywhere unless you choose to compare."
<main>
   <p id="status" aria-live="polite">  (spinner + text while loading; empty afterwards)
   <section id="error" hidden>
   <div id="results" hidden>
      <section id="summary-card">     h2 "Your result"
      <section id="id-card">          h2 "Your fingerprint ID"
      <section id="protection-card">  h2 "Is your browser protecting you?"
      <section id="signals-card">     h2 "What your browser reveals"
      <section id="unscored-card">    h2 "Also collected"
      <section id="compare-card" hidden> h2 "Compare with other visitors (optional)"
      <section id="headers-card" hidden> h2 "What every site sees before any code runs"
      <div class="actions"> <button id="export-btn">Download results (JSON)</button> <button id="rescan-btn">Scan again</button>
<footer> (8.1.1)
```

#### 8.1.1 Footer text (exact)

"Runs entirely in your browser. Nothing is sent anywhere unless you opt in to compare.
Population data: [StatCounter Global Stats](https://gs.statcounter.com/) (CC BY-SA 3.0), retrieved {priors.retrieved}.
Typical-signal figures: [Berke et al., PoPETs 2025](https://arxiv.org/html/2410.06954v3).
[How this works](docs/how-it-works.md)"

`{priors.retrieved}` is filled in by JS; if the priors failed to load, omit that clause. The `docs/how-it-works.md` link will show
raw markdown on a static host. That is acceptable, or link to the GitHub copy instead.

### 8.2 `css/styles.css`

- Reuse the old design tokens: `--bg #020617`, `--bg-card rgba(15,23,42,.6)`, `--border rgba(30,41,59,.9)`, `--txt #f8fafc`,
  `--txt2 #94a3b8`, `--txt3 #64748b`, `--accent #6366f1`, `--sky #38bdf8`, `--green #10b981`, `--amber #f59e0b`,
  `--orange #f97316`, `--red #ef4444`. Use a system font stack.
  - **Contrast fix:** `--txt3 #64748b` on `--bg` is below 4.5:1, so use it only for decoration; small text uses `--txt2`.
- Components: `.card`; `.range` (two big numbers with "to" between); `.verdict--high/--medium/--low` (red/amber/green **plus** the
  text label); `.status-pill--good/--warn/--bad`; `table.signals` (horizontal scroll wrapper on narrow screens); `.bar` + `.bar__fill`
  (bits / 10 × 100%, clamped to 100%; colour by kind: measured = accent, typical = txt2 with a dashed outline);
  `.badge` ("measured", "typical", "lower bound"); `.spinner` (disabled under `prefers-reduced-motion`); `.btn`, `.btn--ghost`; `.hash` (monospace, wraps).
- Max width 1100 px; single column below 700 px; visible `:focus-visible` outline in `--sky`.

### 8.3 `js/ui.js`

Export a DOM helper and one render function per card. All text goes in through `textContent`.

```js
export function el(tag, attrs = {}, ...children) // attrs: class, id, href, target, rel, type, hidden, aria-*, data-*, onclick (function)
// children: strings → text nodes, null/false skipped, arrays flattened
export function renderSummary(container, summary, verdict, rows)
export function renderId(container, fingerprintId)
export function renderProtection(container, canvasStatus, issues, tips)
export function renderSignals(container, rows)
export function renderUnscored(container, unscoredSpecs, signals)
export function renderError(container, message)
export function formatOneIn(bits) // "1 in 27", "1 in 8.8 million", "1 in 1.2 billion"; uses oneIn()
```

**Summary card**
- Big line: "Between **1 in {formatOneIn(low)}** and **1 in {formatOneIn(high)}** browsers share your setup".
  - If `low === high`, show "About 1 in X".
  - If `measuredCount === 0`, show "Not enough data to estimate" and skip the verdict.
- The verdict title, with its level class and text, from `verdict()`.
- `<details>` with the summary "Why a range?" and this body:
  "The low number is your single rarest measured detail: your full combination is at least that rare. The high number adds every
  detail together as if they were unrelated, but many go together (a Mac usually has a Mac screen), so the truth is usually in between.
  These numbers compare you against worldwide statistics; they are estimates, not a guarantee."

**ID card**
- The `fingerprintId` in `.hash`, with a "Copy" button.
  - On success the button reads "Copied" for 2 s; if `navigator.clipboard` is missing or fails, select the text and show "Press Ctrl+C / ⌘C to copy".
- Paragraph: "This ID is a hash of everything on this page. It changes if any signal changes."
- Heading "Try the private-window test" and an ordered list:
  1. "Copy your ID."
  2. "Open a private or incognito window and visit this page again."
  3. "Compare the IDs. If they match, private browsing did not hide you from fingerprinting. If they differ, your browser changed at least one signal (look for the canvas result below)."
- **`fingerprintId`** = `hashStr(JSON.stringify(sortedEntries))` over all collected signals **except** `colorScheme`
  (it flips with dark mode). Compute it in `main.js`.

**Protection card**
- Canvas status pill. Map `canvasProtection()` results:

| Result | Pill | Text |
| --- | --- | --- |
| `unmodified` | warn: "Not protected" | "Your browser returned the canvas test pattern exactly. Sites can use canvas drawing to recognise you." |
| `noised` | good: "Protected (randomised)" | "Your browser slightly changed the test pattern. The canvas signal will differ between sites or sessions." |
| `blank` | good: "Blocked" | "Your browser returned a blank image instead of the drawing." |
| `blocked` | good: "Blocked" | "Your browser refused to let this page read the drawing." |
| `unsupported` | neutral: "Not available" | "Canvas isn't available in this browser." |

- If `issues.length`: a warn box titled "Possible spoofing detected" listing each issue, with: "Tools that fake values often leave
  mismatches like these, which can make you easier, not harder, to recognise."
- Then the `advice()` tips as a list (title in bold, text below).

**Signals table** ("What your browser reveals")
- Intro paragraph: "Each detail narrows down which browser you are. The more bits, the smaller the crowd you hide in: every extra bit halves it."
- Columns: Signal | Your value | How common | Bits | Source.
  - **Signal:** label, with `reveals` underneath in small text.
  - **Your value:** for `browser`, show `"{browser} {browserVersion}"`; truncate at 80 characters with the full value in a `title` attribute;
    show "Not reported" in muted text for null.
  - **How common:**
    - `measured` and not a lower bound: "1 in {N} ({pct}%)", with pct to 1 decimal (2 if under 1%).
    - lower bound: "Rarer than 1 in {N}", plus a `.badge` "not in top 6".
    - `typical`: "Typically {bits} bits", plus a `.badge` "average, US study". **No "1 in N".**
    - `unavailable`: "—".
  - **Bits:** number to 1 decimal + `.bar`.
  - **Source:** link text "StatCounter" or "Berke et al." → `url`, with `target="_blank" rel="noopener"`.
- Sort order: measured (bits desc), then typical (bits desc), then unavailable.

**Unscored table** ("Also collected")
- Intro: "These are collected and used in your fingerprint ID, but there's no public data on how common each value is. Opting in below
  helps build that data."
- Columns: Signal | Your value | What it reveals. Long values (canvas hash, fonts, audio) are truncated at 60 characters with a `title`.

### 8.4 `js/main.js`

- Orchestrates section 7, wires the buttons, and holds `lastResult` for export.
- **Export** builds the JSON below, downloads it as `fingerprint-{id.slice(0,8)}.json` with `type: application/json`, and revokes the
  object URL **after** `click()` (use `setTimeout(..., 0)`):

```json
{
  "tool": "FingerprintLab",
  "version": "2.0.0",
  "generatedAt": "ISO-8601",
  "fingerprintId": "...",
  "range": { "lowBits": 0, "highBits": 0, "oneInLow": 0, "oneInHigh": 0 },
  "verdict": "title",
  "protection": { "canvas": "unmodified", "issues": [] },
  "signals": [ { "key": "", "label": "", "value": "", "kind": "", "bits": 0, "lowerBound": false, "source": "" } ],
  "unscored": { "canvasHash": "", "audio": "", "fonts": "", "availScreen": "", "pixelRatio": "", "webglVendor": "", "colorScheme": "" },
  "priorsRetrieved": "2026-12-10"
}
```

- Wrap the whole scan in try/catch; on error show `renderError` with a short message and log details to `console.error`.
- Also call `initCompare(signals, fingerprintId)` from `compare.js` (8.5).
- **Checkpoint:** `python3 -m http.server 8000`, open the page in a browser and check that every card renders with no console errors
  or CSP violations. Commit: "Rebuild UI on module architecture with real population data".

### 8.5 `js/compare.js` (opt-in comparison and the recognition demo)

```js
export const SUBMIT_KEYS = ['browser','browserVersion','os','device','screen','webglRenderer','webglVendor',
  'hardwareConcurrency','timezone','languages','deviceMemory','maxTouchPoints','colorDepth','canvasHash','audio',
  'fonts','availScreen','pixelRatio','colorScheme'];   // must equal ALLOWED_SIGNALS in backend/app.py
export async function serverAvailable()             // GET /api/health, 2 s AbortController timeout → boolean
export function buildPayload(signals)               // { consent: true, signals: {k: String(v)} } for SUBMIT_KEYS with non-null values
export function describeResult(r)                   // pure → { headline, lines[] } (see wording below); unit-test it
export async function initCompare(signals, fingerprintId) // unhides #compare-card and #headers-card if serverAvailable()
```

**Card content (`#compare-card`)**

- Explanation: "Compare your browser with everyone who has opted in. If you've opted in before, even in a private window or after
  clearing cookies, the server can tell you whether it recognises this exact fingerprint. That's how trackers follow you."
- Checkbox (unchecked by default), labelled: "I agree to send one-way hashes of the signals on this page to this site's server. Raw values
  and my IP address are not stored. Hashes are kept for 90 days, and I can delete mine at any time."
- Button "Compare" (disabled until the box is checked) → `POST /api/submit` with `buildPayload(signals)`.

**`describeResult(r)` wording**

- `seen_before === 0` → headline "This is the first time this exact fingerprint has been submitted here."
- `seen_before > 0` → headline "Recognised: this exact fingerprint was submitted {seen_before} time(s) before, first on {date}." where
  date = `new Date(r.first_seen * 1000).toLocaleDateString()`. Add the line: "No cookies were involved. Note: anyone whose browser looks
  exactly like yours would get the same result. Together you form one crowd that a tracker can't tell apart."
- Always add: "{anonymity_set} of {total} submissions share your exact fingerprint."
- If `!r.enough_data`: "Per-signal comparisons appear once {min_sample} people have taken part ({total} so far)."
- Else, list the 5 rarest signals by `share` as "{label}: {(share*100).toFixed(1)}% of visitors".
  Take labels from `SIGNALS`/`UNSCORED` in `score.js`, falling back to: browserVersion "Browser version", device "Device type",
  and otherwise the key itself.
- Always: "Visitors to a privacy tool aren't typical web users, so these numbers overstate how unique people are in general."
- Errors: 429 → "Too many attempts. Please wait a minute."; otherwise "The comparison server didn't respond."

**After a successful submit**

- Push `{ token, at }` onto `localStorage['fpa.deleteTokens']` (JSON array, try/catch).
- Show a "Delete my submissions" button whenever stored tokens exist; it calls `DELETE /api/submission/{token}` for each token,
  removes the ones that succeed (or 404), and reports "Deleted {n} submission(s)."

**`#headers-card`**

- Fetch `GET /api/headers` and render a 2-column table (Header | Value) with the intro: "Your browser sends these with every request,
  before any JavaScript runs. Blocking scripts doesn't hide them."

### 8.6 Python additions

1. Update `backend/scoring.py` to mirror `scoreAgainstTable` exactly (same lower-bound rule), named `score_against_table(table, value)`.
2. `tests/vectors.json`: about 6 cases `{ name, table: {values, min_p, residual}, value, expected_bits }`, covering listed values,
   unlisted values bounded by `min_p`, unlisted values bounded by `residual`, and a missing value (expected 0, kind unavailable).
   Both the JS and Python tests must load it.
3. `tests/test_build_priors.py`:
   - "Other"/"Unknown" rows dropped
   - "%" suffix accepted
   - duplicate labels raise
   - sum > 100% raises
   - residual floor applied
   - `build()` on the real `data/raw/manifest.json` produces all 6 tables, with every `min_p ≤ max(values)` and every `values` sum ≤ 1
   - `data/priors.json` in the repo is up to date (equals a fresh `build()` result)
4. `tests/test_scoring_vectors.py`: the Python side of the shared vectors.
5. `.gitignore`: keep the current entries and add `__pycache__/`, `.pytest_cache/`, `backend/*.sqlite3`, `.venv/`, `node_modules/`,
   `test-results/`. Remove the stale `nextjs-archive/*` lines.
- **Checkpoint:** `python3 -m pytest -q` (ignoring e2e for now) passes. Commit: "Add Python tests and shared scoring vectors".

### 8.7 JS unit tests (`tests/*.test.mjs`, run with `npm test`)

Cover at least:

- `parseUA`: macOS Chrome, Windows Edge (`Edg/`), Android Samsung Internet, iPhone Safari, iPad-as-Mac (Mac UA + `maxTouchPoints` 5 → iOS),
  Linux Firefox, Chrome on iOS (`CriOS` → Chrome, iOS), Opera (`OPR/`), and an unknown string → `Other`/`Unknown`.
- `normaliseScreen`: mobile landscape → portrait; desktop unchanged; zero/null → null.
- `scoreAgainstTable` plus the shared vectors; `surprisal` throws for 0 and > 1.
- `scoreSignals`: uses the mobile tables when `device` is mobile; `typical` rows use the literature bits; null values → `unavailable`.
- `summarize`: low ≤ high; low = max measured; cap at `MAX_BITS`; no measured rows → low 0.
- `oneIn` and `formatOneIn` (thousands, millions, billions); `verdict` thresholds at 19.9/20/31.9/32.
- `classifyPixels`: untouched → unmodified; one channel ±1 → noised; all white → blank; all zero → blank.
- `inconsistencies`: Windows UA + MacIntel → 1 issue; Windows UA + Win32 → 0; Mac UA + iPad platform → 0.
- `advice`: each canvas status produces its tip; the Firefox, Safari and Brave tips; the issues tip appears only with issues;
  the last tip is always the cookies one.
- `buildPayload` drops nulls and non-allowed keys; `describeResult` covers every branch above.
- `ui.js` cannot run in Node without a DOM. Cover it in the e2e tests (8.8), not with a fake DOM library.

### 8.8 End-to-end tests (`tests/test_e2e.py`, Playwright for Python)

- `conftest.py` fixture: start `python3 -m http.server` on a free port from the repo root in a subprocess, yield its base URL, then terminate it.
  Second fixture: start `uvicorn backend.app:app` on a free port, with `FPA_HMAC_KEY` and a temp `FPA_DB`, for the compare tests.
- Parametrise the browser over `chromium`, `firefox` and `webkit`. Skip an engine cleanly if it isn't installed.
- **Tests**
  1. Page loads: `#results` becomes visible within 10 s; `#summary-card` contains "1 in"; `#signals-card` has ≥ 8 rows;
     no console errors; no CSP violations (listen for `console` messages containing "Content Security Policy").
  2. `add_init_script` that adds noise:
     ```js
     const o = CanvasRenderingContext2D.prototype.getImageData;
     CanvasRenderingContext2D.prototype.getImageData = function (...a) { const d = o.apply(this, a); d.data[5] ^= 1; return d; };
     ```
     → `#protection-card` contains "Protected (randomised)".
  3. Blank:
     ```js
     CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) { const d = new ImageData(w, h); d.data.fill(255); return d; };
     ```
     → contains "Blocked".
  4. Spoof (Chromium only):
     ```js
     Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' });
     ```
     on a non-Windows runner → contains "Possible spoofing detected".
  5. Same page loaded twice in two fresh contexts → the same fingerprint ID (stability in an unmodified browser).
  6. Export: click `#export-btn`, capture the download, parse the JSON and check that the schema keys exist.
  7. Static server (no backend): `#compare-card` stays hidden.
  8. With uvicorn: `#compare-card` is visible. Tick consent, click Compare → "first time". Open a **new context** (no shared storage),
     compare again → "Recognised". Delete in the first context → "Deleted 1 submission(s)."
  9. Firefox with `firefox_user_prefs={"privacy.resistFingerprinting": True}`: record the canvas result. **Don't assert a specific value**;
     print it so the developer sees it. Same with `privacy.fingerprintingProtection: True`.
- Font-probe caveat: on Linux CI, fontconfig substitutes look-alike fonts, so never assert on the font list.
- **Checkpoint:** run the e2e suite locally on all installed engines. Commit: "Add end-to-end tests across Chromium, Firefox and WebKit".

### 8.9 Docs

**README.md** (rewrite), sections:

1. Title + one-line pitch + CI badge.
2. What it does: the three questions.
3. How it works: surprisal, the two tiers, the range, link to `docs/how-it-works.md`.
4. Run it:
   - static: `python3 -m http.server 8000`
   - with comparison: `pip install -r requirements.txt`, set `FPA_HMAC_KEY`, `uvicorn backend.app:app`
5. Tests: `npm test`, `python3 -m pytest`, plus Playwright install.
6. Refreshing the data (manifest workflow).
7. Privacy and data handling (what is and isn't stored, 90 days, deletion, HMAC = pseudonymisation, EU/UK consent note, and a line
   suggesting the owner check India's DPDP Act before public launch).
8. Results in real browsers: the table from section 9.
9. Limitations (section 11).
10. References (section 3).

Remove the old "Hosting on Streamlit" section (the page needs HTTP-served modules and an optional FastAPI backend), the "everything in
one file" rationale, and the old "Anonymity index" concept row.

**docs/how-it-works.md** (rewrite):

- A plain-English explainer of fingerprinting, surprisal with a worked example (`1920x1080` on desktop: 32.21% → 1.63 bits, about 1 in 3),
  why it's a range, the protection approaches (blocking, uniformity, randomisation), the FP-Scanner lesson, and why cookies and
  private windows don't help.
- Fix the two v1 errors (Tor; maximising the window).
- End with "Known limitations".

### 8.10 CI (`.github/workflows/ci.yml`)

- **Trigger:** push and pull_request.
- **Job `unit`** (ubuntu-latest):
  - setup-node 22 → `npm test`
  - setup-python 3.12 → `pip install -r requirements.txt` → `python3 -m pytest -q --ignore=tests/test_e2e.py`
  - check the priors are up to date: `python3 pipeline/build_priors.py && git diff --exit-code data/priors.json`
- **Job `e2e`** (needs `unit`):
  - `pip install -r requirements.txt`
  - `python3 -m playwright install --with-deps chromium firefox webkit`
  - `python3 -m pytest -q tests/test_e2e.py`
- **Checkpoint:** commit "Add CI".

### 8.11 Housekeeping (tell the owner; don't do these without asking)

- The repo is on an iCloud-synced Desktop, which can corrupt `.git`. Recommend moving it (e.g. to `~/code/`).
- There's a stray ref `.git/refs/heads/main 2` (an iCloud duplicate). Recommend `git show-ref` to check it, then delete it.
- `HANDOFF.md` is superseded by this file; suggest deleting it.

---

## 9. Manual verification in real browsers (fill in on the Mac)

Open the page in each browser and record the canvas result and the range. Put the completed table in the README. The expected values come
from vendor docs and are **unconfirmed** until tested:

| Browser / mode | Expected canvas result | Observed | Range shown | Same ID in a private window? |
| --- | --- | --- | --- | --- |
| Chrome (default) | unmodified (confirmed in headless Chrome) | | | |
| Brave (Shields on) | noised | | | |
| Firefox (Standard) | unmodified | | | |
| Firefox (Strict ETP or Private Browsing) | noised | | | |
| Safari 26 | possibly noised | | | |
| Tor Browser (optional) | blank until canvas is allowed | | | |

---

## 10. Definition of done

- [ ] `npm test`: all JS tests pass (expect 40+ assertions across the modules).
- [ ] `python3 -m pytest -q`: all Python tests pass, including the 10 existing backend tests.
- [ ] e2e passes on every installed engine; anything skipped is listed.
- [ ] `python3 pipeline/build_priors.py` leaves `data/priors.json` unchanged.
- [ ] No `innerHTML` or similar sinks: `grep -rnE "innerHTML|outerHTML|insertAdjacentHTML|document\.write" js/ index.html` returns nothing.
- [ ] No inline scripts, styles or `style=` attributes in `index.html`; no CSP violations in any engine's console.
- [ ] No reference left to `pseudoEntropy`, "Anonymity Index", "Freq", Chart.js or Streamlit.
- [ ] The page works at a 360 px width and with keyboard only; `prefers-reduced-motion` stops the spinner.
- [ ] README and `docs/how-it-works.md` are rewritten; footer credits StatCounter with a link.
- [ ] Section 9 table filled in for at least Chrome, plus whatever browsers are available on the machine.
- [ ] Final summary lists: files changed, test counts, anything unverified, and the housekeeping recommendations.

---

## 11. Known limitations (copy into the docs)

- StatCounter lists only the top 6 values per table, so many real values are scored as lower bounds.
- Desktop browser shares are from Sep 2026; the other tables are from Nov 2026.
- Literature averages come from a US-only sample (8,400 adults, 2023) and describe the signal, not the user.
- The range's high end assumes independence, so it overstates uniqueness.
- An opt-in dataset is self-selected (privacy-curious visitors), and uniqueness estimates need very large samples to stabilise.
- Font probing reports look-alike substitutes on Linux.
- The canvas check uses a simple pattern; a browser could leave simple drawings untouched while randomising complex ones.
- Keyed hashes in the database are pseudonymous, not anonymous.

## 12. Out of scope for this pass

- Public deployment and outreach (the owner will do it).
- A Chow-Liu dependency model (Bacis et al.) for a better joint estimate. Mention it as future work.
- Per-OS segmentation of the opt-in comparisons (needs more data first). Mention it as future work.
- Any npm dependency, framework or bundler.
