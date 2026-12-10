// ui.js — builds the result cards. Every piece of text goes in through
// text nodes, and bar widths are set with element.style, which the page's
// Content Security Policy allows.
import { oneIn } from './score.js';

/**
 * el('p', { class: 'x', onclick: fn }, 'text', child, [more])
 * attrs: class, id, href, target, rel, type, hidden, title, aria-*, data-*, onclick (function).
 * children: strings become text nodes, null/false are skipped, arrays are flattened.
 */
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

/** Like replaceChildren, but skips null/false/undefined (which replaceChildren would print). */
function fill(container, ...children) {
  container.replaceChildren(...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false));
}

const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);

// ── Pure formatting helpers (unit-tested in tests/ui.test.mjs) ──

/** "1 in 27", "1 in 12,345", "1 in 8.8 million", "1 in 1.2 billion". */
export function formatOneIn(bits) {
  const n = oneIn(bits);
  const trim = x => x.toFixed(1).replace(/\.0$/, '');
  if (n >= 1e9) return `1 in ${trim(n / 1e9)} billion`;
  if (n >= 1e6) return `1 in ${trim(n / 1e6)} million`;
  return `1 in ${n.toLocaleString()}`;
}

/** Share as a percentage: 1 decimal, or 2 when under 1%. */
export function formatPercent(p) {
  const pct = p * 100;
  return `${pct.toFixed(pct < 1 ? 2 : 1)}%`;
}

/** Cut long values for the table; the full value goes in a title attribute. */
export function truncate(text, max) {
  const s = String(text);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** "How common" cell: { text, badge } for one scored row. */
export function howCommon(row) {
  switch (row.kind) {
    case 'measured':
      return row.lowerBound
        ? { text: `Rarer than ${formatOneIn(row.bits)}`, badge: 'not in top 6' }
        : { text: `${formatOneIn(row.bits)} (${formatPercent(row.p)})`, badge: null };
    case 'typical':
      return { text: `Typically ${row.bits.toFixed(1)} bits`, badge: 'average, US study' };
    default:
      return { text: '—', badge: null };
  }
}

/** Bits cell text: one decimal, or a dash when nothing was scored. */
export function bitsText(row) {
  return row.kind === 'measured' || row.kind === 'typical' ? row.bits.toFixed(1) : '—';
}

const KIND_ORDER = { measured: 0, typical: 1, unscored: 2, unavailable: 3 };
/** Measured first, then typical, then unavailable; most bits first within each. */
export function sortRows(rows) {
  return [...rows].sort((a, b) => (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || (b.bits - a.bits));
}

// ── Cards ──

export function renderSummary(container, summary, v, rows) {
  const parts = [el('h2', {}, 'Your result')];
  if (summary.measuredCount === 0) {
    parts.push(el('p', { class: 'range' }, 'Not enough data to estimate'));
  } else {
    const lo = formatOneIn(summary.low), hi = formatOneIn(summary.high);
    parts.push(lo === hi
      ? el('p', { class: 'range' }, 'About ', el('strong', {}, hi), ' browsers share your setup')
      : el('p', { class: 'range' }, 'Between ', el('strong', {}, lo), ' and ', el('strong', {}, hi), ' browsers share your setup'));
    parts.push(el('p', { class: `verdict verdict--${v.level}` }, v.title), el('p', {}, v.text));
  }
  const measured = rows.filter(r => r.kind === 'measured').length;
  const typical = rows.filter(r => r.kind === 'typical').length;
  parts.push(
    el('p', {}, `Based on ${measured} details compared with worldwide statistics and ${typical} with typical values from a study.`),
    el('details', {},
      el('summary', {}, 'Why a range?'),
      el('p', {}, 'The low number is your single rarest measured detail: your full combination is at least that rare. '
        + 'The high number adds every detail together as if they were unrelated, but many go together '
        + '(a Mac usually has a Mac screen), so the truth is usually in between. These numbers compare you against '
        + 'worldwide statistics; they are estimates, not a guarantee.')),
  );
  fill(container, parts);
}

async function copyText(text, button, note, code) {
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
    note.textContent = '';
    setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    note.textContent = 'Press Ctrl+C / ⌘C to copy';
  }
}

export function renderId(container, fingerprintId) {
  const code = el('code', { class: 'hash' }, fingerprintId);
  const note = el('p', { class: 'copy-note', 'aria-live': 'polite' });
  const button = el('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Copy');
  button.addEventListener('click', () => copyText(fingerprintId, button, note, code));
  fill(container, 
    el('h2', {}, 'Your fingerprint ID'),
    el('div', { class: 'hash-row' }, code, button),
    note,
    el('p', {}, 'This ID is a hash of everything on this page. It changes if any signal changes.'),
    el('h3', {}, 'Try the private-window test'),
    el('ol', {},
      el('li', {}, 'Copy your ID.'),
      el('li', {}, 'Open a private or incognito window and visit this page again.'),
      el('li', {}, 'Compare the IDs. If they match, private browsing did not hide you from fingerprinting. '
        + 'If they differ, your browser changed at least one signal (look for the canvas result below).')),
  );
}

const CANVAS = {
  unmodified: ['warn', 'Not protected', 'Your browser returned the canvas test pattern exactly. Sites can use canvas drawing to recognise you.'],
  noised: ['good', 'Protected (randomised)', 'Your browser slightly changed the test pattern. The canvas signal will differ between sites or sessions.'],
  blank: ['good', 'Blocked', 'Your browser returned a blank image instead of the drawing.'],
  blocked: ['good', 'Blocked', 'Your browser refused to let this page read the drawing.'],
  unsupported: ['neutral', 'Not available', "Canvas isn't available in this browser."],
};

export function renderProtection(container, canvasStatus, issues, tips) {
  const [tone, label, text] = CANVAS[canvasStatus] || CANVAS.unsupported;
  fill(container, 
    el('h2', {}, 'Is your browser protecting you?'),
    el('h3', {}, 'Canvas drawing test'),
    el('span', { class: `status-pill status-pill--${tone}` }, label),
    el('p', {}, text),
    issues.length > 0 && el('div', { class: 'warn-box', role: 'note' },
      el('h3', {}, 'Possible spoofing detected'),
      el('ul', {}, issues.map(issue => el('li', {}, issue))),
      el('p', {}, 'Tools that fake values often leave mismatches like these, which can make you easier, not harder, to recognise.')),
    el('h3', {}, 'What you can do'),
    el('ul', { class: 'tips' }, tips.map(t => el('li', {}, el('strong', {}, t.title), el('span', {}, t.text)))),
  );
}

function valueCell(value, max) {
  if (value === null || value === undefined || value === '') return el('td', { class: 'td-val' }, el('span', { class: 'muted' }, 'Not reported'));
  const s = String(value);
  return el('td', { class: 'td-val mono', title: s.length > max ? s : null }, truncate(s, max));
}

const tableHead = (...cols) => el('thead', {}, el('tr', {}, cols.map(c => el('th', { scope: 'col' }, c))));

export function renderSignals(container, rows) {
  const body = el('tbody', {}, sortRows(rows).map(row => {
    const common = howCommon(row);
    const fill = el('div', { class: `bar__fill${row.kind === 'typical' ? ' bar__fill--typical' : ''}` });
    fill.style.width = `${Math.min(100, Math.max(0, (row.bits / 10) * 100))}%`;
    const scored = row.kind === 'measured' || row.kind === 'typical';
    return el('tr', {},
      el('td', { class: 'td-label' }, row.label, el('span', { class: 'td-reveals' }, row.reveals)),
      valueCell(row.value, 80),
      el('td', { class: 'td-common' }, common.text, common.badge && [el('br'), el('span', { class: 'badge' }, common.badge)]),
      el('td', { class: 'td-bits' }, el('span', { class: 'mono' }, bitsText(row)),
        scored && el('div', { class: 'bar', 'aria-hidden': 'true' }, fill)),
      el('td', {}, row.url ? link(row.url, row.kind === 'measured' ? 'StatCounter' : 'Berke et al.') : '—'),
    );
  }));
  fill(container, 
    el('h2', {}, 'What your browser reveals'),
    el('p', {}, 'Each detail narrows down which browser you are. The more bits, the smaller the crowd you hide in: every extra bit halves it.'),
    el('div', { class: 'table-wrap' },
      el('table', { class: 'signals' }, tableHead('Signal', 'Your value', 'How common', 'Bits', 'Source'), body)),
  );
}

export function renderUnscored(container, unscoredSpecs, signals) {
  fill(container, 
    el('h2', {}, 'Also collected'),
    el('p', {}, "These are collected and used in your fingerprint ID, but there's no public data on how common each value is. "
      + 'Opting in below helps build that data.'),
    el('div', { class: 'table-wrap' },
      el('table', { class: 'signals' }, tableHead('Signal', 'Your value', 'What it reveals'),
        el('tbody', {}, unscoredSpecs.map(spec => el('tr', {},
          el('td', { class: 'td-label' }, spec.label),
          valueCell(signals[spec.key], 60),
          el('td', { class: 'td-common' }, spec.reveals)))))),
  );
}

/** message: a string or an array of strings/nodes. onRetry: optional, adds a "Try again" button. */
export function renderError(container, message, onRetry) {
  fill(container, 
    el('h2', {}, 'Something went wrong'),
    el('p', {}, message),
    onRetry && el('button', { class: 'btn', type: 'button', onclick: onRetry }, 'Try again'),
  );
}
