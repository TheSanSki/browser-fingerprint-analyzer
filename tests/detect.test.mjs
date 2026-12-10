import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyPixels, paintTestPattern, inconsistencies } from '../js/detect.js';

// A tiny stand-in for a 2D context: paints fillRect calls into an RGBA buffer.
function paintedPixels() {
  const data = new Uint8ClampedArray(8 * 8 * 4);
  const ctx = {
    fillStyle: '',
    fillRect(x0, y0, w, h) {
      const [r, g, b] = this.fillStyle.match(/\d+/g).map(Number);
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data.set([r, g, b, 255], (y * 8 + x) * 4);
    },
  };
  paintTestPattern(ctx);
  return data;
}

test('classifyPixels: exact pattern is unmodified', () => {
  assert.equal(classifyPixels(paintedPixels()), 'unmodified');
});

test('classifyPixels: one channel off by one is noised', () => {
  const data = paintedPixels();
  data[4 * 10] ^= 1;
  assert.equal(classifyPixels(data), 'noised');
});

test('classifyPixels: uniform image is blank', () => {
  assert.equal(classifyPixels(new Uint8ClampedArray(8 * 8 * 4)), 'blank');
  assert.equal(classifyPixels(new Uint8ClampedArray(8 * 8 * 4).fill(255)), 'blank');
});

const WIN_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';

test('inconsistencies: consistent values give nothing', () => {
  assert.deepEqual(inconsistencies({ userAgent: WIN_UA, platform: 'Win32', uaChPlatform: 'Windows' }), []);
  assert.deepEqual(inconsistencies({ userAgent: MAC_UA, platform: 'MacIntel' }), []);
  assert.deepEqual(inconsistencies({ userAgent: MAC_UA, platform: 'iPad' }), []);
  assert.deepEqual(inconsistencies({}), []);
});

test('inconsistencies: spoofed Windows UA on a Mac is caught twice', () => {
  const found = inconsistencies({ userAgent: WIN_UA, platform: 'MacIntel', uaChPlatform: 'macOS' });
  assert.equal(found.length, 2);
  assert.match(found[0], /Windows/);
  assert.match(found[1], /Client Hints/);
});

test('inconsistencies: Mac UA on another platform', () => {
  assert.equal(inconsistencies({ userAgent: MAC_UA, platform: 'Win32' }).length, 1);
});
