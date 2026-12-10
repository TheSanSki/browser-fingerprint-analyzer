// Pure helpers from ui.js only. The DOM-building parts are covered by the
// end-to-end tests (BUILD_SPEC 8.8), not by a fake DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatOneIn, formatPercent, truncate, howCommon, bitsText, sortRows } from '../js/ui.js';

test('formatOneIn: small, thousands, millions, billions', () => {
  assert.equal(formatOneIn(0), '1 in 1');
  assert.equal(formatOneIn(Math.log2(27)), '1 in 27');
  assert.equal(formatOneIn(Math.log2(12345)), `1 in ${(12345).toLocaleString()}`);
  assert.equal(formatOneIn(Math.log2(8_812_345)), '1 in 8.8 million');
  assert.equal(formatOneIn(Math.log2(2e6)), '1 in 2 million');
  assert.equal(formatOneIn(Math.log2(1.2e9)), '1 in 1.2 billion');
  assert.equal(formatOneIn(100), '1 in 6 billion');   // capped at internet users
});

test('formatPercent: 1 decimal, 2 under 1%', () => {
  assert.equal(formatPercent(0.3221), '32.2%');
  assert.equal(formatPercent(0.0112), '1.1%');
  assert.equal(formatPercent(0.006), '0.60%');
  assert.equal(formatPercent(0.001), '0.10%');
});

test('truncate', () => {
  assert.equal(truncate('abc', 5), 'abc');
  assert.equal(truncate('abcdefgh', 5), 'abcd…');
  assert.equal(truncate('x'.repeat(80), 80).length, 80);
  assert.equal(truncate(8, 5), '8');
});

test('howCommon: every kind', () => {
  assert.deepEqual(howCommon({ kind: 'measured', p: 0.3221, bits: -Math.log2(0.3221), lowerBound: false }),
    { text: '1 in 3 (32.2%)', badge: null });
  assert.deepEqual(howCommon({ kind: 'measured', p: 0.0367, bits: -Math.log2(0.0367), lowerBound: true }),
    { text: 'Rarer than 1 in 27', badge: 'not in top 6' });
  assert.deepEqual(howCommon({ kind: 'typical', bits: 2.064 }), { text: 'Typically 2.1 bits', badge: 'average, US study' });
  assert.deepEqual(howCommon({ kind: 'unavailable', bits: 0 }), { text: '—', badge: null });
  assert.doesNotMatch(howCommon({ kind: 'typical', bits: 6.8 }).text, /1 in/);
});

test('bitsText', () => {
  assert.equal(bitsText({ kind: 'measured', bits: 4.768 }), '4.8');
  assert.equal(bitsText({ kind: 'typical', bits: 2.064 }), '2.1');
  assert.equal(bitsText({ kind: 'unavailable', bits: 0 }), '—');
});

test('sortRows: measured, typical, unavailable; most bits first', () => {
  const rows = [
    { key: 'a', kind: 'typical', bits: 6 }, { key: 'b', kind: 'unavailable', bits: 0 },
    { key: 'c', kind: 'measured', bits: 1 }, { key: 'd', kind: 'measured', bits: 3 },
    { key: 'e', kind: 'typical', bits: 7 },
  ];
  assert.deepEqual(sortRows(rows).map(r => r.key), ['d', 'c', 'e', 'a', 'b']);
  assert.equal(rows[0].key, 'a');  // input not mutated
});
