// compare.js — the opt-in comparison with other visitors (BUILD_SPEC 8.5).
// Nothing is sent unless the visitor ticks the consent box and presses Compare.
// The server (backend/app.py) stores keyed hashes only; it is optional, and on
// a static host such as GitHub Pages these cards simply stay hidden.
import { el } from './ui.js';
import { SIGNALS, UNSCORED } from './score.js';

/** Must equal ALLOWED_SIGNALS in backend/app.py. */
export const SUBMIT_KEYS = ['browser', 'browserVersion', 'os', 'device', 'screen', 'webglRenderer', 'webglVendor',
  'hardwareConcurrency', 'timezone', 'languages', 'deviceMemory', 'maxTouchPoints', 'colorDepth', 'canvasHash', 'audio',
  'fonts', 'availScreen', 'pixelRatio', 'colorScheme'];

const TOKENS_KEY = 'fpa.deleteTokens';
const EXTRA_LABELS = { browserVersion: 'Browser version', device: 'Device type' };
const $ = id => document.getElementById(id);

/** GET /api/health with a 2-second timeout. */
export async function serverAvailable() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch('/api/health', { signal: controller.signal });
    return response.ok && (await response.json()).ok === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Pure: only allowed keys with real values, all as strings. */
export function buildPayload(signals) {
  const out = {};
  for (const key of SUBMIT_KEYS) {
    const value = signals[key];
    if (value !== null && value !== undefined && value !== '') out[key] = String(value);
  }
  return { consent: true, signals: out };
}

function labelFor(key) {
  const spec = [...SIGNALS, ...UNSCORED].find(s => s.key === key);
  return spec ? spec.label : (EXTRA_LABELS[key] || key);
}

/** Pure: turn a /api/submit response into { headline, lines[] }. */
export function describeResult(r) {
  const lines = [];
  let headline;
  if (r.seen_before > 0) {
    const date = new Date(r.first_seen * 1000).toLocaleDateString();
    headline = `Recognised: this exact fingerprint was submitted ${r.seen_before.toLocaleString()} time(s) before, first on ${date}.`;
    lines.push('No cookies were involved. Note: anyone whose browser looks exactly like yours would get the same result. '
      + "Together you form one crowd that a tracker can't tell apart.");
  } else {
    headline = 'This is the first time this exact fingerprint has been submitted here.';
  }
  lines.push(`${r.anonymity_set.toLocaleString()} of ${r.total.toLocaleString()} submissions share your exact fingerprint.`);
  if (!r.enough_data) {
    lines.push(`Per-signal comparisons appear once ${r.min_sample.toLocaleString()} people have taken part (${r.total.toLocaleString()} so far).`);
  } else {
    Object.entries(r.per_signal || {})
      .sort(([, a], [, b]) => a.share - b.share)
      .slice(0, 5)
      .forEach(([key, s]) => lines.push(`${labelFor(key)}: ${(s.share * 100).toFixed(1)}% of visitors`));
  }
  lines.push("Visitors to a privacy tool aren't typical web users, so these numbers overstate how unique people are in general.");
  return { headline, lines };
}

/** Pure: message for a failed submit. */
export function describeError(status) {
  return status === 429 ? 'Too many attempts. Please wait a minute.' : "The comparison server didn't respond.";
}

// localStorage can throw (private modes, blocked storage) or hold junk.
function readTokens() {
  try {
    const list = JSON.parse(localStorage.getItem(TOKENS_KEY) || '[]');
    return Array.isArray(list) ? list.filter(t => t && typeof t.token === 'string') : [];
  } catch {
    return [];
  }
}
function writeTokens(list) {
  try {
    if (list.length) localStorage.setItem(TOKENS_KEY, JSON.stringify(list));
    else localStorage.removeItem(TOKENS_KEY);
  } catch { /* storage unavailable: the visitor can't delete later, but nothing breaks */ }
}

function renderCompareCard(card, signals) {
  const checkbox = el('input', { type: 'checkbox', id: 'compare-consent' });
  const compareBtn = el('button', { class: 'btn', type: 'button', id: 'compare-btn', disabled: true }, 'Compare');
  const result = el('div', { class: 'compare-result', 'aria-live': 'polite' });
  const deleteBtn = el('button', { class: 'btn btn--ghost', type: 'button', id: 'delete-btn' }, 'Delete my submissions');
  const deleteNote = el('p', { class: 'compare-note', 'aria-live': 'polite' });
  const syncDelete = () => { deleteBtn.hidden = readTokens().length === 0; };

  checkbox.addEventListener('change', () => { compareBtn.disabled = !checkbox.checked; });

  compareBtn.addEventListener('click', async () => {
    if (!checkbox.checked) return;
    compareBtn.disabled = true;
    result.replaceChildren(el('p', {}, 'Comparing…'));
    try {
      const response = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(signals)),
      });
      if (!response.ok) {
        result.replaceChildren(el('p', { class: 'compare-error' }, describeError(response.status)));
        return;
      }
      const data = await response.json();
      writeTokens([...readTokens(), { token: data.delete_token, at: new Date().toISOString() }]);
      const { headline, lines } = describeResult(data);
      result.replaceChildren(el('p', { class: 'compare-headline' }, headline),
        el('ul', { class: 'plain' }, lines.map(line => el('li', {}, line))));
      syncDelete();
    } catch {
      result.replaceChildren(el('p', { class: 'compare-error' }, describeError(0)));
    } finally {
      compareBtn.disabled = !checkbox.checked;
    }
  });

  deleteBtn.addEventListener('click', async () => {
    deleteBtn.disabled = true;
    let deleted = 0;
    const remaining = [];
    for (const entry of readTokens()) {
      try {
        const response = await fetch(`/api/submission/${encodeURIComponent(entry.token)}`, { method: 'DELETE' });
        if (response.ok) deleted++;
        else if (response.status !== 404) remaining.push(entry);   // 404: already gone, forget it
      } catch {
        remaining.push(entry);
      }
    }
    writeTokens(remaining);
    if (deleted > 0) result.replaceChildren();   // the old counts no longer hold
    deleteNote.textContent = remaining.length
      ? `Deleted ${deleted} submission(s). Some could not be deleted; try again later.`
      : `Deleted ${deleted} submission(s).`;
    deleteBtn.disabled = false;
    syncDelete();
  });

  card.replaceChildren(
    el('h2', {}, 'Compare with other visitors (optional)'),
    el('p', {}, "Compare your browser with everyone who has opted in. If you've opted in before, even in a private window or after "
      + "clearing cookies, the server can tell you whether it recognises this exact fingerprint. That's how trackers follow you."),
    el('label', { class: 'consent', for: 'compare-consent' }, checkbox,
      el('span', {}, 'I agree to send one-way hashes of the signals on this page to this site\'s server. Raw values and my IP address '
        + 'are not stored. Hashes are kept for 90 days, and I can delete mine at any time.')),
    el('div', { class: 'compare-actions' }, compareBtn, deleteBtn),
    deleteNote,
    result,
  );
  syncDelete();
}

async function renderHeadersCard(card) {
  try {
    const response = await fetch('/api/headers');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const headers = await response.json();
    card.replaceChildren(
      el('h2', {}, 'What every site sees before any code runs'),
      el('p', {}, "Your browser sends these with every request, before any JavaScript runs. Blocking scripts doesn't hide them."),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'signals' },
          el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Header'), el('th', { scope: 'col' }, 'Value'))),
          el('tbody', {}, Object.entries(headers).map(([name, value]) =>
            el('tr', {}, el('td', { class: 'td-label mono' }, name), el('td', { class: 'td-val mono' }, value)))))),
    );
    card.hidden = false;
  } catch {
    card.hidden = true;
  }
}

/** Show the compare and headers cards only when the comparison server is reachable. */
// fingerprintId is part of the spec'd signature; the server derives its own keyed hash.
export async function initCompare(signals, fingerprintId) {
  const compareCard = $('compare-card'), headersCard = $('headers-card');
  if (!compareCard || !headersCard) return;
  if (!(await serverAvailable())) {
    compareCard.hidden = true;
    headersCard.hidden = true;
    return;
  }
  renderCompareCard(compareCard, signals);
  compareCard.hidden = false;
  await renderHeadersCard(headersCard);
}
