import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  surprisal, scoreAgainstTable, scoreSignals, summarize, oneIn, verdict, MAX_BITS, SIGNALS,
} from '../js/score.js';

const priors = JSON.parse(readFileSync(new URL('../data/priors.json', import.meta.url), 'utf8'));
const vectors = JSON.parse(readFileSync(new URL('./vectors.json', import.meta.url), 'utf8')).cases;
const table = { values: { A: 0.5, B: 0.25, C: 0.05 }, min_p: 0.05, residual: 0.2 };

test('surprisal', () => {
  assert.equal(surprisal(1), 0);
  assert.equal(surprisal(0.5), 1);
  assert.equal(surprisal(1 / 1024), 10);
  assert.throws(() => surprisal(0), RangeError);
  assert.throws(() => surprisal(1.5), RangeError);
  assert.throws(() => surprisal(NaN), RangeError);
});

test('scoreAgainstTable: shared vectors (same cases as tests/test_scoring_vectors.py)', () => {
  assert.ok(vectors.length >= 6);
  for (const c of vectors) {
    const r = scoreAgainstTable(c.table, c.value);
    assert.equal(r.kind, c.expected_kind, c.name);
    assert.ok(Math.abs(r.bits - c.expected_bits) < 1e-12, `${c.name}: ${r.bits} != ${c.expected_bits}`);
    if ('expected_lower_bound' in c) assert.equal(r.lowerBound, c.expected_lower_bound, c.name);
  }
});

test('scoreAgainstTable: listed value gets its exact share', () => {
  assert.deepEqual(scoreAgainstTable(table, 'B'), { kind: 'measured', p: 0.25, bits: 2, lowerBound: false });
});

test('scoreAgainstTable: unlisted value is a lower bound at the smaller of min_p and residual', () => {
  const r = scoreAgainstTable(table, 'Z');
  assert.equal(r.lowerBound, true);
  assert.equal(r.p, 0.05);
  const tight = scoreAgainstTable({ ...table, residual: 0.01 }, 'Z');
  assert.equal(tight.p, 0.01);
});

test('scoreAgainstTable: missing value is unavailable', () => {
  for (const v of [null, undefined, '']) assert.deepEqual(scoreAgainstTable(table, v), { kind: 'unavailable', bits: 0 });
});

test('scoreSignals: picks the desktop or mobile table and labels every row', () => {
  const desktop = scoreSignals({ device: 'desktop', browser: 'Chrome', os: 'macOS', screen: '1920x1080', timezone: 'Europe/London' }, priors);
  assert.equal(desktop.length, SIGNALS.length);
  const byKey = Object.fromEntries(desktop.map(r => [r.key, r]));
  assert.equal(byKey.browser.p, priors.share_tables.browserDesktop.values.Chrome);
  assert.equal(byKey.screen.p, priors.share_tables.screenDesktop.values['1920x1080']);
  assert.equal(byKey.timezone.kind, 'typical');
  assert.equal(byKey.timezone.bits, priors.literature.timezone);
  assert.equal(byKey.webglRenderer.kind, 'unavailable');

  const mobile = scoreSignals({ device: 'mobile', browser: 'Samsung Internet', os: 'Android' }, priors);
  assert.equal(mobile.find(r => r.key === 'browser').p, priors.share_tables.browserMobile.values['Samsung Internet']);
  assert.equal(mobile.find(r => r.key === 'screen').kind, 'unavailable');
});

test('summarize: low is the rarest measured value, high adds everything, low <= high', () => {
  const rows = [
    { kind: 'measured', bits: 1 }, { kind: 'measured', bits: 4 },
    { kind: 'typical', bits: 2 }, { kind: 'unavailable', bits: 0 },
  ];
  assert.deepEqual(summarize(rows), { low: 4, high: 7, measuredCount: 2, typicalCount: 1 });
});

test('summarize: capped at the bits that single out one internet user', () => {
  const s = summarize([{ kind: 'measured', bits: 40 }, { kind: 'typical', bits: 10 }]);
  assert.equal(s.low, MAX_BITS);
  assert.equal(s.high, MAX_BITS);
});

test('summarize: no data gives zero', () => {
  assert.deepEqual(summarize([]), { low: 0, high: 0, measuredCount: 0, typicalCount: 0 });
});

test('oneIn', () => {
  assert.equal(oneIn(0), 1);
  assert.equal(oneIn(10), 1024);
  assert.equal(oneIn(100), 6e9);
});

test('verdict thresholds at 19.9 / 20 / 31.9 / 32', () => {
  assert.equal(verdict({ high: 19.9 }).level, 'low');
  assert.equal(verdict({ high: 20 }).level, 'medium');
  assert.equal(verdict({ high: 31.9 }).level, 'medium');
  assert.equal(verdict({ high: 32 }).level, 'high');
  assert.equal(verdict({ high: MAX_BITS }).level, 'high');
  assert.equal(verdict({ high: MAX_BITS - 0.5 }).level, 'high');
  assert.equal(verdict({ high: MAX_BITS - 0.6 }).level, 'medium');
  assert.equal(verdict({ high: 20 }).level, 'medium');
  assert.equal(verdict({ high: 19.9 }).level, 'low');
});
