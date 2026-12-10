import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUA, normaliseScreen } from '../js/collect.js';

const UA = {
  chromeWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  edgeWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  operaWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0',
  safariMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  chromeOS: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

test('parseUA: desktop browsers', () => {
  assert.deepEqual(parseUA(UA.chromeWin), { family: 'Chrome', version: '131', os: 'Windows', mobile: false });
  assert.deepEqual(parseUA(UA.edgeWin), { family: 'Edge', version: '131', os: 'Windows', mobile: false });
  assert.equal(parseUA(UA.operaWin).family, 'Opera');
  assert.deepEqual(parseUA(UA.safariMac), { family: 'Safari', version: '18', os: 'macOS', mobile: false });
  assert.deepEqual(parseUA(UA.firefoxLinux), { family: 'Firefox', version: '133', os: 'Linux', mobile: false });
  assert.equal(parseUA(UA.chromeOS).os, 'Chrome OS');
});

test('parseUA: mobile browsers', () => {
  assert.deepEqual(parseUA(UA.samsung), { family: 'Samsung Internet', version: '26', os: 'Android', mobile: true });
  assert.deepEqual(parseUA(UA.iphoneSafari, 5), { family: 'Safari', version: '18', os: 'iOS', mobile: true });
  assert.deepEqual(parseUA(UA.iphoneChrome, 5), { family: 'Chrome', version: '131', os: 'iOS', mobile: true });
});

test('parseUA: iPad requesting the desktop site is iOS, a real Mac is not', () => {
  assert.equal(parseUA(UA.safariMac, 5).os, 'iOS');
  assert.equal(parseUA(UA.safariMac, 5).mobile, true);
  assert.equal(parseUA(UA.safariMac, 0).os, 'macOS');
});

test('parseUA: unknown input', () => {
  assert.deepEqual(parseUA(''), { family: 'Other', version: null, os: 'Unknown', mobile: false });
  assert.deepEqual(parseUA(), { family: 'Other', version: null, os: 'Unknown', mobile: false });
});

test('normaliseScreen', () => {
  assert.equal(normaliseScreen(1920, 1080, false), '1920x1080');
  assert.equal(normaliseScreen(896, 414, true), '414x896');   // phone in landscape -> portrait
  assert.equal(normaliseScreen(414, 896, true), '414x896');
  assert.equal(normaliseScreen(0, 800, false), null);
  assert.equal(normaliseScreen(undefined, undefined, true), null);
});
