import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashStr } from '../js/hash.js';

test('hashStr: 32 hex chars, deterministic, sensitive to input', () => {
  const a = hashStr('hello');
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.equal(hashStr('hello'), a);
  assert.notEqual(hashStr('hellp'), a);
  assert.match(hashStr(''), /^[0-9a-f]{32}$/);
});
