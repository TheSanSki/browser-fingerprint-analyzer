import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advice } from '../js/advice.js';

const titles = args => advice(args).map(t => t.title);

test('advice: unprotected canvas in Chrome', () => {
  const t = titles({ browser: 'Chrome', canvas: 'unmodified', issues: [] });
  assert.match(t[0], /exact canvas/);
  assert.match(t[1], /fewer fingerprinting defences/);
  assert.match(t.at(-1), /Cookies and private windows/);
  assert.equal(t.length, 3);
});

test('advice: browser-specific tips', () => {
  assert.ok(titles({ browser: 'Firefox', canvas: 'unmodified', issues: [] }).includes('Turn on Strict tracking protection'));
  assert.ok(titles({ browser: 'Brave', canvas: 'noised', issues: [] }).includes('Keep Shields on'));
  assert.ok(titles({ browser: 'Safari', canvas: 'noised', issues: [] }).includes('Check Advanced Fingerprinting Protection'));
});

test('advice: noised, blank and blocked canvas', () => {
  assert.match(titles({ browser: 'Brave', canvas: 'noised', issues: [] })[0], /disguises/);
  assert.match(titles({ browser: 'Other', canvas: 'blank', issues: [] })[0], /refuses/);
  assert.match(titles({ browser: 'Other', canvas: 'blocked', issues: [] })[0], /refuses/);
});

test('advice: inconsistencies add a warning', () => {
  const t = titles({ browser: 'Chrome', canvas: 'unmodified', issues: ['x'] });
  assert.ok(t.includes('Something is changing what your browser reports'));
});

test('advice: every tip has a title and text', () => {
  for (const tip of advice({ browser: 'Chrome', canvas: 'unsupported', issues: ['x'] })) {
    assert.ok(tip.title && tip.text);
  }
});
