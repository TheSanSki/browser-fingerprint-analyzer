// ui.js — builds the results cards. Collected values only ever go into
// textContent (never innerHTML), and widths are set through el.style, which
// the page's Content Security Policy allows.
import { oneIn } from './score.js';

/** el('p', { class: 'x', onclick: fn }, 'text', child, [more]) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

/** Pure: 8812345 -> "8.8 million", 27 -> "27". */
export function formatCount(n) {
  const trim = x => x.toFixed(1).replace(/\.0$/, '');
  if (n >= 1e9) return `${trim(n / 1e9)} billion`;
  if (n >= 1e6) return `${trim(n / 1e6)} million`;
  return Math.round(n).toLocaleString('en-US');
}

/** Pure: 0.3221 -> "32.2%", 0.0112 -> "1.1%", 0.006 -> "0.6%", 0.001 -> "0.1%". */
export function formatPercent(p) {
  const pct = p * 100;
  return `${pct >= 10 ? pct.toFixed(1) : pct.toFixed(pct >= 0.1 ? 1 : 2)}%`;
}

/** Pure: the headline sentence for a summarize() result. */
export function headlineText({ low, high }) {
  const lo = oneIn(low), hi = oneIn(high);
  if (low <= 0) return ['Up to 1 in ', formatCount(hi), ' browsers share your setup'];
  if (lo === hi) return ['About 1 in ', formatCount(hi), ' browsers share your setup'];
  return ['Between 1 in ', formatCount(lo), ' and 1 in ', formatCount(hi), ' browsers share your setup'];
}

/** Pure: "How common" text for one scored row. */
export function commonness(row, device) {
  const crowd = `${device} browsers`;
  switch (row.kind) {
    case 'measured':
      return row.lowerBound
        ? `Not in the top list, so under ${formatPercent(row.p)} of ${crowd}`
        : `${formatPercent(row.p)} of ${crowd}`;
    case 'typical': return 'No per-value data yet. Bits shown are the average for this signal.';
    default: return 'Not reported by your browser';
  }
}

/** Pure: how the bits figure is written for one row. */
export function bitsText(row) {
  if (row.kind === 'unavailable' || row.kind === 'unscored') return '—';
  const n = row.bits.toFixed(1);
  if (row.kind === 'typical') return `~${n}`;
  return row.lowerBound ? `≥ ${n}` : n;
}

const KIND_ORDER = { measured: 0, typical: 1, unscored: 2, unavailable: 3 };
/** Pure: measured first, then typical, then unavailable; rarest first within each. */
export function sortRows(rows) {
  return [...rows].sort((a, b) => (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || (b.bits - a.bits));
}

export function renderHeadline(root, summary, v) {
  root.replaceChildren(
    el('p', { class: 'eyebrow' }, 'How unique is your browser?'),
    el('p', { class: 'headline-range' },
      headlineText(summary).map((part, i) => (i % 2 ? el('strong', {}, part) : part))),
    el('p', { class: `verdict level-${v.level}` }, v.title),
    el('p', { class: 'verdict-text' }, v.text),
    el('p', { class: 'headline-meta' },
      `Based on ${summary.measuredCount} signals measured against worldwide usage data and `
      + `${summary.typicalCount} with published averages. ${summary.low.toFixed(1)} to ${summary.high.toFixed(1)} bits.`),
    el('details', {},
      el('summary', {}, 'Why is this a range?'),
      el('p', {}, 'Each signal is scored by how common its value is. The two ends of the range treat them differently:'),
      el('ul', {},
        el('li', {}, el('strong', {}, 'Low end: '),
          'your rarest single measured value. Your full setup is at least this rare, because adding signals can only shrink the crowd.'),
        el('li', {}, el('strong', {}, 'High end: '),
          'every signal added together, as if they were unrelated. They are not (a Mac usually has a Mac screen), '
          + 'so this overstates uniqueness somewhat.')),
      el('p', {}, 'The truth is somewhere in between. Only a large database of real visitors could pin it down, '
        + 'which is why this page shows a range instead of one confident number.'),
      el('p', {}, '1 bit halves the crowd you hide in. About 32.5 bits is enough to single out one person among 6 billion internet users.')),
  );
}

export function renderIdCard(root, hash, onCopy) {
  const status = el('p', { class: 'copy-status', role: 'status', 'aria-live': 'polite' });
  const code = el('code', { class: 'hash-val mono', id: 'hashVal' }, hash);
  root.replaceChildren(
    el('h2', {}, 'Your fingerprint ID'),
    el('p', { class: 'card-sub' }, 'A hash of every value this page collected. It is computed here and never sent anywhere.'),
    el('div', { class: 'hash-row' }, code,
      el('button', { class: 'btn btn-ghost btn-small', type: 'button', onclick: () => onCopy(hash, status, code) }, 'Copy')),
    status,
    el('details', { open: true },
      el('summary', {}, 'Does private browsing hide you? Test it'),
      el('ol', { class: 'steps-list' },
        el('li', {}, 'Copy this ID.'),
        el('li', {}, 'Open this page in a private or incognito window.'),
        el('li', {}, 'Compare the new ID. If it is the same, private browsing did not change your fingerprint.')),
      el('p', {}, 'Browsers that add noise (Brave, Firefox in Private Browsing) should give a different ID each session.')),
  );
}

const CANVAS_STATUS = {
  unmodified: ['status-bad', 'Not protected', 'Sites can read your exact canvas drawing.'],
  noised: ['status-good', 'Protected', 'Your browser slightly altered the canvas pixels this page read back.'],
  blank: ['status-warn', 'Blocked', 'Your browser returned a blank canvas.'],
  blocked: ['status-warn', 'Blocked', 'Your browser refused to let this page read the canvas.'],
  unsupported: ['status-warn', 'Unavailable', 'Canvas is not available in this browser.'],
};

export function renderProtection(root, canvas, issues, tips) {
  const [cls, label, text] = CANVAS_STATUS[canvas] || CANVAS_STATUS.unsupported;
  root.replaceChildren(
    el('h2', {}, 'Is your browser protecting you?'),
    el('p', { class: 'eyebrow' }, 'Canvas fingerprinting'),
    el('span', { class: `status ${cls}` }, label),
    el('p', { class: 'card-sub' }, text),
    el('p', { class: 'eyebrow' }, 'Consistency checks'),
    issues.length
      ? el('ul', { class: 'issue-list' }, issues.map(i => el('li', {}, i)))
      : el('p', { class: 'ok-note' }, 'No contradictions found between what your browser reports in different places.'),
    el('p', { class: 'eyebrow' }, 'What you can do'),
    el('ul', { class: 'tips' }, tips.map(t =>
      el('li', {}, el('p', { class: 'tip-title' }, t.title), el('p', { class: 'tip-text' }, t.text)))),
  );
}

const shortSource = source => (source || '').split(',')[0];

export function renderSignals(tbody, rows, device) {
  tbody.replaceChildren(...sortRows(rows).map(row => {
    const bar = el('div', { class: `bar kind-${row.kind}` });
    bar.style.width = `${Math.min(100, (row.bits / 10) * 100)}%`;
    return el('tr', {},
      el('td', { class: 'td-label' }, row.label, el('span', { class: 'td-reveals' }, row.reveals)),
      el('td', { class: 'td-val mono' }, row.value ?? el('span', { class: 'muted' }, 'Not reported')),
      el('td', { class: 'td-common' }, commonness(row, device),
        el('br'), el('span', { class: `tag ${row.kind === 'measured' ? 'tag-measured' : ''}` },
          row.kind === 'measured' ? 'Your value' : row.kind === 'typical' ? 'Average' : 'Not scored')),
      el('td', { class: 'td-bits' },
        el('span', { class: 'bits-num mono' }, bitsText(row)), ' ', el('span', { class: 'bits-unit' }, 'bits'),
        el('div', { class: 'bar-track' }, bar)),
      el('td', {}, row.url ? link(row.url, shortSource(row.source)) : el('span', { class: 'muted' }, '—')),
    );
  }));
}

export function renderUnscored(tbody, specs, signals) {
  tbody.replaceChildren(...specs.map(spec => el('tr', {},
    el('td', { class: 'td-label' }, spec.label),
    el('td', { class: 'td-val mono' }, signals[spec.key] ?? el('span', { class: 'muted' }, 'Not reported')),
    el('td', { class: 'td-common' }, spec.reveals),
  )));
}
