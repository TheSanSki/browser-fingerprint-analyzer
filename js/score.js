// score.js — turns collected values into "how rare is this?" numbers.
// Pure functions (no DOM), so they run in the browser and under `node --test`.
//
// Surprisal: a value shared by a fraction p of browsers carries -log2(p) bits.
// 1 bit halves the crowd you hide in; 10 bits leaves about 1 in 1,000.

/** Bits needed to single out one person among ~6 billion internet users. */
export const INTERNET_USERS = 6e9;
export const MAX_BITS = Math.log2(INTERNET_USERS);

export function surprisal(p) {
  if (!(p > 0 && p <= 1)) throw new RangeError(`probability out of range: ${p}`);
  return 0 - Math.log2(p);  // not -Math.log2(p), which gives -0 for p = 1
}

/**
 * Score a value against a share table from data/priors.json.
 * - Listed value: its exact share.
 * - Unlisted value: the table is a top-k list, so the value cannot be more
 *   common than the smallest listed share, nor than the unlisted remainder.
 *   That gives a LOWER BOUND on its rarity, never an invented number.
 */
export function scoreAgainstTable(table, value) {
  if (value === null || value === undefined || value === '') return { kind: 'unavailable', bits: 0 };
  const p = table.values[value];
  if (p !== undefined) return { kind: 'measured', p, bits: surprisal(p), lowerBound: false };
  const pMax = Math.min(table.min_p, table.residual);
  return { kind: 'measured', p: pMax, bits: surprisal(pMax), lowerBound: true };
}

/** Which signals are scored, and how. Order = display order before sorting. */
export const SIGNALS = [
  { key: 'browser', label: 'Browser', table: d => d === 'mobile' ? 'browserMobile' : 'browserDesktop',
    reveals: 'Which browser you use. Rarer browsers stand out more.' },
  { key: 'os', label: 'Operating system', table: d => d === 'mobile' ? 'osMobile' : 'osDesktop',
    reveals: 'Your operating system, read from the user agent.' },
  { key: 'screen', label: 'Screen size', table: d => d === 'mobile' ? 'screenMobile' : 'screenDesktop',
    reveals: 'Your display size in CSS pixels. Resizing the window does not change it.' },
  { key: 'webglRenderer', label: 'Graphics card (GPU)', literature: true,
    reveals: 'The exact GPU and driver name, exposed through WebGL.' },
  { key: 'hardwareConcurrency', label: 'CPU threads', literature: true,
    reveals: 'How many threads your processor can run at once.' },
  { key: 'timezone', label: 'Time zone', literature: true,
    reveals: 'Roughly where you are, even behind a VPN.' },
  { key: 'languages', label: 'Languages', literature: true,
    reveals: 'Your preferred languages, in order.' },
  { key: 'deviceMemory', label: 'Memory', literature: true,
    reveals: 'Approximate RAM. Only Chromium browsers report it.' },
  { key: 'maxTouchPoints', label: 'Touch points', literature: true,
    reveals: 'Whether you have a touch screen, and how many fingers it tracks.' },
  { key: 'colorDepth', label: 'Colour depth', literature: true,
    reveals: 'Bits per pixel your display uses.' },
];

/** Signals collected and shown, but not scored until there is comparison data. */
export const UNSCORED = [
  { key: 'canvasHash', label: 'Canvas drawing', reveals: 'How your GPU, drivers and fonts draw the same picture.' },
  { key: 'audio', label: 'Audio processing', reveals: 'Tiny floating-point differences in your audio stack.' },
  { key: 'fonts', label: 'Fonts', reveals: 'Which of 14 common fonts your system resolves.' },
  { key: 'availScreen', label: 'Usable screen area', reveals: 'Screen size minus the taskbar or dock.' },
  { key: 'pixelRatio', label: 'Pixel ratio', reveals: 'Display scaling, e.g. 2 on Retina screens.' },
  { key: 'webglVendor', label: 'GPU vendor', reveals: 'Who made your graphics driver.' },
  { key: 'colorScheme', label: 'Light or dark mode', reveals: 'Your system appearance setting.' },
];

/** Score every signal. Returns one row per signal in SIGNALS. */
export function scoreSignals(signals, priors) {
  return SIGNALS.map(spec => {
    const value = signals[spec.key] ?? null;
    const base = { key: spec.key, label: spec.label, value, reveals: spec.reveals };
    if (value === null || value === '') return { ...base, kind: 'unavailable', bits: 0 };

    if (spec.table) {
      const name = spec.table(signals.device);
      const table = priors.share_tables[name];
      return { ...base, ...scoreAgainstTable(table, value), source: table.source, url: table.url };
    }
    const bits = priors.literature[spec.key];
    if (bits === undefined) return { ...base, kind: 'unscored', bits: 0 };
    return { ...base, kind: 'typical', bits, source: priors.literature_source.source, url: priors.literature_source.url };
  });
}

/**
 * Combine per-signal bits into an honest range.
 * - low: the rarest single measured value. Always valid, because a
 *   combination is at least as rare as its rarest part: p(a and b) <= p(a).
 * - high: everything added up, including typical values from the literature.
 *   Only right if signals were independent, and they are not, so it is an
 *   optimistic estimate. Capped at the bits that single out one internet user.
 */
export function summarize(rows) {
  const measured = rows.filter(r => r.kind === 'measured');
  const typical = rows.filter(r => r.kind === 'typical');
  const low = measured.length ? Math.max(...measured.map(r => r.bits)) : 0;
  const sum = [...measured, ...typical].reduce((a, r) => a + r.bits, 0);
  return {
    low: Math.min(low, MAX_BITS),
    high: Math.min(Math.max(sum, low), MAX_BITS),
    measuredCount: measured.length,
    typicalCount: typical.length,
  };
}

/** "1 in N" for display. */
export function oneIn(bits) {
  return Math.min(Math.round(2 ** bits), INTERNET_USERS);
}

/** Plain-language verdict from the optimistic end of the range. */
export function verdict({ high }) {
  if (high >= MAX_BITS - 0.5) return { level: 'high', title: 'Your browser could be one of a kind',
    text: 'Combined, your signals may be enough to pick your browser out of everyone online, without cookies.' };
  if (high >= 20) return { level: 'medium', title: 'Your browser likely stands out',
    text: 'Your combination of settings is shared by a small crowd. Trackers can often recognise you across sites.' };
  return { level: 'low', title: 'Your browser blends in fairly well',
    text: 'Your settings are common. A tracker would find it harder to tell you apart from others.' };
}
