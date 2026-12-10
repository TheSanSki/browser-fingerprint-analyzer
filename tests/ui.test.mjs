import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCount, formatPercent, headlineText, commonness, bitsText, sortRows } from '../js/ui.js';

test('formatCount', () => {
  assert.equal(formatCount(27), '27');
  assert.equal(formatCount(12345), '12,345');
  assert.equal(formatCount(8_812_345), '8.8 million');
  assert.equal(formatCount(2_000_000), '2 million');
  assert.equal(formatCount(6e9), '6 billion');
});

test('formatPercent', () => {
  assert.equal(formatPercent(0.3221), '32.2%');
  assert.equal(formatPercent(0.0112), '1.1%');
  assert.equal(formatPercent(0.001), '0.1%');
  assert.equal(formatPercent(0.0005), '0.05%');
});

test('headlineText', () => {
  assert.equal(headlineText({ low: 0, high: 10 }).join(''), 'Up to 1 in 1,024 browsers share your setup');
  assert.equal(headlineText({ low: 10, high: 10 }).join(''), 'About 1 in 1,024 browsers share your setup');
  assert.equal(headlineText({ low: 1, high: 10 }).join(''), 'Between 1 in 2 and 1 in 1,024 browsers share your setup');
});

test('commonness and bitsText', () => {
  const listed = { kind: 'measured', p: 0.65, bits: 0.62, lowerBound: false };
  const unlisted = { kind: 'measured', p: 0.0367, bits: 4.77, lowerBound: true };
  const typical = { kind: 'typical', bits: 2.06 };
  const missing = { kind: 'unavailable', bits: 0 };
  assert.equal(commonness(listed, 'desktop'), '65.0% of desktop browsers');
  assert.match(commonness(unlisted, 'desktop'), /under 3\.7% of desktop browsers/);
  assert.match(commonness(typical, 'mobile'), /average/);
  assert.match(commonness(missing, 'mobile'), /Not reported/);
  assert.equal(bitsText(listed), '0.6');
  assert.equal(bitsText(unlisted), '≥ 4.8');
  assert.equal(bitsText(typical), '~2.1');
  assert.equal(bitsText(missing), '—');
});

test('sortRows: measured, typical, unavailable; rarest first', () => {
  const rows = [
    { key: 'a', kind: 'typical', bits: 6 }, { key: 'b', kind: 'unavailable', bits: 0 },
    { key: 'c', kind: 'measured', bits: 1 }, { key: 'd', kind: 'measured', bits: 3 },
  ];
  assert.deepEqual(sortRows(rows).map(r => r.key), ['d', 'c', 'a', 'b']);
  assert.equal(rows[0].key, 'a');  // input not mutated
});
