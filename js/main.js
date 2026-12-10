// main.js — runs a scan (BUILD_SPEC section 7): load the population data and
// collect signals in parallel, check protections, score, then render.
// Nothing leaves this browser.
import { collectSignals } from './collect.js';
import { canvasProtection, inconsistencies } from './detect.js';
import { scoreSignals, summarize, verdict, oneIn, UNSCORED } from './score.js';
import { advice } from './advice.js';
import { hashStr } from './hash.js';
import { initCompare } from './compare.js';
import {
  el, renderSummary, renderId, renderProtection, renderSignals, renderUnscored, renderError,
} from './ui.js';

const VERSION = '2.0.0';
const $ = id => document.getElementById(id);
let lastResult = null;

const PRIORS_ERROR = [
  "Couldn't load the population data. If you opened this file directly, serve the folder instead: ",
  el('code', {}, 'python3 -m http.server 8000'),
  ', then visit http://localhost:8000.',
];

async function loadPriors() {
  const response = await fetch('data/priors.json');
  if (!response.ok) throw new Error(`data/priors.json: HTTP ${response.status}`);
  return response.json();
}

/** Hash of every collected signal except colorScheme, which flips with dark mode. */
function fingerprintId(signals) {
  const sortedEntries = Object.entries(signals)
    .filter(([key]) => key !== 'colorScheme')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return hashStr(JSON.stringify(sortedEntries));
}

function setLoading(loading) {
  if (loading) {
    $('status').replaceChildren(el('span', { class: 'spinner', 'aria-hidden': 'true' }), el('span', {}, "Reading your browser's signals…"));
  } else {
    $('status').replaceChildren();
  }
}

function buildExport({ id, summary, v, canvas, issues, rows, signals, priors }) {
  return {
    tool: 'FingerprintLab',
    version: VERSION,
    generatedAt: new Date().toISOString(),
    fingerprintId: id,
    range: summary && summary.measuredCount > 0
      ? { lowBits: summary.low, highBits: summary.high, oneInLow: oneIn(summary.low), oneInHigh: oneIn(summary.high) }
      : null,
    verdict: summary && summary.measuredCount > 0 ? v.title : null,
    protection: { canvas, issues },
    signals: rows.map(r => ({
      key: r.key, label: r.label, value: r.value, kind: r.kind, bits: r.bits,
      lowerBound: Boolean(r.lowerBound), source: r.source ?? null,
    })),
    unscored: Object.fromEntries(UNSCORED.map(spec => [spec.key, signals[spec.key] ?? null])),
    priorsRetrieved: priors ? priors.retrieved : null,
  };
}

function exportJson() {
  if (!lastResult) return;
  const blob = new Blob([JSON.stringify(lastResult, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: `fingerprint-${lastResult.fingerprintId.slice(0, 8)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function scan() {
  setLoading(true);
  $('error').hidden = true;
  $('results').hidden = true;
  try {
    const [priorsResult, signals] = await Promise.all([
      loadPriors().then(priors => ({ priors }), error => ({ error })),
      collectSignals(),
    ]);
    const { priors } = priorsResult;
    const canvas = canvasProtection();
    const issues = inconsistencies(signals);
    const tips = advice({ browser: signals.browser, canvas, issues });
    const id = fingerprintId(signals);

    renderId($('id-card'), id);
    renderProtection($('protection-card'), canvas, issues, tips);
    renderUnscored($('unscored-card'), UNSCORED, signals);

    let rows = [], summary = null, v = null;
    if (priors) {
      rows = scoreSignals(signals, priors);
      summary = summarize(rows);
      v = verdict(summary);
      // Show the browser with its version, e.g. "Chrome 131".
      const display = rows.map(r => (r.key === 'browser' && r.value && signals.browserVersion
        ? { ...r, value: `${r.value} ${signals.browserVersion}` } : r));
      renderSummary($('summary-card'), summary, v, rows);
      renderSignals($('signals-card'), display);
      $('priors-retrieved').textContent = `, retrieved ${priors.retrieved}`;
    } else {
      // Still show what doesn't need population data, without the range.
      console.error('Population data failed to load:', priorsResult.error);
      renderError($('error'), PRIORS_ERROR, scan);
      $('error').hidden = false;
      $('priors-retrieved').textContent = '';
    }
    $('summary-card').hidden = !priors;
    $('signals-card').hidden = !priors;

    lastResult = buildExport({ id, summary, v, canvas, issues, rows, signals, priors });
    $('results').hidden = false;
    // Not awaited: the optional server check must never hold up the results.
    initCompare(signals, id).catch(err => console.error('Comparison unavailable:', err));
  } catch (err) {
    console.error('Scan failed:', err);
    renderError($('error'), 'The scan could not finish in this browser. Please try again.', scan);
    $('error').hidden = false;
  } finally {
    setLoading(false);
  }
}

$('export-btn').addEventListener('click', exportJson);
$('rescan-btn').addEventListener('click', scan);
scan();
