// main.js — runs a scan: load priors and collect signals, check protections,
// score, then render. Everything happens in this browser; nothing is uploaded.
import { collectSignals } from './collect.js';
import { canvasProtection, inconsistencies } from './detect.js';
import { scoreSignals, summarize, verdict, UNSCORED } from './score.js';
import { advice } from './advice.js';
import { hashStr } from './hash.js';
import { renderHeadline, renderIdCard, renderProtection, renderSignals, renderUnscored } from './ui.js';

const $ = id => document.getElementById(id);
let lastResult = null;
let priorsPromise = null;

function loadPriors() {
  priorsPromise ??= fetch('data/priors.json')
    .then(r => { if (!r.ok) throw new Error(`data/priors.json: HTTP ${r.status}`); return r.json(); })
    .catch(err => { priorsPromise = null; throw err; });  // allow a retry
  return priorsPromise;
}

function show(state) {
  $('loading').hidden = state !== 'loading';
  $('error').hidden = state !== 'error';
  $('results').hidden = state !== 'results';
}

/** Hash every collected value, with keys in a fixed order. */
const fingerprintId = signals => hashStr(JSON.stringify(signals, Object.keys(signals).sort()));

async function copyId(hash, status, code) {
  try {
    await navigator.clipboard.writeText(hash);
    status.textContent = 'Copied.';
  } catch {
    // Clipboard API missing or denied (e.g. inside some iframes): select the text instead.
    const range = document.createRange();
    range.selectNodeContents(code);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    status.textContent = 'Could not copy automatically. The ID is selected: press Ctrl+C or Cmd+C.';
  }
}

function exportJson() {
  if (!lastResult) return;
  const blob = new Blob([JSON.stringify(lastResult, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: `fingerprint_${lastResult.id.slice(0, 8)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function scan() {
  show('loading');
  try {
    const [priors, signals] = await Promise.all([loadPriors(), collectSignals()]);
    const canvas = canvasProtection();
    const issues = inconsistencies(signals);
    const rows = scoreSignals(signals, priors);
    const summary = summarize(rows);
    const v = verdict(summary);
    const tips = advice({ browser: signals.browser, canvas, issues });
    const id = fingerprintId(signals);

    lastResult = {
      generatedAt: new Date().toISOString(),
      id, summary, verdict: v, canvasProtection: canvas, inconsistencies: issues,
      scored: rows, signals,
      sources: { priorsRetrieved: priors.retrieved, literature: priors.literature_source },
    };

    renderHeadline($('headline'), summary, v);
    renderIdCard($('idCard'), id, copyId);
    renderProtection($('protection'), canvas, issues, tips);
    renderSignals($('signalRows'), rows, signals.device);
    renderUnscored($('unscoredRows'), UNSCORED, signals);
    show('results');
  } catch (err) {
    console.error('Scan failed:', err);
    $('errorText').textContent = location.protocol === 'file:'
      ? 'This page was opened straight from disk, so the browser blocked it from loading its data. '
        + 'Serve the folder instead: run "python3 -m http.server 8000" in it and open http://localhost:8000.'
      : `Something went wrong while scanning: ${err.message || err}`;
    show('error');
  }
}

$('exportBtn').addEventListener('click', exportJson);
$('rerunBtn').addEventListener('click', scan);
$('retryBtn').addEventListener('click', scan);
scan();
