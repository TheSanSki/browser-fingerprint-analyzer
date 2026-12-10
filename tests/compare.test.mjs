import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SUBMIT_KEYS, buildPayload, describeResult, describeError } from '../js/compare.js';

test('SUBMIT_KEYS matches ALLOWED_SIGNALS in backend/app.py', t => {
  const path = new URL('../backend/app.py', import.meta.url);
  if (!existsSync(path)) return t.skip('backend/app.py not present');
  const block = readFileSync(path, 'utf8').match(/ALLOWED_SIGNALS = \{([\s\S]*?)\}/)[1];
  const allowed = [...block.matchAll(/"([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...SUBMIT_KEYS].sort(), allowed.sort());
});

test('buildPayload: drops nulls, empties and keys the server does not accept', () => {
  const payload = buildPayload({
    browser: 'Chrome', hardwareConcurrency: 8, screen: null, fonts: '', audio: undefined,
    userAgent: 'Mozilla/5.0 …', platform: 'MacIntel', uaChPlatform: 'macOS',
  });
  assert.deepEqual(payload, { consent: true, signals: { browser: 'Chrome', hardwareConcurrency: '8' } });
});

const base = { total: 12, anonymity_set: 1, seen_before: 0, first_seen: null, enough_data: false, min_sample: 1000, per_signal: {} };

test('describeResult: first submission', () => {
  const { headline, lines } = describeResult(base);
  assert.equal(headline, 'This is the first time this exact fingerprint has been submitted here.');
  assert.equal(lines[0], '1 of 12 submissions share your exact fingerprint.');
  assert.equal(lines[1], `Per-signal comparisons appear once ${(1000).toLocaleString()} people have taken part (12 so far).`);
  assert.match(lines.at(-1), /overstate how unique people are/);
  assert.equal(lines.length, 3);
});

test('describeResult: recognised', () => {
  const firstSeen = Date.UTC(2026, 11, 1) / 1000;
  const { headline, lines } = describeResult({ ...base, seen_before: 2, anonymity_set: 3, first_seen: firstSeen });
  assert.equal(headline,
    `Recognised: this exact fingerprint was submitted 2 time(s) before, first on ${new Date(firstSeen * 1000).toLocaleDateString()}.`);
  assert.match(lines[0], /^No cookies were involved/);
  assert.equal(lines[1], '3 of 12 submissions share your exact fingerprint.');
});

test('describeResult: enough data lists the 5 rarest signals with labels', () => {
  const per_signal = {
    browser: { share: 0.6 }, os: { share: 0.2 }, screen: { share: 0.03 }, fonts: { share: 0.001 },
    browserVersion: { share: 0.1 }, device: { share: 0.7 }, timezone: { share: 0.05 }, customKey: { share: 0.0005 },
  };
  const { lines } = describeResult({ ...base, total: 5000, enough_data: true, per_signal });
  assert.deepEqual(lines.slice(1, 6), [
    'customKey: 0.1% of visitors',
    'Fonts: 0.1% of visitors',
    'Screen size: 3.0% of visitors',
    'Time zone: 5.0% of visitors',
    'Browser version: 10.0% of visitors',
  ]);
  assert.ok(!lines.some(l => l.startsWith('Per-signal')));
});

test('describeError', () => {
  assert.equal(describeError(429), 'Too many attempts. Please wait a minute.');
  assert.equal(describeError(500), "The comparison server didn't respond.");
  assert.equal(describeError(0), "The comparison server didn't respond.");
});
